create table public.booking_visits (
 id uuid primary key default gen_random_uuid(),
 booking_id uuid not null references public.bookings(id) on delete cascade,
 visit_number integer not null check (visit_number > 0),
 label text not null check (length(btrim(label)) between 1 and 100),
 scheduled_date date,
 scheduled_time time,
 actual_minutes integer check (actual_minutes between 0 and 10080),
 actual_miles numeric(10,2) check (actual_miles between 0 and 1000000),
 completed boolean not null default false,
 created_at timestamptz not null default now(),
 unique (booking_id, visit_number),
 check ((scheduled_date is null) = (scheduled_time is null)),
 check (visit_number <> 1 or scheduled_date is null),
 check (not completed or (actual_minutes is not null and actual_miles is not null and (visit_number = 1 or scheduled_date is not null)))
);
alter table public.booking_visits enable row level security;
revoke all on public.booking_visits from public, anon, authenticated;
grant select on public.booking_visits to authenticated;
create policy booking_visits_owner_read on public.booking_visits for select to authenticated
 using ((select public.is_owner()) and exists (select 1 from public.bookings b where b.id=booking_id and b.owner_id=(select auth.uid())));
create function public.manage_booking_visit(p_booking_id uuid,p_visit_id uuid,p_action text,p_label text default null,p_date date default null,p_time time default null,p_minutes integer default null,p_miles numeric default null,p_completed boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare b public.bookings%rowtype; v public.booking_visits%rowtype; n integer; total numeric;
begin
 if auth.uid() is null or not public.is_owner() then raise exception 'Owner access required'; end if;
 select * into b from public.bookings where id=p_booking_id and owner_id=auth.uid() for update;
 if not found or b.archived_at is not null or lower(b.status) not in ('approved','completed') then raise exception 'Use an active approved work card'; end if;
 if p_action not in ('save','delete') or p_visit_id is null then raise exception 'Invalid visit action'; end if;
 select * into v from public.booking_visits where id=p_visit_id and booking_id=b.id;
 if p_action='delete' then
   if v.id is null or v.visit_number=1 or lower(b.status)='completed' then raise exception 'This visit cannot be deleted'; end if;
   delete from public.booking_visits where id=v.id;
 else
   if p_label is null or length(btrim(p_label)) not between 1 and 100 or p_completed is null then raise exception 'Enter a visit name'; end if;
   if v.id is null then
     if lower(b.status)='completed' then raise exception 'Completed jobs cannot have new visits'; end if;
     insert into public.booking_visits(booking_id,visit_number,label,actual_miles)
       values(b.id,1,'Initial visit',b.business_miles) on conflict(booking_id,visit_number) do nothing;
     select coalesce(max(visit_number),1)+1 into n from public.booking_visits where booking_id=b.id;
     insert into public.booking_visits(id,booking_id,visit_number,label,scheduled_date,scheduled_time,actual_minutes,actual_miles,completed)
       values(p_visit_id,b.id,n,btrim(p_label),p_date,p_time,p_minutes,p_miles,p_completed);
   else
     if lower(b.status)='completed' and not p_completed then raise exception 'Cannot reopen a visit on a completed work card'; end if;
     update public.booking_visits set label=btrim(p_label),scheduled_date=case when v.visit_number=1 then null else p_date end,
       scheduled_time=case when v.visit_number=1 then null else p_time end,actual_minutes=p_minutes,actual_miles=p_miles,completed=p_completed where id=v.id;
   end if;
 end if;
 select coalesce(sum(actual_miles),0) into total from public.booking_visits where booking_id=b.id;
 update public.bookings set business_miles=total where id=b.id;
 return jsonb_build_object('visits',(select coalesce(jsonb_agg(to_jsonb(x) order by x.visit_number),'[]'::jsonb) from public.booking_visits x where x.booking_id=b.id),'business_miles',total);
end $$;
revoke all on function public.manage_booking_visit(uuid,uuid,text,text,date,time,integer,numeric,boolean) from public,anon,authenticated;
grant execute on function public.manage_booking_visit(uuid,uuid,text,text,date,time,integer,numeric,boolean) to authenticated;
create function public.guard_booking_visit_totals() returns trigger language plpgsql security definer set search_path='' as $$
declare total numeric; open_visits integer;
begin
 select sum(coalesce(actual_miles,0)),count(*) filter(where not completed) into total,open_visits from public.booking_visits where booking_id=new.id;
 if total is not null then
   if new.business_miles is distinct from total then raise exception 'Record mileage on individual visits'; end if;
   if lower(new.status)='completed' and lower(old.status)<>'completed' and open_visits>0 then raise exception 'Complete all visits before completing the work card'; end if;
 end if;
 return new;
end $$;
revoke all on function public.guard_booking_visit_totals() from public,anon,authenticated;
create trigger guard_booking_visit_totals before update of business_miles,status on public.bookings for each row execute function public.guard_booking_visit_totals();