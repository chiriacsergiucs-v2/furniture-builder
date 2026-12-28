-- G-732: a failed assistant call gives its request back. Shipped migrations are not edited; this one only adds a
-- function, so an older `assistant` function keeps working after it and a newer one before it. Tested by
-- `bash tools/supabase/test-sql.sh`.

-- Undo one `assistant_take`: the account's count and the project's, never below zero, and only while `taken_at` is
-- still today (a call that ran past midnight gives nothing back). The budget is given back only when the account had a
-- request to give. Rows are locked in the order `assistant_take` locks them.
create or replace function public.assistant_give(uid uuid, taken_at timestamptz)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if taken_at::date is distinct from current_date then
    return;
  end if;
  perform 1 from public.assistant_days d where d.day = current_date for update;
  update public.assistant_usage u set count = u.count - 1
    where u.user_id = uid and u.day = current_date and u.count > 0;
  if found then
    update public.assistant_days d set count = d.count - 1 where d.day = current_date and d.count > 0;
  end if;
end;
$$;
revoke all on function public.assistant_give(uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.assistant_give(uuid, timestamptz) to service_role;
