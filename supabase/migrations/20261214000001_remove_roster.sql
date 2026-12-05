-- Removing a whole class, or one student from a class (Owner, principal, academic vice
-- principal, class teacher). The student's account and learning record are kept.
insert into public.permissions (key, module, description_en, description_ar) values
  ('classes:remove', 'org', 'Remove a class, or a student from a class',
   'حذف فصل أو إزالة طالب من فصل')
on conflict (key) do nothing;

with g(role_key, perm) as (values
  ('principal', 'classes:remove'), ('academic_vp', 'classes:remove'), ('teacher', 'classes:remove')
)
insert into public.role_permissions (role_id, permission_key)
select r.id, g.perm from g join public.roles r on r.key = g.role_key
on conflict (role_id, permission_key) do nothing;

insert into public.role_permissions (role_id, permission_key)
select r.id, 'classes:remove' from public.roles r
where r.is_system and r.default_scope_type = 'platform'
on conflict (role_id, permission_key) do nothing;

-- One student leaves a class: no longer on its list, in its groups or in its teams.
create or replace function public.remove_from_class(p_class uuid, p_student uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_school uuid;
  v_code text;
begin
  select c.school_id, c.code into v_school, v_code from public.classes c where c.id = p_class;
  if v_school is null or not public.auth_can('classes:remove', v_school, p_class) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.enrolments e set status = 'left'
    where e.class_id = p_class and e.student_id = p_student and e.status = 'active';
  if not found then
    raise exception 'not in this class' using errcode = '23514';
  end if;
  delete from public.group_members m using public.groups g
    where g.id = m.group_id and g.class_id = p_class and m.student_id = p_student;
  delete from public.team_members m using public.teams t
    where t.id = m.team_id and t.class_id = p_class and m.student_id = p_student;
  perform public.log_audit('class.remove_student', 'enrolments', p_student, v_school,
    jsonb_build_object('class', p_class, 'code', v_code));
end $$;

-- A whole class goes: its list, groups, teams and class work with it. Returns the students
-- who were in it (their accounts stay; the audit log keeps who they were).
create or replace function public.remove_class(p_class uuid)
returns uuid[]
language plpgsql security definer set search_path = '' as $$
declare
  v_school uuid;
  v_code text;
  v_students uuid[];
begin
  select c.school_id, c.code into v_school, v_code from public.classes c where c.id = p_class;
  if v_school is null or not public.auth_can('classes:remove', v_school, p_class) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select coalesce(array_agg(e.student_id), '{}') into v_students
    from public.enrolments e where e.class_id = p_class and e.status = 'active';
  perform public.log_audit('class.remove', 'classes', p_class, v_school,
    jsonb_build_object('code', v_code, 'students', to_jsonb(v_students)));
  delete from public.user_roles r where r.scope_type = 'class' and r.scope_id = p_class;
  delete from public.classes c where c.id = p_class;
  return v_students;
end $$;

revoke all on function public.remove_from_class(uuid, uuid), public.remove_class(uuid)
  from public, anon;
grant execute on function public.remove_from_class(uuid, uuid), public.remove_class(uuid)
  to authenticated;
