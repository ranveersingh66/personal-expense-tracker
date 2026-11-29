begin;
create function public.import_transactions(rows jsonb) returns void language plpgsql security invoker set search_path='' as $$
declare r jsonb; existing public.transactions;
begin
 perform public.lock_owner();
 if jsonb_typeof(rows)<>'array' or jsonb_array_length(rows)>10000 then raise exception 'Invalid import'; end if;
 for r in select value from jsonb_array_elements(rows) loop
 select * into existing from public.transactions where id=(r->>'id')::uuid;
 if found then
 if existing.name<>r->>'name' or existing.amount_paise<>(r->>'amount_paise')::bigint or existing.kind<>r->>'kind' or existing.category_id<>(r->>'category_id')::uuid or existing.payment_method_id<>(r->>'payment_method_id')::uuid or existing.occurred_on<>(r->>'occurred_on')::date or existing.notes<>coalesce(r->>'notes','') then raise exception 'Conflicting duplicate ID'; end if;
 else
 insert into public.transactions(id,user_id,name,amount_paise,kind,category_id,payment_method_id,occurred_on,notes) values((r->>'id')::uuid,auth.uid(),r->>'name',(r->>'amount_paise')::bigint,r->>'kind',(r->>'category_id')::uuid,(r->>'payment_method_id')::uuid,(r->>'occurred_on')::date,coalesce(r->>'notes',''));
 end if;
 end loop;
end $$;
create function public.copy_budgets(target_month text) returns void language plpgsql security invoker set search_path='' as $$
begin
 perform public.lock_owner();
 insert into public.budgets(user_id,month,category_id,amount_paise)
 select auth.uid(),target_month,b.category_id,b.amount_paise from public.budgets b where b.user_id=auth.uid() and b.month=to_char((target_month||'-01')::date-interval '1 month','YYYY-MM')
 on conflict do nothing;
end $$;
-- Every financial mutation shares the same owner lock, including deletions.
create function public.guard_delete() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 perform public.lock_owner();
 if TG_TABLE_NAME='goal_contributions' then
 if old.amount_paise>0 and coalesce((select sum(amount_paise) from public.goal_contributions where goal_id=old.goal_id and id<>old.id),0)<0 then raise exception 'Deleting this allocation would leave negative savings'; end if;
 end if;
 return old;
end $$;
do $$
declare t text;
begin
 foreach t in array array['categories','payment_methods','transactions','budgets','recurring_rules','savings_goals','goal_contributions'] loop execute format('create trigger deletion_guard before delete on public.%I for each row execute function public.guard_delete()',t); end loop;
end $$;
revoke all on function public.import_transactions(jsonb),public.copy_budgets(text),public.guard_delete() from public,anon;
grant execute on function public.import_transactions(jsonb),public.copy_budgets(text),public.guard_delete() to authenticated;
commit;
