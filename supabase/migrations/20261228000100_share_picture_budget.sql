-- G-757: one daily budget of shared-picture requests for the whole project, on top of the per-link and per-owner
-- limits of 20261226000000. Shipped migrations are not edited; this one adds three tables and replaces the function.
-- No saved row is changed. Tested by `bash tools/supabase/test-sql.sh`.

-- 200 requests a day over all links (at most 12 MB each, so about 2.4 GB a day at worst). The owner changes it with
-- `update public.share_picture_budget set daily_cap = ...`. The day's total names no link, so deleting a link or an
-- account does not give its requests back.
--
-- One owner has at most `owner_daily_cap` of them a day, over all their links; null (the default) means half of
-- `daily_cap`. Only a request that returns at least one picture counts.
create table if not exists public.share_picture_budget (
  id boolean primary key default true check (id),
  daily_cap int not null default 200 check (daily_cap >= 0),
  owner_daily_cap int check (owner_daily_cap >= 0)
);
insert into public.share_picture_budget default values on conflict do nothing;
create table if not exists public.share_picture_days (
  day date primary key,
  count int not null default 0 check (count >= 0)
);
-- The owner's total for the day names no link either; it goes with the account.
create table if not exists public.share_picture_owner_days (
  owner uuid not null references auth.users (id) on delete cascade,
  day date not null,
  count int not null default 0 check (count >= 0),
  primary key (owner, day)
);
alter table public.share_picture_budget enable row level security;
alter table public.share_picture_days enable row level security;
alter table public.share_picture_owner_days enable row level security;
revoke all on public.share_picture_budget, public.share_picture_days, public.share_picture_owner_days
  from public, anon, authenticated;

create or replace function public.open_share_pictures(p_id text)
returns table (body jsonb)
language plpgsql security definer set search_path = public as $$
declare
  v_owner uuid;
  v_item jsonb;
  v_pictures jsonb[];
begin
  select s.owner, r.body into v_owner, v_item
    from public.shares s join public.records r on r.id = s.record_id
    where s.id = p_id and s.stopped_at is null and r.deleted_at is null;
  if v_owner is null then
    return;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('pictures:' || v_owner::text, 0));
  if (select count(*) from public.share_picture_opens o
        where o.share_id = p_id and o.at > now() - interval '1 hour') >= 60
     or (select count(*) from public.share_picture_opens o join public.shares s on s.id = o.share_id
           where s.owner = v_owner and o.at > now() - interval '1 hour') >= 300 then
    raise exception 'too many opens' using errcode = '53400';
  end if;
  insert into public.share_picture_opens (share_id) values (p_id);
  delete from public.share_picture_opens o where o.at < now() - interval '1 day';
  with want as (
    select distinct x.id #>> '{}' as id
      from jsonb_path_query(v_item, '$.**.image.id') as x(id)
      where jsonb_typeof(x.id) = 'string'
  ), pics as (
    -- One picture can have two records (kept from two devices): the newest is sent.
    select distinct on (r.body ->> 'id') r.id as record_id, r.body ->> 'id' as id, r.size
      from public.records r
      where r.owner = v_owner and r.kind = 'image' and r.deleted_at is null
        and r.body ->> 'id' in (select w.id from want w)
      order by r.body ->> 'id', r.updated_at desc
  ), fit as (
    select p.record_id, sum(p.size) over (order by p.size, p.id rows unbounded preceding) as total from pics p
  )
  select array_agg(r.body) into v_pictures from fit f join public.records r on r.id = f.record_id
    where f.total <= 12 * 1024 * 1024;
  -- Nothing to send costs nothing from the daily budgets.
  if v_pictures is null then
    return;
  end if;
  -- The owner's daily share (the advisory lock above makes their requests take it one at a time), then the
  -- project's budget, counted last: its row lock does the same for all requests. A refusal rolls everything back.
  delete from public.share_picture_owner_days d where d.owner = v_owner and d.day < current_date;
  insert into public.share_picture_owner_days (owner, day) values (v_owner, current_date) on conflict do nothing;
  update public.share_picture_owner_days d set count = d.count + 1
    where d.owner = v_owner and d.day = current_date
      and d.count < (select coalesce(b.owner_daily_cap, b.daily_cap / 2) from public.share_picture_budget b);
  if not found then
    raise exception 'too many opens' using errcode = '53400';
  end if;
  insert into public.share_picture_days (day) values (current_date) on conflict do nothing;
  update public.share_picture_days d set count = d.count + 1
    where d.day = current_date and d.count < (select b.daily_cap from public.share_picture_budget b);
  if not found then
    raise exception 'too many opens' using errcode = '53400';
  end if;
  return query select unnest(v_pictures);
end $$;
revoke all on function public.open_share_pictures(text) from public;
grant execute on function public.open_share_pictures(text) to anon, authenticated;
