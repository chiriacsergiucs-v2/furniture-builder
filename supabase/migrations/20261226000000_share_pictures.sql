-- Share links send the board pictures of the item (ADR-325, audit 2026-12-24 P1-34). Shipped migrations are not edited;
-- this one only adds a table and a function, so an older app keeps working after it and a newer app before it. No saved
-- row is changed.

-- Picture requests, counted apart from opens: they are far larger.
create table if not exists public.share_picture_opens (
  share_id text not null references public.shares (id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists share_picture_opens_at on public.share_picture_opens (share_id, at);
alter table public.share_picture_opens enable row level security;
revoke all on public.share_picture_opens from public, anon, authenticated;

-- The stored pictures the shared item's materials name (`image.id`), out of its owner's own account and never from the
-- Trash. Like open_share it answers anyone with a working link and names no owner or record. At most 12 MB together
-- (`SHARE_PICTURES_MAX` in src/core/account.ts), the smallest first; 60 requests per link and 300 per owner an hour.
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
