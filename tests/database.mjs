import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
const db = new PGlite();
const owner = "10000000-0000-0000-0000-000000000001";
const outsider = "10000000-0000-0000-0000-000000000002";
await db.exec(
  `create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$; grant usage on schema auth,public to authenticated,anon; grant execute on function auth.uid() to authenticated,anon;`,
);
for (const file of ["001_ledger.sql", "002_operations.sql", "003_sync.sql"])
  await db.exec(
    await readFile(
      new URL("../supabase/migrations/" + file, import.meta.url),
      "utf8",
    ),
  );
await db.exec(
  `insert into auth.users values ('${owner}'),('${outsider}'); select public.seed_owner('${owner}'); set role authenticated; select set_config('request.jwt.claim.sub','${owner}',false);`,
);
const cat = (
  await db.query("select id from categories where kind='expense' limit 1")
).rows[0].id;
const method = (await db.query("select id from payment_methods limit 1"))
  .rows[0].id;
const day = (
  await db.query(
    "select (now() at time zone 'Asia/Kolkata')::date::text as day",
  )
).rows[0].day;
const insert = await db.query(
  "insert into transactions(name,amount_paise,kind,category_id,payment_method_id,occurred_on) values ($1,12500,$2,$3,$4,$5) returning id,revision",
  ["Lunch", "expense", cat, method, day],
);
await db.query("update transactions set name=$1 where id=$2", [
  "Lunch updated",
  insert.rows[0].id,
]);
assert.equal(
  (await db.query("select revision from transactions")).rows[0].revision,
  2,
);
const rule = (
  await db.query(
    "insert into recurring_rules(name,amount_paise,category_id,payment_method_id,anchor_date,next_due,frequency) values ('Internet',99900,$1,$2,$3,$3,'monthly') returning id",
    [cat, method, day],
  )
).rows[0].id;
await db.query("select complete_payment($1,$2)", [rule, day]);
await assert.rejects(
  db.query("select complete_payment($1,$2)", [rule, day]),
  /changed/,
);
assert.equal(
  (await db.query("select count(*)::int n from transactions")).rows[0].n,
  2,
);
const goal = (
  await db.query(
    "insert into savings_goals(name,target_paise,target_date) values ('Trip',1000000,$1) returning id",
    [day],
  )
).rows[0].id;
await db.query(
  "insert into goal_contributions(goal_id,amount_paise,occurred_on) values($1,10000,$2)",
  [goal, day],
);
await assert.rejects(
  db.query(
    "insert into goal_contributions(goal_id,amount_paise,occurred_on) values($1,-10001,$2)",
    [goal, day],
  ),
  /exceeds/,
);
const snapshot = (await db.query("select backup() data")).rows[0].data;
const original=snapshot.transactions[0];
await db.query('select import_transactions($1)',[[original]]);
assert.equal((await db.query('select count(*)::int n from transactions')).rows[0].n,2);
await assert.rejects(db.query('select import_transactions($1)',[[{...original,name:'Changed'}]]),/Conflicting/);
await assert.rejects(db.query('select import_transactions($1)',[[
 {...original,id:'20000000-0000-0000-0000-000000000001'},
 {...original,id:'20000000-0000-0000-0000-000000000002',amount_paise:0}
]]));
assert.equal((await db.query('select count(*)::int n from transactions')).rows[0].n,2);
await db.query("update categories set name='Archived food',archived=true where id=$1",[cat]);
assert.equal((await db.query('select count(*)::int n from transactions')).rows[0].n,2);
await db.query("insert into budgets(month,amount_paise) values('2026-01',100000)");
await db.query("select copy_budgets('2026-02')");
await db.query("select copy_budgets('2026-02')");
assert.equal((await db.query("select count(*)::int n from budgets where month='2026-02'")).rows[0].n,1);
assert.equal(snapshot.transactions.length, 2);
assert.equal(
  (await db.query("select workspace() data")).rows[0].data.transactions.length,
  2,
);
assert.equal(
  typeof (await db.query("select workspace_version() v")).rows[0].v,
  "string",
);
await db.exec(`select set_config('request.jwt.claim.sub','${outsider}',false)`);
assert.equal((await db.query("select * from transactions")).rows.length, 0);
await assert.rejects(
  db.query("insert into preferences(user_id) values($1)", [outsider]),
  /permission denied/,
);
await assert.rejects(
  db.query(
    "insert into transactions(name,amount_paise,kind,category_id,payment_method_id,occurred_on) values ('Intrusion',100,'expense',$1,$2,$3)",
    [cat, method, day],
  ),
);
await db.exec(`select set_config('request.jwt.claim.sub','${owner}',false)`);
await db.query("select reset_finances()");
assert.equal((await db.query("select * from transactions")).rows.length, 0);
await db.query('select restore_backup($1)',[snapshot]);
assert.equal((await db.query('select count(*)::int n from transactions')).rows[0].n,2);
// A fresh owner database models restoration after a lost project.
await db.exec(
  "reset role; drop schema public cascade; create schema public; grant usage on schema public to authenticated,anon;",
);
for (const file of ["001_ledger.sql", "002_operations.sql", "003_sync.sql"])
  await db.exec(
    await readFile(
      new URL("../supabase/migrations/" + file, import.meta.url),
      "utf8",
    ),
  );
await db.exec(
  `select seed_owner('${owner}'); set role authenticated; select set_config('request.jwt.claim.sub','${owner}',false)`,
);
await db.query("select restore_backup($1)", [snapshot]);
assert.equal(
  (await db.query("select count(*)::int n from transactions")).rows[0].n,
  2,
);
await assert.rejects(
  db.query("select restore_backup($1)", [snapshot]),
  /empty/,
);
await db.exec("set role anon");
await assert.rejects(
  db.query("select * from transactions"),
  /permission denied/,
);
await db.close();
console.log(
  "PostgreSQL checks passed: migrations, CRUD revision, recurring replay, withdrawal guard, ownership, reset, backup restore, anonymous access.",
);
