-- General English groups: young learners (Y), teens (T), adults (A). A learner's group follows
-- the age they gave in their placement test; the Owner can set it by hand here instead.
create table public.learner_groups (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  grp text not null check (grp in ('Y', 'T', 'A')),
  set_by uuid references public.profiles (id) on delete set null,
  set_at timestamptz not null default now()
);

alter table public.learner_groups enable row level security;

-- A learner reads their own row; the Owner (visibility:manage) reads all. Writes go through
-- set_learner_group only.
create policy learner_groups_select on public.learner_groups
  for select to authenticated
  using (user_id = auth.uid() or public.auth_can('visibility:manage', null));

-- Set a learner's group by hand (p_group Y, T or A), or '' (or null) to follow their age again.
-- Audited.
create or replace function public.set_learner_group(p_user uuid, p_group text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_school uuid;
begin
  if not public.auth_can('visibility:manage', null) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  p_group := nullif(p_group, '');
  if p_group is not null and p_group not in ('Y', 'T', 'A') then
    raise exception 'bad group' using errcode = '23514';
  end if;
  select p.school_id into v_school from public.profiles p where p.id = p_user;
  if not found then
    raise exception 'no such person' using errcode = '23503';
  end if;
  if p_group is null then
    delete from public.learner_groups g where g.user_id = p_user;
  else
    insert into public.learner_groups (user_id, grp, set_by)
    values (p_user, p_group, auth.uid())
    on conflict (user_id) do update
      set grp = excluded.grp, set_by = excluded.set_by, set_at = now();
  end if;
  -- Rule 11: a change to what someone may open is recorded.
  perform public.log_audit('learner_group.set', 'profiles', p_user, v_school,
    jsonb_build_object('group', p_group));
end $$;
revoke all on function public.set_learner_group(uuid, text) from public, anon;
grant execute on function public.set_learner_group(uuid, text) to authenticated;
