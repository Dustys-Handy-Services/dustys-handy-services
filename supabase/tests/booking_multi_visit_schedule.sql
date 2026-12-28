begin;
select set_config('request.jwt.claim.sub',(select user_id::text from public.business_owner where id=1),true);
set local role authenticated;
do $test$
declare b uuid; v uuid:=gen_random_uuid(); first_v uuid; r jsonb; blocked boolean:=false;
begin
 insert into public.bookings(owner_id,customer,phone,service,booking_date,booking_time,address,duration,estimated_price,business_miles)
 values(auth.uid(),'ROLLBACK VISIT TEST','5550000000','Visit test',current_date,'12:00','Test address','2',125,8) returning id into b;
 update public.bookings set status='Approved' where id=b;
 r:=public.manage_booking_visit(b,v,'save','Return visit',current_date+1,'13:00',null,null,false);
 if jsonb_array_length(r->'visits')<>2 or (r->>'business_miles')::numeric<>8 then raise exception 'Initial visit or mileage failed'; end if;
 first_v:=(r->'visits'->0->>'id')::uuid;
 begin update public.bookings set status='Completed' where id=b; exception when raise_exception then blocked:=true; end;
 if not blocked then raise exception 'Open visit completion guard failed'; end if;
 r:=public.manage_booking_visit(b,first_v,'save','Inspection',null,null,45,8,true);
 r:=public.manage_booking_visit(b,v,'save','Replacement',current_date+1,'13:00',75,12,true);
 if (r->>'business_miles')::numeric<>20 then raise exception 'Mileage sum failed'; end if;
 r:=public.manage_booking_visit(b,v,'delete');
 if (r->>'business_miles')::numeric<>8 then raise exception 'Delete mileage rollback failed'; end if;
 r:=public.manage_booking_visit(b,v,'save','Replacement',current_date+1,'13:00',75,12,true);
 update public.bookings set status='Completed' where id=b;
 if not exists(select 1 from public.bookings where id=b and business_miles=20 and estimated_price=125 and final_price is null and status='Completed') then raise exception 'Final booking totals wrong'; end if;
end $test$;
rollback;
select 'PASS: two visits, completion guard, edit, deletion, mileage totals, unchanged price' as result;