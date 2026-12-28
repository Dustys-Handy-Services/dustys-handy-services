-- Allow an owner to correct older history-only records, with existing ownership RLS intact.
alter policy "Only owners undo integrated service history" on public.customer_home_filter_history
using (owner_id = auth.uid() and public.is_owner());

-- Delete by saved history ID; never accept a client-supplied work card or financial amount.
create function public.delete_filter_service(p_history_id uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 u uuid := auth.uid();
 e public.customer_home_filter_history%rowtype;
begin
 if u is null or public.is_owner() is not true then raise exception 'Owner access required'; end if;
 select * into e from public.customer_home_filter_history where id=p_history_id and owner_id=u;
 if not found then return jsonb_build_object('id',p_history_id,'already_removed',true); end if;
 if e.service_source is null then
   -- Pre-integration records never stored a material link. Do not guess which material belongs to them.
   delete from public.customer_home_filter_history where id=e.id and owner_id=u and service_source is null;
   if not found then raise exception 'History changed; refresh and try again'; end if;
   return jsonb_build_object('id',e.id,'booking_id',e.booking_id,'history_only',true);
 end if;
 if e.booking_id is not null and exists(select 1 from public.bookings b where b.id=e.booking_id and b.owner_id=u and b.archived_at is not null) then
   raise exception 'Restore the archived work card before deleting its service record';
 end if;
 perform public.save_filter_service(e.id,e.home_filter_id,e.booking_id,e.action,e.condition,e.serviced_on,e.quantity,e.notes,e.service_source,0,0,false,true,true);
 return jsonb_build_object('id',e.id,'booking_id',e.booking_id,'history_only',e.service_source='history');
end $$;
revoke execute on function public.delete_filter_service(uuid) from public,anon;
grant execute on function public.delete_filter_service(uuid) to authenticated;
