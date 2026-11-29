begin;
create table public.preferences(user_id uuid primary key references auth.users(id), singleton boolean not null default true unique check(singleton), display_name text not null default 'My ledger' check(length(display_name)<=100), theme text not null default 'system' check(theme in ('light','dark','system')));
create table public.categories(id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references public.preferences(user_id), name text not null check(length(trim(name)) between 1 and 100), kind text not null check(kind in ('income','expense')), color text not null default '#116c50' check(color ~ '^#[0-9a-fA-F]{6}$'), icon text not null default 'tag', archived boolean not null default false, unique(user_id,id));
create unique index categories_name on public.categories(user_id,kind,lower(trim(name)));
create table public.payment_methods(id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references public.preferences(user_id), name text not null check(length(trim(name)) between 1 and 100), archived boolean not null default false, unique(user_id,id));
create unique index methods_name on public.payment_methods(user_id,lower(trim(name)));
create table public.recurring_rules(id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references public.preferences(user_id),name text not null check(length(trim(name)) between 1 and 100),amount_paise bigint not null check(amount_paise between 1 and 99999999999), category_id uuid not null,payment_method_id uuid not null,anchor_date date not null,next_due date not null,end_date date,frequency text not null check(frequency in ('weekly','monthly','yearly')),active boolean not null default true,unique(user_id,id),foreign key(user_id,category_id) references public.categories(user_id,id),foreign key(user_id,payment_method_id) references public.payment_methods(user_id,id),check(end_date is null or end_date>=anchor_date),check(next_due>=anchor_date));
create table public.transactions(id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references public.preferences(user_id),name text not null check(length(trim(name)) between 1 and 100),amount_paise bigint not null check(amount_paise between 1 and 99999999999),kind text not null check(kind in ('income','expense')),category_id uuid not null,payment_method_id uuid not null,occurred_on date not null check(occurred_on <= (now() at time zone 'Asia/Kolkata')::date),notes text not null default '' check(length(notes)<=2000),recurring_id uuid,foreign key(user_id,category_id) references public.categories(user_id,id),foreign key(user_id,payment_method_id) references public.payment_methods(user_id,id),foreign key(user_id,recurring_id) references public.recurring_rules(user_id,id));
create table public.recurring_payments(user_id uuid not null default auth.uid() references public.preferences(user_id),rule_id uuid not null,due_on date not null,primary key(rule_id,due_on),foreign key(user_id,rule_id) references public.recurring_rules(user_id,id));
create table public.budgets(id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references public.preferences(user_id),month text not null check(month ~ '^\d{4}-(0[1-9]|1[0-2])$'),category_id uuid,amount_paise bigint not null check(amount_paise between 1 and 99999999999),foreign key(user_id,category_id) references public.categories(user_id,id));
create unique index budgets_scope on public.budgets(user_id,month,coalesce(category_id,'00000000-0000-0000-0000-000000000000'::uuid));
create table public.savings_goals(id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references public.preferences(user_id),name text not null check(length(trim(name)) between 1 and 100),target_paise bigint not null check(target_paise between 1 and 99999999999),target_date date not null,description text not null default '' check(length(description)<=2000),icon text not null default 'target',color text not null default '#116c50' check(color ~ '^#[0-9a-fA-F]{6}$'),unique(user_id,id));
create table public.goal_contributions(id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references public.preferences(user_id),goal_id uuid not null,amount_paise bigint not null check(amount_paise<>0 and abs(amount_paise)<=99999999999),occurred_on date not null check(occurred_on <= (now() at time zone 'Asia/Kolkata')::date),notes text not null default '' check(length(notes)<=2000),foreign key(user_id,goal_id) references public.savings_goals(user_id,id));

create function public.lock_owner() returns void language sql security invoker set search_path='' as $$ select pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0)); $$;
create function public.guard_row() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 perform public.lock_owner();
 if TG_OP='UPDATE' then
   if new.user_id<>old.user_id or new.id<>old.id then raise exception 'Ownership and ID are immutable'; end if;
   new.updated_at=now(); new.created_at=old.created_at; new.revision=old.revision+1;
 end if;
 if TG_TABLE_NAME='transactions' then
   if not exists(select 1 from public.categories c where c.id=new.category_id and c.user_id=new.user_id and c.kind=new.kind) then raise exception 'Category type does not match transaction'; end if;
 end if;
 if TG_TABLE_NAME in ('budgets','recurring_rules') then
 if new.category_id is not null then
   if not exists(select 1 from public.categories c where c.id=new.category_id and c.kind='expense') then raise exception 'Choose an expense category'; end if;
 end if;
 end if;
 if TG_TABLE_NAME='goal_contributions' then
   if TG_OP='UPDATE' then
     if new.goal_id<>old.goal_id then raise exception 'Contribution goal is immutable'; end if;
   end if;
   perform 1 from public.savings_goals where id=new.goal_id for update;
   if new.amount_paise + coalesce((select sum(amount_paise) from public.goal_contributions where goal_id=new.goal_id and id<>new.id),0)<0 then raise exception 'Withdrawal exceeds saved amount'; end if;
 end if;
 if TG_TABLE_NAME='categories' and TG_OP='UPDATE' then
 if new.kind<>old.kind then raise exception 'Category type is immutable'; end if;
 end if;
 return new;
end $$;
do $$
declare t text;
begin
 foreach t in array array['categories','payment_methods','transactions','budgets','recurring_rules','savings_goals','goal_contributions'] loop
 execute format('alter table public.%I add column created_at timestamptz not null default now(), add column updated_at timestamptz not null default now(), add column revision integer not null default 1',t);
 execute format('create trigger guard before insert or update on public.%I for each row execute function public.guard_row()',t);
 execute format('create index on public.%I(user_id)',t);
 end loop;
 foreach t in array array['preferences','categories','payment_methods','transactions','budgets','recurring_rules','recurring_payments','savings_goals','goal_contributions'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('create policy owner on public.%I for all to authenticated using (user_id=(select auth.uid())) with check(user_id=(select auth.uid()))',t);
 execute format('revoke all on public.%I from anon, authenticated',t);
 execute format('grant select on public.%I to authenticated',t);
 if t not in ('preferences','recurring_payments') then execute format('grant insert,update,delete on public.%I to authenticated',t); end if;
 end loop;
end $$;
grant update(display_name,theme) on public.preferences to authenticated;
 grant insert,delete on public.recurring_payments to authenticated;
create index transactions_date on public.transactions(user_id,occurred_on);
create index contributions_goal on public.goal_contributions(user_id,goal_id);

create function public.complete_payment(rule uuid, expected_date date) returns void language plpgsql security invoker set search_path='' as $$
declare r public.recurring_rules; target date; lastday date;
begin
 perform public.lock_owner();
 select * into r from public.recurring_rules where id=rule and user_id=auth.uid() for update;
 if not found or not r.active or r.next_due<>expected_date then raise exception 'Payment changed. Refresh to see its status.'; end if;
 if r.next_due>(now() at time zone 'Asia/Kolkata')::date or (r.end_date is not null and r.next_due>r.end_date) then raise exception 'Payment is not due'; end if;
 insert into public.recurring_payments(user_id,rule_id,due_on) values(auth.uid(),r.id,r.next_due);
 insert into public.transactions(user_id,name,amount_paise,kind,category_id,payment_method_id,occurred_on,recurring_id) values(auth.uid(),r.name,r.amount_paise,'expense',r.category_id,r.payment_method_id,r.next_due,r.id);
 if r.frequency='weekly' then target=r.next_due+7;
 else
 target=(date_trunc('month',r.next_due)+case when r.frequency='yearly' then interval '1 year' else interval '1 month' end)::date;
 lastday=(target+interval '1 month - 1 day')::date;
 target=target+least(extract(day from r.anchor_date)::int,extract(day from lastday)::int)-1;
 end if;
 update public.recurring_rules set next_due=target,active=(r.end_date is null or target<=r.end_date) where id=r.id;
end $$;

create function public.seed_owner(owner uuid) returns void language plpgsql set search_path='' as $$
declare n text;
begin
 insert into public.preferences(user_id) values(owner);
 foreach n in array array['Food & Dining','Groceries','Transportation','Fuel','Shopping','Education','Health & Fitness','Entertainment','Subscriptions','Bills & Utilities','Personal Care','Travel','Gifts','Other'] loop
 insert into public.categories(user_id,name,kind) values(owner,n,'expense'); end loop;
 foreach n in array array['Salary','Allowance','Freelance','Investments','Gifts','Other Income'] loop insert into public.categories(user_id,name,kind) values(owner,n,'income'); end loop;
 foreach n in array array['Cash','UPI','Credit Card','Debit Card','Bank Transfer'] loop insert into public.payment_methods(user_id,name) values(owner,n); end loop;
end $$;
revoke all on function public.seed_owner(uuid) from public,anon,authenticated;

create function public.backup() returns jsonb language plpgsql security invoker set search_path='' as $$
declare result jsonb=jsonb_build_object('schemaVersion',1,'currency','INR','exportedAt',now()); t text; rows jsonb;
begin
 perform public.lock_owner();
 foreach t in array array['categories','payment_methods','transactions','budgets','recurring_rules','recurring_payments','savings_goals','goal_contributions','preferences'] loop
 execute format('select coalesce(jsonb_agg(to_jsonb(x)-''user_id''),''[]''::jsonb) from public.%I x where user_id=auth.uid()',t) into rows;
 result=result||jsonb_build_object(t,rows);
 end loop;
 return result;
end $$;
create function public.reset_finances() returns void language plpgsql security invoker set search_path='' as $$
begin
 perform public.lock_owner();
 delete from public.goal_contributions where user_id=auth.uid() and amount_paise<0;
 delete from public.goal_contributions where user_id=auth.uid();
 delete from public.transactions where user_id=auth.uid();
 delete from public.recurring_payments where user_id=auth.uid();
 delete from public.recurring_rules where user_id=auth.uid();
 delete from public.budgets where user_id=auth.uid();
 delete from public.savings_goals where user_id=auth.uid();
end $$;
create function public.restore_backup(payload jsonb) returns void language plpgsql security invoker set search_path='' as $$
declare t text; item jsonb; cols text; vals text; key text;
begin
 perform public.lock_owner();
 if payload->>'schemaVersion'<>'1' or payload->>'currency'<>'INR' then raise exception 'Unsupported backup'; end if;
 if exists(select 1 from public.transactions) or exists(select 1 from public.savings_goals) or exists(select 1 from public.recurring_rules) or exists(select 1 from public.budgets) then raise exception 'Restore requires an empty financial workspace'; end if;
 delete from public.categories where user_id=auth.uid();
 delete from public.payment_methods where user_id=auth.uid();
 foreach t in array array['categories','payment_methods','recurring_rules','savings_goals','transactions','budgets','goal_contributions','recurring_payments'] loop
 if jsonb_typeof(payload->t)<>'array' then raise exception 'Invalid backup table'; end if;
 for item in select value from jsonb_array_elements(payload->t) loop
 cols='user_id'; vals=quote_literal(auth.uid());
 for key in select column_name from information_schema.columns where table_schema='public' and table_name=t and column_name<>'user_id' loop
 if item ? key then cols=cols||','||quote_ident(key); vals=vals||','||coalesce(quote_literal(item->>key),'NULL'); end if;
 end loop;
 execute format('insert into public.%I (%s) values (%s)',t,cols,vals);
 end loop;
 end loop;
 update public.preferences set theme=coalesce(payload->'preferences'->0->>'theme','system'),display_name=coalesce(payload->'preferences'->0->>'display_name','My ledger') where user_id=auth.uid();
end $$;
revoke all on all functions in schema public from public,anon;
grant execute on function public.lock_owner(),public.guard_row(),public.complete_payment(uuid,date),public.backup(),public.reset_finances(),public.restore_backup(jsonb) to authenticated;
commit;
