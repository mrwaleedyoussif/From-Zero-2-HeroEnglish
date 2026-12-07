-- One person's own choice for a department, for any account (learner or staff), as the Owner
-- sets it: open (whatever their list says), soon (shown but closed) or hidden. No row = their
-- list as it is. Rows written before this change are "open".
alter table public.student_departments
  add column state text not null default 'open' check (state in ('open', 'soon', 'hidden'));

-- Replace a person's choices. p_items: [{department, state}]; an empty list puts every
-- department back as their list says. Only the Owner (visibility:manage). Returns the count.
create or replace function public.set_user_departments(p_user uuid, p_items jsonb)
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_school uuid;
  v_count integer;
begin
  if not public.auth_can('visibility:manage', null) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select p.school_id into v_school from public.profiles p where p.id = p_user;
  if not found then
    raise exception 'no such person' using errcode = '23503';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 60 then
    raise exception 'bad list' using errcode = '23514';
  end if;

  delete from public.student_departments d where d.student_id = p_user;
  insert into public.student_departments (student_id, department, state, set_by)
  select distinct on (i->>'department') p_user, i->>'department', i->>'state', auth.uid()
  from jsonb_array_elements(p_items) i;
  get diagnostics v_count = row_count;
  -- Rule 11: a change to what someone is shown is recorded.
  perform public.log_audit('user_departments.set', 'profiles', p_user, v_school,
    jsonb_build_object('items', p_items));
  return v_count;
end $$;
revoke all on function public.set_user_departments(uuid, jsonb) from public, anon;
grant execute on function public.set_user_departments(uuid, jsonb) to authenticated;
