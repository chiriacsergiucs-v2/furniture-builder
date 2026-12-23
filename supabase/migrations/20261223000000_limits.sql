-- Server limits from the 2026-12-23 security audit (S1, S4, S7). Shipped migrations are not edited; this one replaces
-- functions they made. No saved row is changed or deleted. Tested by `bash tools/supabase/test-sql.sh`.

-- S7: Supabase's default privileges grant execute to anon directly, so revoking from public alone left it in place.
revoke all on function public.create_share(uuid, text) from public, anon;
revoke all on function public.stop_share(text) from public, anon;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.create_share(uuid, text) to authenticated;
grant execute on function public.stop_share(text) to authenticated;
grant execute on function public.delete_my_account() to authenticated;

-- S4: one account holds at most 5000 rows (Trash included); the 25 MB quota also counts each row's name and a fixed
-- 512 bytes; saves of one account are counted one at a time. A save that does not grow a row is always accepted, so
-- an account already over a limit can still edit what it has.
create or replace function public.records_caps() returns trigger
language plpgsql set search_path = public as $$
declare
  total bigint;
  held bigint;
  added bigint := octet_length(new.body::text) + octet_length(new.name) + 512;
begin
  if octet_length(new.body::text) > 2 * 1024 * 1024 then
    raise exception 'item too large' using errcode = '54000';
  end if;
  if tg_op = 'UPDATE' then
    if added <= old.size + octet_length(old.name) + 512 then
      return new;
    end if;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('records:' || new.owner::text, 0));
  select count(*), coalesce(sum(size + octet_length(name) + 512), 0) into held, total
    from public.records where owner = new.owner and id <> new.id;
  if (tg_op = 'INSERT' and held >= 5000) or total + added > 25 * 1024 * 1024 then
    raise exception 'account full' using errcode = '53100';
  end if;
  return new;
end $$;

-- S4: besides the 120 opens per link per hour, all of one owner's links together open at most 600 times an hour.
create or replace function public.open_share(p_id text)
returns table (name text, kind text, body jsonb, body_schema int, updated_at timestamptz)
language plpgsql security definer set search_path = public as $$
declare
  v_owner uuid;
begin
  select s.owner into v_owner from public.shares s where s.id = p_id;
  if v_owner is not null then
    perform pg_advisory_xact_lock(hashtextextended('opens:' || v_owner::text, 0));
  end if;
  if (select count(*) from public.share_opens o where o.share_id = p_id and o.at > now() - interval '1 hour') >= 120
     or (select count(*) from public.share_opens o join public.shares s on s.id = o.share_id
           where s.owner = v_owner and o.at > now() - interval '1 hour') >= 600 then
    raise exception 'too many opens' using errcode = '53400';
  end if;
  return query
    select r.name, r.kind, r.body, r.body_schema, r.updated_at
    from public.shares s join public.records r on r.id = s.record_id
    where s.id = p_id and s.stopped_at is null and r.deleted_at is null;
  if found then
    insert into public.share_opens (share_id) values (p_id);
    delete from public.share_opens where at < now() - interval '1 day';
  end if;
end $$;

-- S1: one daily budget of assistant requests for the whole project, on top of the per-account cap. The owner changes
-- it with `update public.assistant_budget set daily_cap = ...`. The day's total is not tied to an account, so deleting
-- an account does not give its requests back.
create table if not exists public.assistant_budget (
  id boolean primary key default true check (id),
  daily_cap int not null default 500 check (daily_cap >= 0)
);
insert into public.assistant_budget default values on conflict do nothing;
create table if not exists public.assistant_days (
  day date primary key,
  count int not null default 0 check (count >= 0)
);
alter table public.assistant_budget enable row level security;
alter table public.assistant_days enable row level security;
revoke all on public.assistant_budget, public.assistant_days from anon, authenticated;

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
    return -1;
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
