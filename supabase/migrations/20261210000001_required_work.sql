-- Teachers may now ASSIGN a unit or a department (required, with a date) as well as recommend it
-- (a suggestion). `required` marks assigned work; the learner sees "Required" and gets a reminder
-- the day before it is due (daily tick). Recommending without p_required works as before.
alter table public.unit_recommendations add column required boolean not null default false;
alter table public.course_recommendations add column required boolean not null default false;
create index unit_recommendations_required_idx on public.unit_recommendations (due_on) where required;
create index course_recommendations_required_idx on public.course_recommendations (due_on) where required;

-- The reminder for assigned units and departments ("work_due", sent by the daily tick).
alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('assignment', 'due_soon', 'badge', 'report', 'kudos', 'level_up', 'redemption',
    'message', 'recommendation', 'work_due'));

drop function public.recommend_unit(uuid, text, jsonb, text, date);
drop function public.recommend_course(uuid, text, text, text, jsonb, text, date);

create or replace function public.recommend_unit(p_class uuid, p_unit text, p_targets jsonb, p_note text,
  p_due date default null, p_required boolean default false)
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_school uuid;
  v_title text;
  v_strand text;
  v_to uuid[];
begin
  select c.school_id into v_school from public.classes c where c.id = p_class;
  if v_school is null or not public.auth_can('lessons:assign', v_school, p_class) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select u.title, u.strand into v_title, v_strand from public.course_units u
    where u.id = p_unit and u.status = 'active';
  if v_title is null then
    raise exception 'unit not available' using errcode = '23503';
  end if;
  if coalesce(p_required, false) and p_due is null then
    raise exception 'required work needs a date' using errcode = '23514';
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

  delete from public.unit_recommendations r where r.unit_id = p_unit and r.student_id = any(v_to);
  insert into public.unit_recommendations (unit_id, student_id, school_id, class_id, recommended_by, note, due_on, required)
  select p_unit, s, v_school, p_class, auth.uid(), nullif(trim(coalesce(p_note, '')), ''), p_due, coalesce(p_required, false)
  from unnest(v_to) s;
  insert into public.notifications (user_id, school_id, kind, params, href)
  select s, v_school, 'recommendation',
    jsonb_build_object('unit', v_title, 'due', p_due, 'required', case when p_required then 'yes' else 'no' end,
      'from', (select full_name from public.profiles where id = auth.uid())),
    '/student/units/' || v_strand || '/' || p_unit
  from unnest(v_to) s;
  return cardinality(v_to);
end $$;
revoke all on function public.recommend_unit(uuid, text, jsonb, text, date, boolean) from public, anon;
grant execute on function public.recommend_unit(uuid, text, jsonb, text, date, boolean) to authenticated;

create or replace function public.recommend_course(
  p_class uuid, p_strand text, p_level text, p_label text, p_targets jsonb, p_note text,
  p_due date default null, p_required boolean default false)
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
  if coalesce(p_required, false) and p_due is null then
    raise exception 'required work needs a date' using errcode = '23514';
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
  insert into public.course_recommendations (strand, level, student_id, school_id, class_id, recommended_by, note, due_on, required)
  select p_strand, v_level, s, v_school, p_class, auth.uid(), nullif(trim(coalesce(p_note, '')), ''), p_due, coalesce(p_required, false)
  from unnest(v_to) s;
  insert into public.notifications (user_id, school_id, kind, params, href)
  select s, v_school, 'recommendation',
    jsonb_build_object('unit', v_label, 'due', p_due, 'required', case when p_required then 'yes' else 'no' end,
      'from', (select full_name from public.profiles where id = auth.uid())),
    '/student/units/' || p_strand
  from unnest(v_to) s;
  return cardinality(v_to);
end $$;
revoke all on function public.recommend_course(uuid, text, text, text, jsonb, text, date, boolean) from public, anon;
grant execute on function public.recommend_course(uuid, text, text, text, jsonb, text, date, boolean) to authenticated;
