-- A direct purchase records cost and sale once, without adding or deducting stock.
alter table public.inventory_items add constraint inventory_items_owner_id_id_unique unique(owner_id,id);
alter table public.booking_materials add column direct_purchase_item_id uuid;
alter table public.booking_materials add constraint booking_materials_direct_purchase_item_fk foreign key(owner_id,direct_purchase_item_id) references public.inventory_items(owner_id,id) on delete set null (direct_purchase_item_id);
alter table public.booking_materials add constraint booking_materials_direct_purchase_no_stock check(direct_purchase_item_id is null or inventory_item_id is null);
create index booking_materials_direct_purchase_item_idx on public.booking_materials(owner_id,direct_purchase_item_id) where direct_purchase_item_id is not null;

-- Backfill older integrated direct purchases only when the recorded filter matches the current linked catalog spec.
update public.booking_materials m set direct_purchase_item_id=i.id
from public.customer_home_filter_history h
join public.customer_home_filters f on f.id=h.home_filter_id and f.owner_id=h.owner_id
join public.equipment_filter_specs s on s.id=f.filter_spec_id and s.owner_id=f.owner_id
join public.inventory_items i on i.id=s.inventory_item_id and i.owner_id=s.owner_id
where m.filter_history_id=h.id and m.owner_id=h.owner_id and h.service_source='purchase'
 and m.inventory_item_id is null and m.notes='Purchased for job'
 and m.item_name=s.name||coalesce(' · '||nullif(s.filter_part_number,''),'');
CREATE OR REPLACE FUNCTION public.save_filter_service(p_id uuid, p_filter uuid, p_booking uuid, p_action text, p_condition text, p_date date, p_quantity integer, p_notes text, p_source text, p_cost numeric, p_price numeric, p_charge boolean, p_edit boolean, p_undo boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 u uuid := auth.uid();
 f public.customer_home_filters%rowtype;
 h public.business_customer_homes%rowtype;
 s public.equipment_filter_specs%rowtype;
 b public.bookings%rowtype;
 e public.customer_home_filter_history%rowtype;
 m public.booking_materials%rowtype;
 i public.inventory_items%rowtype;
 new_item uuid;
 direct_item uuid;
 new_name text;
 new_cost numeric := 0;
 new_price numeric := 0;
 new_charge numeric := 0;
 old_charge numeric := 0;
 old_qty numeric := 0;
begin
 if u is null or public.is_owner() is not true then raise exception 'Owner access required'; end if;
 select * into f from public.customer_home_filters where id=p_filter and owner_id=u for update;
 if not found then raise exception 'Filter not available'; end if;
 select hh.* into h from public.business_customer_homes hh join public.customer_home_equipment eq on eq.home_id=hh.id where eq.id=f.home_equipment_id and hh.owner_id=u and eq.owner_id=u and (p_undo or eq.active);
 if not found or (not p_undo and (not h.active or not f.active)) then raise exception 'Property or equipment is archived or unavailable'; end if;
 select * into s from public.equipment_filter_specs where id=f.filter_spec_id and owner_id=u;
 if not found then raise exception 'Filter specification unavailable'; end if;
 if p_booking is not null then
   select * into b from public.bookings where id=p_booking and owner_id=u and archived_at is null for update;
   if not found or b.business_customer_id is distinct from h.business_customer_id or regexp_replace(lower(trim(regexp_replace(b.address,'[.,]','','g'))),'[[:space:]]+',' ','g') <> regexp_replace(lower(trim(regexp_replace(h.address,'[.,]','','g'))),'[[:space:]]+',' ','g') then raise exception 'Work card does not match this property'; end if;
 end if;
 select * into e from public.customer_home_filter_history where id=p_id and owner_id=u for update;
 if found then
   if e.home_filter_id<>p_filter or e.booking_id is distinct from p_booking or e.service_source is null then raise exception 'Service is not editable in this context'; end if;
   if not p_edit and not p_undo then return jsonb_build_object('id',e.id,'already_saved',true); end if;
 elsif p_undo then return jsonb_build_object('id',p_id,'already_removed',true);
 elsif p_edit then raise exception 'Service no longer exists; refresh history';
 end if;
 if not p_undo then
   if p_action is null or p_action not in ('identified','inspected','cleaned','replaced','not_serviced') or p_date is null or p_date>(now() at time zone 'America/Chicago')::date then raise exception 'Invalid action or service date'; end if;
   if p_action in ('cleaned','replaced') and (p_quantity is null or p_quantity<1 or p_quantity>f.quantity) then raise exception 'Invalid quantity serviced'; end if;
   if p_action not in ('cleaned','replaced') then p_quantity:=null; end if;
   if exists(select 1 from public.customer_home_filter_history x where x.home_filter_id=p_filter and x.serviced_on=p_date and x.action=p_action and x.id<>p_id) then raise exception 'A matching service already exists on this date. Check history instead of recording it again'; end if;
   if p_source is null or p_source not in ('history','inventory','purchase','customer') then raise exception 'Choose a filter source'; end if;
   if p_booking is null or p_action<>'replaced' then
     if p_source<>'history' then raise exception 'Only replacements on matching work cards can add materials'; end if;
   elsif p_source='history' then raise exception 'Choose how the replacement filter was supplied';
   end if;
 end if;
 select * into m from public.booking_materials where filter_history_id=p_id and owner_id=u for update;
 if found then
   if m.booking_id is distinct from p_booking then raise exception 'Material belongs to a different work card'; end if;
   if m.payment_status='paid' then raise exception 'This material is marked paid; resolve payment before changing it'; end if;
   old_charge:=m.customer_charge; old_qty:=m.quantity;
 end if;
 if not p_undo and p_source<>'history' then
   new_name:=s.name || coalesce(' · '||nullif(s.filter_part_number,''),'');
   if p_source='inventory' then
     new_item:=case when e.service_source='inventory' and m.id is not null then m.inventory_item_id else s.inventory_item_id end;
     if new_item is null then raise exception 'Link an inventory product in the filter catalog first'; end if;
     select * into i from public.inventory_items where id=new_item and owner_id=u for update;
     if not found or (not i.active and m.inventory_item_id is distinct from i.id) then raise exception 'Inventory product unavailable'; end if;
     new_name:=i.name;
     new_cost:=case when m.inventory_item_id=i.id then m.unit_cost else i.purchase_cost end;
     new_price:=case when m.inventory_item_id=i.id then m.unit_price else i.selling_price end;
   elsif p_source='purchase' then
     -- Catalog association is not a stock movement. Keep the original association on edits.
     direct_item:=case when e.service_source='purchase' and m.id is not null then m.direct_purchase_item_id when m.inventory_item_id is not null then m.inventory_item_id else s.inventory_item_id end;
     if direct_item is not null and not exists(select 1 from public.inventory_items x where x.id=direct_item and x.owner_id=u) then raise exception 'Catalog product unavailable'; end if;
     if p_cost is null or p_price is null or p_cost<0 or p_price<0 or p_cost>1000000 or p_price>1000000 then raise exception 'Enter valid purchase and selling prices'; end if;
     new_cost:=p_cost; new_price:=p_price;
   end if;
   if p_source<>'customer' and p_charge then new_charge:=round(new_price*p_quantity,2); end if;
   if exists(select 1 from public.booking_materials x where x.booking_id=p_booking and x.filter_history_id is null and (x.inventory_item_id=new_item or lower(x.item_name) in (lower(new_name),lower(s.name)))) then raise exception 'A matching unlinked material already exists on this work card. Check Materials and Products before saving'; end if;
 end if;
 if m.inventory_item_id is not null then
   update public.inventory_items set quantity_on_hand=quantity_on_hand+old_qty,updated_at=now() where id=m.inventory_item_id and owner_id=u;
   if not found then raise exception 'Could not restore prior stock'; end if;
 elsif e.service_source='inventory' then raise exception 'Original inventory product no longer exists';
 end if;
 if new_item is not null then
   update public.inventory_items set quantity_on_hand=quantity_on_hand-p_quantity,updated_at=now() where id=new_item and owner_id=u and quantity_on_hand>=p_quantity;
   if not found then raise exception 'Not enough inventory for this replacement'; end if;
 end if;
 if p_booking is not null and new_charge<>old_charge then
   if new_charge<old_charge and coalesce(b.final_price,b.estimated_price,0)+new_charge-old_charge<b.amount_paid then raise exception 'Adjust or refund the recorded payment before reducing the job total below amount paid'; end if;
   update public.bookings set final_price=coalesce(final_price,estimated_price,0)+new_charge-old_charge where id=p_booking and owner_id=u;
   if not found then raise exception 'Could not update job total'; end if;
 end if;
 if m.id is not null then delete from public.booking_materials where id=m.id and owner_id=u; if not found then raise exception 'Could not update material'; end if; end if;
 if p_undo then
   delete from public.customer_home_filter_history where id=p_id and owner_id=u;
   if not found then raise exception 'Could not undo service'; end if;
   return jsonb_build_object('id',p_id);
 end if;
 if e.id is null then
   insert into public.customer_home_filter_history(id,owner_id,home_filter_id,booking_id,action,condition,serviced_on,quantity,notes,service_source) values(p_id,u,p_filter,p_booking,p_action,p_condition,p_date,p_quantity,p_notes,p_source);
 else
   update public.customer_home_filter_history set action=p_action,condition=p_condition,serviced_on=p_date,quantity=p_quantity,notes=p_notes,service_source=p_source where id=p_id and owner_id=u;
   if not found then raise exception 'Could not update service'; end if;
 end if;
 if p_source<>'history' then
   insert into public.booking_materials(id,owner_id,booking_id,inventory_item_id,direct_purchase_item_id,item_name,quantity,unit_cost,unit_price,customer_charge,notes,filter_history_id,created_at)
   values(coalesce(m.id,gen_random_uuid()),u,p_booking,new_item,direct_item,new_name,p_quantity,new_cost,new_price,new_charge,case when p_source='customer' then 'Customer supplied' when p_source='purchase' then 'Purchased for job' when new_charge>0 then 'Charged to customer' else 'Used on job; no additional customer charge' end,p_id,coalesce(m.created_at,now()));
 end if;
 return jsonb_build_object('id',p_id);
end $function$;
