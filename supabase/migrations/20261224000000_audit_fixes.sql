-- Fixes from the 2026-12-24 audit (A24-020, 037, 057, 058, 074). Shipped migrations are not edited. No saved row is
-- changed. Apply it before deploying the app and the `assistant` function that go with it. Tested by
-- `bash tools/supabase/test-sql.sh`.

-- A24-020: the project-wide budget answers -2, the account's own cap still answers -1.
create or replace function public.assistant_take(uid uuid, cap int)
returns int
language plpgsql security definer set search_path = public as $$
declare
  used int;
  total int;
begin
  insert into public.assistant_days (day) values (current_date) on conflict do nothing;
  -- The row lock makes requests take the budget one at a time.
  select d.count into total from public.assistant_days d where d.day = current_date for update;
  if total >= (select b.daily_cap from public.assistant_budget b) then
    return -2;
  end if;
  insert into public.assistant_usage as u (user_id, day, count)
  values (uid, current_date, 1)
  on conflict (user_id, day) do update set count = u.count + 1 where u.count < cap
  returning u.count into used;
  if used is null then
    return -1;
  end if;
  update public.assistant_days d set count = d.count + 1 where d.day = current_date;
  return cap - used;
end;
$$;
revoke all on function public.assistant_take(uuid, int) from public, anon, authenticated;
grant execute on function public.assistant_take(uuid, int) to service_role;

-- A24-037: "Export my data" includes the caller's own assistant request counts. The table stays closed to clients.
create or replace function public.my_assistant_usage() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('day', day, 'count', count) order by day), '[]'::jsonb)
    from public.assistant_usage where user_id = auth.uid();
$$;
revoke all on function public.my_assistant_usage() from public, anon;
grant execute on function public.my_assistant_usage() to authenticated;

-- A24-057: links of one account are made one at a time, and at most 500 may be active.
create or replace function public.create_share(p_record uuid, p_id text) returns public.shares
language plpgsql security definer set search_path = public as $$
declare s public.shares;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '28000'; end if;
  perform pg_advisory_xact_lock(hashtextextended('shares:' || auth.uid()::text, 0));
  if (select count(*) from public.shares where owner = auth.uid() and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'too many links' using errcode = '53400';
  end if;
  if (select count(*) from public.shares where owner = auth.uid() and stopped_at is null) >= 500 then
    raise exception 'too many active links' using errcode = '54000';
  end if;
  if not exists (select 1 from public.records where id = p_record and owner = auth.uid() and deleted_at is null) then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  insert into public.shares (id, record_id, owner) values (p_id, p_record, auth.uid()) returning * into s;
  return s;
end $$;
revoke all on function public.create_share(uuid, text) from public, anon;
grant execute on function public.create_share(uuid, text) to authenticated;

-- A24-058: the foreign key is indexed, and the policies ask who the caller is once per statement, not per row.
create index if not exists shares_record on public.shares (record_id);
alter policy "owner reads" on public.records using (owner = (select auth.uid()));
alter policy "owner inserts" on public.records with check (owner = (select auth.uid()));
alter policy "owner updates" on public.records
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
alter policy "owner deletes" on public.records using (owner = (select auth.uid()));
alter policy "owner reads shares" on public.shares using (owner = (select auth.uid()));

-- A24-074: Trash older than 7 days is removed by the server too, for accounts that never sync again.
create or replace function public.purge_all_trash() returns int
language sql security definer set search_path = public as $$
  with gone as (
    delete from public.records
      where deleted_at is not null and deleted_at < now() - interval '7 days'
      returning 1
  ) select count(*)::int from gone;
$$;
revoke all on function public.purge_all_trash() from public, anon, authenticated;

-- Supabase has pg_cron; a plain PostgreSQL may not, and then there is no schedule.
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('purge-trash', '17 3 * * *', 'select public.purge_all_trash()');
  else
    raise warning 'pg_cron is not available: the daily Trash purge is not scheduled';
  end if;
end $$;
