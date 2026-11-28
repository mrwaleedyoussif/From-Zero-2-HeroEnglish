-- What one student is shown. A student with no rows here sees everything their school offers
-- (the normal case). With rows, they see only what is listed: a whole department (level and
-- unit empty), one level of it, or single units. The Owner chooses for anyone; teachers for
-- the students of their own classes (the right to set lessons, lessons:assign).
create table public.student_content (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  school_id uuid not null references public.schools (id) on delete cascade,
  department text not null check (department ~ '^[A-Za-z]{2,40}$'),
  level text check (level is null or level ~ '^[A-C][12]\+?$'),
  unit_id text references public.course_units (id) on delete cascade,
  set_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (level is null or unit_id is null)
);
create unique index student_content_one_idx
  on public.student_content (student_id, department, coalesce(level, ''), coalesce(unit_id, ''));
alter table public.student_content enable row level security;
create policy student_content_select on public.student_content for select to authenticated
  using (student_id = auth.uid() or public.auth_can_user('students:view', student_id));

-- Replace a student's list. p_items: [{department, level?, unit?}]; an empty list removes the
-- limit, so the student sees everything again. Returns how many rows were kept.
create or replace function public.set_student_content(p_student uuid, p_items jsonb)
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_school uuid;
  v_count integer;
begin
  select p.school_id into v_school from public.profiles p where p.id = p_student and p.kind = 'student';
  if v_school is null or not public.auth_can_user('lessons:assign', p_student) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 1500 then
    raise exception 'bad list' using errcode = '23514';
  end if;

  delete from public.student_content c where c.student_id = p_student;
  insert into public.student_content (student_id, school_id, department, level, unit_id, set_by)
  select distinct p_student, v_school, i->>'department',
    nullif(i->>'level', ''), nullif(i->>'unit', ''), auth.uid()
  from jsonb_array_elements(p_items) i;
  get diagnostics v_count = row_count;
  -- Rule 11: a change to what someone is shown is recorded.
  perform public.log_audit('student_content.set', 'profiles', p_student, v_school,
    jsonb_build_object('items', v_count));
  return v_count;
end $$;
revoke all on function public.set_student_content(uuid, jsonb) from public, anon;
grant execute on function public.set_student_content(uuid, jsonb) to authenticated;
