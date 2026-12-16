-- The Owner opens the lessons for each learner. After the placement test a learner sees their
-- result, current level and start level, and waits until the Owner approves them
-- (feature.placementApproval; the Owner can switch it off). One row = approved.

create table public.learning_approvals (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  approved_by uuid references public.profiles (id) on delete set null,
  approved_at timestamptz not null default now()
);

alter table public.learning_approvals enable row level security;

-- A learner reads their own row; the Owner (visibility:manage) reads all. Writes go through
-- set_learning_approval only.
create policy learning_approvals_select on public.learning_approvals
  for select to authenticated
  using (user_id = auth.uid() or public.auth_can('visibility:manage', null));

-- Open (p_open = true) or close again the lessons for one person. Only the Owner. Audited.
create or replace function public.set_learning_approval(p_user uuid, p_open boolean)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_school uuid;
begin
  if not public.auth_can('visibility:manage', null) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select p.school_id into v_school from public.profiles p where p.id = p_user;
  if not found then
    raise exception 'no such person' using errcode = '23503';
  end if;
  if p_open then
    insert into public.learning_approvals (user_id, approved_by)
    values (p_user, auth.uid())
    on conflict (user_id) do update
      set approved_by = excluded.approved_by, approved_at = now();
  else
    delete from public.learning_approvals a where a.user_id = p_user;
  end if;
  -- Rule 11: a change to what someone may open is recorded.
  perform public.log_audit(
    case when p_open then 'learning.approved' else 'learning.closed' end,
    'profiles', p_user, v_school, null);
end $$;
revoke all on function public.set_learning_approval(uuid, boolean) from public, anon;
grant execute on function public.set_learning_approval(uuid, boolean) to authenticated;

-- Everyone who has an account today keeps their lessons open; only new people wait.
insert into public.learning_approvals (user_id)
select p.id from public.profiles p
on conflict (user_id) do nothing;
