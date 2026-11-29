begin;
create function public.workspace_version() returns text language plpgsql security invoker set search_path='' as $$
declare t text; result text=''; stamp text;
begin
 foreach t in array array['categories','payment_methods','transactions','budgets','recurring_rules','savings_goals','goal_contributions'] loop
 execute format('select count(*)::text||coalesce(max(updated_at)::text,'''')||coalesce(sum(revision)::text,'''') from public.%I where user_id=auth.uid()',t) into stamp;
 result=result||stamp;
 end loop;
 select result||coalesce(string_agg(to_jsonb(p)::text,''),'') into result from public.preferences p where user_id=auth.uid();
 return md5(result);
end $$;
create function public.workspace() returns jsonb language plpgsql security invoker set search_path='' as $$
declare t text; result jsonb='{}'; rows jsonb;
begin
 perform public.lock_owner();
 foreach t in array array['categories','payment_methods','transactions','budgets','recurring_rules','savings_goals','goal_contributions','preferences'] loop
 execute format('select coalesce(jsonb_agg(to_jsonb(x) order by %I),''[]''::jsonb) from public.%I x where user_id=auth.uid()',case when t='preferences' then 'user_id' else 'id' end,t) into rows;
 result=result||jsonb_build_object(t,rows);
 end loop;
 return result;
end $$;
revoke all on function public.workspace_version(),public.workspace() from public,anon;
grant execute on function public.workspace_version(),public.workspace() to authenticated;
commit;
