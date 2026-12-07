-- A department opened for one student, whatever their list says: one that is "Soon" or hidden
-- for their kind of learner, or that their list does not have at all. No rows = the student
-- sees their list as it is (the normal case). Only the Owner opens one (visibility:manage).
create table public.student_departments (
  student_id uuid not null references public.profiles (id) on delete cascade,
  department text not null check (department ~ '^[A-Za-z]{2,40}$'),
  set_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (student_id, department)
);
alter table public.student_departments enable row level security;
create policy student_departments_select on public.student_departments for select to authenticated
  using (student_id = auth.uid() or public.auth_can_user('students:view', student_id));

-- Replace the departments opened for a student; an empty list takes them all back. Returns
-- how many are now open for them.
create or replace function public.set_student_departments(p_student uuid, p_departments text[])
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_school uuid;
  v_count integer;
begin
  select p.school_id into v_school from public.profiles p where p.id = p_student and p.kind = 'student';
  if v_school is null or not public.auth_can('visibility:manage', null) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if coalesce(array_length(p_departments, 1), 0) > 60 then
    raise exception 'bad list' using errcode = '23514';
  end if;

  delete from public.student_departments d where d.student_id = p_student;
  insert into public.student_departments (student_id, department, set_by)
  select distinct p_student, d, auth.uid() from unnest(p_departments) d;
  get diagnostics v_count = row_count;
  -- Rule 11: a change to what someone is shown is recorded.
  perform public.log_audit('student_departments.set', 'profiles', p_student, v_school,
    jsonb_build_object('departments', to_jsonb(p_departments)));
  return v_count;
end $$;
revoke all on function public.set_student_departments(uuid, text[]) from public, anon;
grant execute on function public.set_student_departments(uuid, text[]) to authenticated;
