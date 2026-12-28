-- G-757: one daily budget of shared-picture requests for the whole project, on top of the per-link and per-owner
-- limits of 20261226000000. Shipped migrations are not edited; this one adds two tables and replaces the function.
-- No saved row is changed. Tested by `bash tools/supabase/test-sql.sh`.

-- 200 requests a day over all links (at most 12 MB each, so about 2.4 GB a day at worst). The owner changes it with
-- `update public.share_picture_budget set daily_cap = ...`. The day's total names no link, so deleting a link or an
-- account does not give its requests back.
create table if not exists public.share_picture_budget (
  id boolean primary key default true check (id),
  daily_cap int not null default 200 check (daily_cap >= 0)
);
insert into public.share_picture_budget default values on conflict do nothing;
create table if not exists public.share_picture_days (
  day date primary key,
  count int not null default 0 check (count >= 0)
);
alter table public.share_picture_budget enable row level security;
alter table public.share_picture_days enable row level security;
revoke all on public.share_picture_budget, public.share_picture_days from public, anon, authenticated;

create or replace function public.open_share_pictures(p_id text)
returns table (body jsonb)
language plpgsql security definer set search_path = public as $$
declare
  v_owner uuid;
  v_item jsonb;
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
  -- The project's budget, counted last: the row lock makes requests take it one at a time.
  insert into public.share_picture_days (day) values (current_date) on conflict do nothing;
  update public.share_picture_days d set count = d.count + 1
    where d.day = current_date and d.count < (select b.daily_cap from public.share_picture_budget b);
  if not found then
    raise exception 'too many opens' using errcode = '53400';
  end if;
  insert into public.share_picture_opens (share_id) values (p_id);
  delete from public.share_picture_opens o where o.at < now() - interval '1 day';
  return query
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
    select r.body from fit f join public.records r on r.id = f.record_id
      where f.total <= 12 * 1024 * 1024;
end $$;
revoke all on function public.open_share_pictures(text) from public;
grant execute on function public.open_share_pictures(text) to anon, authenticated;
