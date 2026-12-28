-- Server rules of ADR-128, ADR-130 and ADR-132, checked on a plain PostgreSQL with tools/supabase/stub-auth.sql.
-- Run: bash tools/supabase/test-sql.sh  (needs PostgreSQL 15+; CI job `sql`). Any failed check raises.
\set ON_ERROR_STOP on
insert into auth.users values ('00000000-0000-0000-0000-00000000000a', 'a@example.com'),
                              ('00000000-0000-0000-0000-00000000000b', 'b@example.com');

create or replace function pg_temp.as_user(u text) returns void language sql as $$
  select set_config('test.uid', coalesce(u, ''), false);
$$;
create or replace function pg_temp.expect_error(q text, code text) returns void language plpgsql as $$
begin
  execute q;
  raise exception 'expected error % from: %', code, q;
exception when others then
  if sqlstate <> code then raise exception 'expected % got % (%) from: %', code, sqlstate, sqlerrm, q; end if;
end $$;

set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
-- 1. Save, then update with the right revision; a stale revision is a conflict (ADR-129).
create temp table t_ids (k text, id uuid);
grant all on t_ids to authenticated;
insert into t_ids select 'r1', (public.save_record(null, 'design', 'Chest', '{"a":1}', 3, null)).id;
do $$ declare r public.records; begin
  select * into r from public.save_record((select id from t_ids where k = 'r1'), 'design', 'Chest 2', '{"a":2}', 3, 1);
  if r.revision <> 2 or r.name <> 'Chest 2' then raise exception 'update failed: %', r; end if;
end $$;
select pg_temp.expect_error(format('select public.save_record(%L, ''design'', ''x'', ''{}'', 3, 1)', (select id from t_ids where k = 'r1')), '40001');

-- 2. Another user sees nothing of A's and cannot change it.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
do $$ begin
  if (select count(*) from public.records) <> 0 then raise exception 'B sees A''s records'; end if;
end $$;
select pg_temp.expect_error(format('select public.save_record(%L, ''design'', ''x'', ''{}'', 3, 2)', (select id from t_ids where k = 'r1')), '40001');
-- Direct table writes are refused for every signed-in user (G-544 L-2): writes go only through the functions.
select pg_temp.expect_error($q$update public.records set name = 'hacked'$q$, '42501');
select pg_temp.expect_error($q$delete from public.records$q$, '42501');
select pg_temp.expect_error($q$insert into public.records (kind, body, body_schema) values ('design', '{}', 3)$q$, '42501');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
do $$ begin
  if (select name from public.records) <> 'Chest 2' then raise exception 'B changed A''s record'; end if;
end $$;

-- 3. Caps: one item over 2 MB is refused (G-223).
select pg_temp.expect_error($q$select public.save_record(null, 'design', 'big', jsonb_build_object('x', repeat('a', 2200000)), 3, null)$q$, '54000');

-- 4. Shares: created only for one's own record, opened by anyone with only name, kind and body (ADR-132).
select public.create_share((select id from t_ids where k = 'r1'), 'AAAAAAAAAAAAAAAAAAAAAA');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.expect_error(format('select public.create_share(%L, ''BBBBBBBBBBBBBBBBBBBBBB'')', (select id from t_ids where k = 'r1')), 'P0002');
select pg_temp.expect_error($q$insert into public.shares (id, record_id) values ('CCCCCCCCCCCCCCCCCCCCCC', gen_random_uuid())$q$, '42501');
reset role;
set role anon;
select pg_temp.as_user(null);
do $$ declare n int; begin
  select count(*) into n from public.open_share('AAAAAAAAAAAAAAAAAAAAAA') where name = 'Chest 2' and body = '{"a":2}';
  if n <> 1 then raise exception 'anon could not open the share'; end if;
  if (select count(*) from public.open_share('nope-nope-nope-nope-nope')) <> 0 then raise exception 'unknown id opened'; end if;
end $$;
select pg_temp.expect_error('select * from public.records', '42501');
select pg_temp.expect_error('select * from public.shares', '42501');
select pg_temp.expect_error($q$select public.save_record(null, 'design', 'x', '{}', 3, null)$q$, '42501');
select pg_temp.expect_error('select public.purge_trash()', '42501');
reset role;
set role authenticated;

-- 5. The share shows the latest saved version (G-238); stopped by its owner only (G-237).
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select public.save_record((select id from t_ids where k = 'r1'), 'design', 'Chest 3', '{"a":3}', 3, 2);
do $$ begin
  if (select body from public.open_share('AAAAAAAAAAAAAAAAAAAAAA')) <> '{"a":3}' then raise exception 'not the latest version'; end if;
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select public.stop_share('AAAAAAAAAAAAAAAAAAAAAA');
do $$ begin
  if (select count(*) from public.open_share('AAAAAAAAAAAAAAAAAAAAAA')) <> 1 then raise exception 'B stopped A''s link'; end if;
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select public.stop_share('AAAAAAAAAAAAAAAAAAAAAA');
do $$ begin
  if (select count(*) from public.open_share('AAAAAAAAAAAAAAAAAAAAAA')) <> 0 then raise exception 'stopped link still opens'; end if;
end $$;

-- 6. Trash: a trashed record no longer opens by link; purge removes only 7-day-old trash (G-228).
insert into t_ids select 'r2', (public.save_record(null, 'template', 'T', '{}', 1, null)).id;
select public.create_share((select id from t_ids where k = 'r2'), 'DDDDDDDDDDDDDDDDDDDDDD');
select public.trash_record((select id from t_ids where k = 'r2'), true);
do $$ begin
  if (select count(*) from public.open_share('DDDDDDDDDDDDDDDDDDDDDD')) <> 0 then raise exception 'trashed item opens'; end if;
  if public.purge_trash() <> 0 then raise exception 'purged fresh trash'; end if;
end $$;
-- Age the trash as the database owner: signed-in users cannot write the table directly (G-544 L-2).
reset role;
update public.records set deleted_at = now() - interval '8 days' where id = (select id from t_ids where k = 'r2');
set role authenticated;
-- Both functions run as the database owner, so only their owner filter keeps other accounts out (audit P6-05): B can
-- neither purge A's old trash, nor restore it, nor trash A's live record.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
do $$ begin
  if public.purge_trash() <> 0 then raise exception 'B purged A''s trash'; end if;
end $$;
select public.trash_record((select id from t_ids where k = 'r2'), false);
select public.trash_record((select id from t_ids where k = 'r1'), true);
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
do $$ begin
  if not exists (select 1 from public.records where id = (select id from t_ids where k = 'r2') and deleted_at is not null)
    then raise exception 'B purged or restored A''s trash'; end if;
  if not exists (select 1 from public.records where id = (select id from t_ids where k = 'r1') and deleted_at is null)
    then raise exception 'B trashed A''s record'; end if;
  if public.purge_trash() <> 1 then raise exception 'old trash not purged'; end if;
end $$;

-- 7. Audit 2026-12-23: anon cannot call the signed-in functions (S7).
reset role;
set role anon;
select pg_temp.expect_error($q$select public.create_share(gen_random_uuid(), 'EEEEEEEEEEEEEEEEEEEEEE')$q$, '42501');
select pg_temp.expect_error($q$select public.stop_share('AAAAAAAAAAAAAAAAAAAAAA')$q$, '42501');
select pg_temp.expect_error('select public.delete_my_account()', '42501');
-- Row cap (S4): 5000 rows per account; a save that does not grow an existing row still works.
reset role;
insert into public.records (owner, kind, body, body_schema)
  select '00000000-0000-0000-0000-00000000000b', 'design', '{}', 3 from generate_series(1, 5000);
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.expect_error($q$select public.save_record(null, 'design', 'x', '{}', 3, null)$q$, '53100');
do $$ begin
  perform public.save_record((select id from public.records limit 1), 'design', '', '{}', 3, 1);
end $$;
-- Opens per owner (S4): 600 an hour over all links.
reset role;
insert into public.records (id, owner, kind, body, body_schema)
  values ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000000a', 'design', '{}', 3);
insert into public.shares (id, record_id, owner)
  select 'owner-limit-link-000000' || n, '00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000000a'
  from generate_series(1, 6) n;
insert into public.share_opens (share_id)
  select 'owner-limit-link-000000' || n from generate_series(1, 5) n, generate_series(1, 120);
select pg_temp.expect_error($q$select * from public.open_share('owner-limit-link-0000006')$q$, '53400');
-- Project-wide assistant budget (S1).
update public.assistant_budget set daily_cap = 1;
do $$ begin
  if public.assistant_take('00000000-0000-0000-0000-00000000000a', 50) <> 49 then raise exception 'first refused'; end if;
  if public.assistant_take('00000000-0000-0000-0000-00000000000b', 50) <> -2 then raise exception 'budget passed'; end if;
end $$;
-- Audit 2026-12-24. Own cap still -1 (A24-020); usage is readable only for oneself (A24-037).
update public.assistant_budget set daily_cap = 500;
do $$ begin
  if public.assistant_take('00000000-0000-0000-0000-00000000000a', 1) <> -1 then raise exception 'own cap passed'; end if;
end $$;
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
do $$ begin
  if jsonb_array_length(public.my_assistant_usage()) <> 1 then raise exception 'own usage missing'; end if;
  if public.my_assistant_usage()->0->>'count' <> '1' then raise exception 'wrong usage'; end if;
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
do $$ begin
  if public.my_assistant_usage() <> '[]'::jsonb then raise exception 'B sees usage of A'; end if;
end $$;
select pg_temp.expect_error('select public.purge_all_trash()', '42501');
-- Server purge (A24-074): old Trash of every account goes, fresh Trash stays.
reset role;
insert into public.records (owner, kind, body, body_schema, deleted_at) values
  ('00000000-0000-0000-0000-00000000000a', 'design', '{}', 3, now() - interval '8 days'),
  ('00000000-0000-0000-0000-00000000000a', 'design', '{}', 3, now() - interval '1 day');
do $$ begin
  if public.purge_all_trash() <> 1 then raise exception 'server purge wrong'; end if;
  if not exists (select 1 from pg_indexes where indexname = 'shares_record') then raise exception 'no index'; end if;
end $$;
-- At most 500 active links (A24-057).
insert into public.shares (id, record_id, owner, created_at)
  select 'cap-limit-link-00000000' || n, '00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000000a',
    now() - interval '2 hours'
  from generate_series(1, 500) n;
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select pg_temp.expect_error($q$select public.create_share('00000000-0000-0000-0000-0000000000f1', 'FFFFFFFFFFFFFFFFFFFFFF')$q$, '54000');

-- Limits of a third account (audit P6-10).
reset role;
insert into auth.users values ('00000000-0000-0000-0000-00000000000c', 'c@example.com');
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
-- 25 MB per account: 13 items of almost 2 MB fit, the 14th does not; a small one still does.
do $$ begin
  for i in 1..13 loop
    perform public.save_record(null, 'design', 'q', jsonb_build_object('x', repeat('a', 1990000)), 3, null);
  end loop;
end $$;
select pg_temp.expect_error($q$select public.save_record(null, 'design', 'q', jsonb_build_object('x', repeat('a', 1990000)), 3, null)$q$, '53100');
insert into t_ids select 'r3', (public.save_record(null, 'design', 'small', '{}', 3, null)).id;
-- 120 opens of one link in an hour.
select public.create_share((select id from t_ids where k = 'r3'), 'hour-limit-link-00000001');
reset role;
insert into public.share_opens (share_id) select 'hour-limit-link-00000001' from generate_series(1, 119);
set role authenticated;
do $$ begin
  if (select count(*) from public.open_share('hour-limit-link-00000001')) <> 1 then raise exception '120th open refused'; end if;
end $$;
select pg_temp.expect_error($q$select * from public.open_share('hour-limit-link-00000001')$q$, '53400');
-- 30 new links in an hour.
do $$ begin
  for i in 2..30 loop
    perform public.create_share((select id from t_ids where k = 'r3'), 'hour-limit-link-' || lpad(i::text, 8, '0'));
  end loop;
end $$;
select pg_temp.expect_error($q$select public.create_share((select id from t_ids where k = 'r3'), 'hour-limit-link-00000031')$q$, '53400');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');

-- 8. Delete my account removes the sign-in, every record and share at once (ADR-130, G-232).
select public.delete_my_account();
reset role;
do $$ begin
  if exists (select 1 from auth.users where id = '00000000-0000-0000-0000-00000000000a') then raise exception 'user kept'; end if;
  if exists (select 1 from public.records where owner = '00000000-0000-0000-0000-00000000000a') then raise exception 'records kept'; end if;
  if exists (select 1 from public.shares where owner = '00000000-0000-0000-0000-00000000000a') then raise exception 'shares kept'; end if;
  if not exists (select 1 from auth.users where id = '00000000-0000-0000-0000-00000000000b') then raise exception 'other user deleted'; end if;
end $$;
-- 9. Share links send the item's board pictures (ADR-325), from its owner's account only.
insert into auth.users values ('00000000-0000-0000-0000-00000000000d', 'd@example.com'),
                              ('00000000-0000-0000-0000-00000000000e', 'e@example.com');
set role authenticated;
-- E's pictures: one with an id that D's item names, one only E has.
select pg_temp.as_user('00000000-0000-0000-0000-00000000000e');
select public.save_record(null, 'image', 'theirs', '{"id":"p-other","by":"e"}', 1, null);
select public.save_record(null, 'image', 'theirs', '{"id":"p1","by":"e"}', 1, null);
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
insert into t_ids select 'pic-item', (public.save_record(null, 'design', 'With pictures',
  '{"materials":[{"image":{"id":"p1"}},{"image":{"id":"p2"}},{"image":{"id":"p-other"}},{"image":{"id":"p-trash"}}],
    "id":"p-unnamed"}', 3, null)).id;
select public.save_record(null, 'image', 'p1', '{"id":"p1","by":"d","v":1}', 1, null);
select public.save_record(null, 'image', 'p1', '{"id":"p1","by":"d","v":2}', 1, null);
select public.save_record(null, 'image', 'p2', '{"id":"p2","by":"d"}', 1, null);
select public.save_record(null, 'image', 'unnamed', '{"id":"p-unnamed","by":"d"}', 1, null);
insert into t_ids select 'pic-trash', (public.save_record(null, 'image', 'gone', '{"id":"p-trash","by":"d"}', 1, null)).id;
select public.trash_record((select id from t_ids where k = 'pic-trash'), true);
select public.create_share((select id from t_ids where k = 'pic-item'), 'pictures-link-00000001');
reset role;
set role anon;
select pg_temp.as_user(null);
-- Only what the item names, the newest record of each, never another owner's or a trashed one.
do $$ declare got jsonb; begin
  select jsonb_agg(body order by body ->> 'id') into got from public.open_share_pictures('pictures-link-00000001');
  if got is distinct from '[{"id":"p1","by":"d","v":2},{"id":"p2","by":"d"}]'::jsonb then
    raise exception 'wrong pictures: %', got;
  end if;
  if (select count(*) from public.open_share_pictures('nope-nope-nope-nope-nope')) <> 0 then
    raise exception 'unknown id gave pictures';
  end if;
end $$;
select pg_temp.expect_error('select * from public.share_picture_opens', '42501');
-- A trashed item gives nothing; restored, it gives them again; a stopped link gives nothing.
reset role;
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
select public.trash_record((select id from t_ids where k = 'pic-item'), true);
do $$ begin
  if (select count(*) from public.open_share_pictures('pictures-link-00000001')) <> 0 then
    raise exception 'trashed item gave pictures';
  end if;
end $$;
select public.trash_record((select id from t_ids where k = 'pic-item'), false);
do $$ begin
  if (select count(*) from public.open_share_pictures('pictures-link-00000001')) <> 2 then
    raise exception 'restored item gave no pictures';
  end if;
end $$;
select public.stop_share('pictures-link-00000001');
do $$ begin
  if (select count(*) from public.open_share_pictures('pictures-link-00000001')) <> 0 then
    raise exception 'stopped link gave pictures';
  end if;
end $$;
-- 12 MB a request: of seven pictures of almost 2 MB and a small one, the small one and six large ones are sent.
do $$ declare ids jsonb; begin
  for i in 1..7 loop
    perform public.save_record(null, 'image', 'big',
      jsonb_build_object('id', 'big' || i, 'data', repeat('a', 1900000 + i)), 1, null);
  end loop;
  perform public.save_record(null, 'image', 'small', '{"id":"small"}', 1, null);
  select jsonb_agg(jsonb_build_object('image', jsonb_build_object('id', x))) into ids
    from (select 'big' || n as x from generate_series(1, 7) n union all select 'small') w;
  insert into t_ids select 'big-item', (public.save_record(null, 'template', 'Big', jsonb_build_object('m', ids), 1, null)).id;
end $$;
select public.create_share((select id from t_ids where k = 'big-item'), 'pictures-big-000000001');
do $$ declare n int; total bigint; has_last boolean; begin
  select count(*), sum(octet_length(body::text)), bool_or(body ->> 'id' = 'big7') into n, total, has_last
    from public.open_share_pictures('pictures-big-000000001');
  if n <> 7 or total > 12 * 1024 * 1024 or has_last then
    raise exception '12 MB limit: % pictures, % bytes, biggest sent %', n, total, has_last;
  end if;
end $$;
-- 60 requests per link an hour; older ones do not count.
select public.create_share((select id from t_ids where k = 'pic-item'), 'pictures-link-00000002');
reset role;
delete from public.share_picture_opens;
insert into public.share_picture_opens (share_id) select 'pictures-link-00000002' from generate_series(1, 59);
insert into public.share_picture_opens (share_id, at)
  select 'pictures-link-00000002', now() - interval '2 hours' from generate_series(1, 100);
set role anon;
do $$ begin
  if (select count(*) from public.open_share_pictures('pictures-link-00000002')) <> 2 then
    raise exception '60th picture request refused';
  end if;
end $$;
select pg_temp.expect_error($q$select * from public.open_share_pictures('pictures-link-00000002')$q$, '53400');
-- 300 per owner an hour over all links; another owner's links still answer.
reset role;
insert into public.shares (id, record_id, owner)
  select 'pictures-many-0000000' || n, (select id from t_ids where k = 'pic-item'), '00000000-0000-0000-0000-00000000000d'
  from generate_series(1, 6) n;
delete from public.share_picture_opens;
insert into public.share_picture_opens (share_id)
  select 'pictures-many-0000000' || n from generate_series(1, 4) n, generate_series(1, 60);
insert into public.share_picture_opens (share_id) select 'pictures-many-00000005' from generate_series(1, 59);
set role anon;
do $$ begin
  if (select count(*) from public.open_share_pictures('pictures-many-00000006')) <> 2 then
    raise exception '300th picture request refused';
  end if;
end $$;
select pg_temp.expect_error($q$select * from public.open_share_pictures('pictures-many-00000006')$q$, '53400');
reset role;
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000e');
insert into t_ids select 'e-item', (public.save_record(null, 'design', 'E', '{"image":{"id":"p1"}}', 3, null)).id;
select public.create_share((select id from t_ids where k = 'e-item'), 'pictures-other-0000001');
do $$ begin
  if (select body ->> 'by' from public.open_share_pictures('pictures-other-0000001')) <> 'e' then
    raise exception 'owner limit reached another account';
  end if;
end $$;
reset role;

-- 10. A failed assistant call gives its unit back, to the account and the project, never below zero (G-732).
reset role;
insert into auth.users values ('00000000-0000-0000-0000-0000000000f2', 'f2@example.com');
update public.assistant_budget set daily_cap = 500;
do $$
declare
  u constant uuid := '00000000-0000-0000-0000-0000000000f2';
  before_day integer := coalesce((select count from public.assistant_days where day = current_date), 0);
begin
  perform public.assistant_take(u, 5);
  perform public.assistant_give(u, now() - interval '1 day');
  if (select count from public.assistant_usage where user_id = u and day = current_date) <> 1 then
    raise exception 'yesterday''s take was given back';
  end if;
  perform public.assistant_give(u, now());
  perform public.assistant_give(u, now());
  if (select count from public.assistant_usage where user_id = u and day = current_date) <> 0 then
    raise exception 'account allowance wrong';
  end if;
  if (select count from public.assistant_days where day = current_date) <> before_day then
    raise exception 'project budget wrong';
  end if;
end $$;
set role authenticated;
select pg_temp.expect_error($q$select public.assistant_give('00000000-0000-0000-0000-0000000000f2', now())$q$, '42501');

-- 11. Daily limits on picture requests: one per owner and one for the project (G-757).
reset role;
insert into auth.users values ('00000000-0000-0000-0000-0000000000f3', 'f3@example.com');
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f3');
select public.save_record(null, 'image', 'b1', '{"id":"b1"}', 1, null);
insert into t_ids select 'budget-item', (public.save_record(null, 'design', 'budget', '{"image":{"id":"b1"}}', 3, null)).id;
insert into t_ids select 'bare-item', (public.save_record(null, 'design', 'bare', '{}', 3, null)).id;
select public.create_share((select id from t_ids where k = 'budget-item'), 'budget-link-00000000001');
select public.create_share((select id from t_ids where k = 'bare-item'), 'bare-link-000000000001');
reset role;
update public.share_picture_budget
  set daily_cap = coalesce((select count from public.share_picture_days where day = current_date), 0) + 1,
      owner_daily_cap = 5;
set role anon;
select pg_temp.as_user(null);
-- A link without pictures costs nothing from the daily budgets.
select count(*) from public.open_share_pictures('bare-link-000000000001');
select count(*) from public.open_share_pictures('budget-link-00000000001');
select pg_temp.expect_error($q$select * from public.open_share_pictures('budget-link-00000000001')$q$, '53400');
select pg_temp.expect_error('select * from public.share_picture_days', '42501');
select pg_temp.expect_error('select * from public.share_picture_owner_days', '42501');
select pg_temp.expect_error('select * from public.share_picture_budget', '42501');
-- One owner stops at their own limit while the project still has room.
reset role;
update public.share_picture_budget set daily_cap = 200, owner_daily_cap = 1;
set role anon;
select pg_temp.expect_error($q$select * from public.open_share_pictures('budget-link-00000000001')$q$, '53400');
reset role;
update public.share_picture_budget set daily_cap = 200, owner_daily_cap = null;

select 'ALL SERVER CHECKS PASSED' as result;
