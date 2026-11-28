-- A teacher recommends a whole department (a course: all the units of one strand) or one level
-- of it to a student, a group or a whole class. The student gets a notice and sees it on their
-- home page; a recommended level is open to them whatever level they were placed at.
create table public.course_recommendations (
  id uuid primary key default gen_random_uuid(),
  strand text not null check (strand ~ '^[A-Z]{1,8}$'),
  level text check (level is null or level ~ '^[A-C][12]\+?$'),
  student_id uuid not null references public.profiles (id) on delete cascade,
  school_id uuid not null references public.schools (id) on delete cascade,
  class_id uuid references public.classes (id) on delete set null,
  recommended_by uuid references public.profiles (id) on delete set null,
  note text check (note is null or char_length(note) <= 300),
  created_at timestamptz not null default now()
);
create unique index course_recommendations_one_idx
  on public.course_recommendations (student_id, strand, coalesce(level, ''));
alter table public.course_recommendations enable row level security;
create policy course_recommendations_select on public.course_recommendations for select to authenticated
  using (student_id = auth.uid() or recommended_by = auth.uid()
    or public.auth_can_user('students:view', student_id));

-- p_level null = the whole department. p_label is what the notice names ("Reading and Writing ·
-- A2"). Targets as in recommend_unit: [{type: 'class'|'group'|'student', id}], all inside
-- p_class. Returns how many students were reached. Needs lessons:assign on the class.
create or replace function public.recommend_course(
  p_class uuid, p_strand text, p_level text, p_label text, p_targets jsonb, p_note text)
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_school uuid;
  v_level text := nullif(trim(coalesce(p_level, '')), '');
  v_label text := left(trim(coalesce(p_label, '')), 120);
  v_to uuid[];
begin
  select c.school_id into v_school from public.classes c where c.id = p_class;
  if v_school is null or not public.auth_can('lessons:assign', v_school, p_class) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_label = '' or not exists (select 1 from public.course_units u
      where u.strand = p_strand and u.status = 'active' and (v_level is null or u.level = v_level)) then
    raise exception 'course not available' using errcode = '23503';
  end if;
  if jsonb_typeof(p_targets) <> 'array' or jsonb_array_length(p_targets) not between 1 and 200 then
    raise exception 'no targets' using errcode = '23514';
  end if;

  select array_agg(distinct e.student_id) into v_to from public.enrolments e
  where e.class_id = p_class and e.status = 'active' and exists (
    select 1 from jsonb_array_elements(p_targets) t where
      (t->>'type' = 'class' and (t->>'id')::uuid = p_class)
      or (t->>'type' = 'student' and (t->>'id')::uuid = e.student_id)
      or (t->>'type' = 'group' and exists (select 1 from public.group_members m
        join public.groups g on g.id = m.group_id
        where g.id = (t->>'id')::uuid and g.class_id = p_class and m.student_id = e.student_id)));
  if coalesce(cardinality(v_to), 0) = 0 then
    raise exception 'nobody to recommend to' using errcode = '23514';
  end if;

  delete from public.course_recommendations r where r.strand = p_strand
    and coalesce(r.level, '') = coalesce(v_level, '') and r.student_id = any(v_to);
  insert into public.course_recommendations (strand, level, student_id, school_id, class_id, recommended_by, note)
  select p_strand, v_level, s, v_school, p_class, auth.uid(), nullif(trim(coalesce(p_note, '')), '') from unnest(v_to) s;
  insert into public.notifications (user_id, school_id, kind, params, href)
  select s, v_school, 'recommendation',
    jsonb_build_object('unit', v_label,
      'from', (select full_name from public.profiles where id = auth.uid())),
    '/student/units/' || p_strand
  from unnest(v_to) s;
  return cardinality(v_to);
end $$;
revoke all on function public.recommend_course(uuid, text, text, text, jsonb, text) from public, anon;
grant execute on function public.recommend_course(uuid, text, text, text, jsonb, text) to authenticated;
