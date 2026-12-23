-- One list of learners. Everyone may start without a class; only the Owner builds schools,
-- grades and classes, and puts learners in them, moves them or takes them out.

-- 1. School staff keep teaching, monitoring and giving work, but no longer change classes.
delete from public.role_permissions rp using public.roles r
where r.id = rp.role_id and r.key <> 'owner'
  and rp.permission_key in ('classes:manage', 'classes:remove');

-- 2. One department list for every learner. A choice made for the Andalus list is kept where
-- there was none for the general one; the general one wins otherwise.
insert into public.department_states (audience, department, state)
select 'general', d.department, d.state from public.department_states d
where d.audience = 'andalus-international'
on conflict (audience, department) do nothing;

-- 3. A person's school stays frozen, except inside place_learners() for that one learner.
create or replace function public.profiles_freeze_identity() returns trigger
language plpgsql set search_path = '' as $$
begin
  if coalesce(auth.role(), '') = 'authenticated' and (
       new.id is distinct from old.id
    or new.kind is distinct from old.kind
    or (new.school_id is distinct from old.school_id
        and coalesce(current_setting('app.placing_learner', true), '') <> old.id::text)
    or new.email is distinct from old.email
    or new.username is distinct from old.username
  ) then
    raise exception 'profile identity (kind, school, email, username) cannot be changed'
      using errcode = '42501';
  end if;
  return new;
end $$;

-- 4. Put learners in a class (of any school), or take them out (p_class null). All or nothing.
-- A learner has one class at a time. Their results move with them.
create or replace function public.place_learners(p_students uuid[], p_class uuid default null)
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_none uuid;
  v_school uuid;
  v_year uuid;
  v_to uuid;
  v_from uuid;
  v_left uuid[];
  v_card boolean;
  v_id uuid;
  v_table text;
  v_n integer := 0;
begin
  if not public.auth_can('classes:manage', null) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if coalesce(cardinality(p_students), 0) not between 1 and 200 then
    raise exception 'choose 1 to 200 learners' using errcode = '23514';
  end if;
  select s.id into v_none from public.schools s where s.code = 'GENERAL';
  if p_class is not null then
    select c.school_id, c.year_id into v_school, v_year from public.classes c
      where c.id = p_class and c.status = 'active' and c.school_id is distinct from v_none;
    if v_school is null then
      raise exception 'no such class' using errcode = '23514';
    end if;
  end if;

  for v_id in select distinct unnest(p_students) loop
    select p.school_id into v_from from public.profiles p
      where p.id = v_id and p.kind = 'student' and p.status = 'active' for update;
    if not found then
      raise exception 'not an active learner' using errcode = '23514';
    end if;
    -- Older cards carry the school's code and stay right only inside that school.
    select u.email like '%.students.local' and u.email not like '%@id.students.local'
      into v_card from auth.users u where u.id = v_id;
    v_to := coalesce(v_school, case when v_card then v_from else v_none end, v_from);
    if v_card and v_to is distinct from v_from then
      raise exception 'this learner signs in with a school code' using errcode = 'P0001',
        detail = 'old_card';
    end if;

    with ended as (
      update public.enrolments e set status = 'left'
      where e.student_id = v_id and e.status = 'active' and e.class_id is distinct from p_class
      returning e.class_id)
    select coalesce(array_agg(class_id), '{}') into v_left from ended;
    delete from public.group_members m using public.groups g
      where g.id = m.group_id and g.class_id = any(v_left) and m.student_id = v_id;
    delete from public.team_members m using public.teams t
      where t.id = m.team_id and t.class_id = any(v_left) and m.student_id = v_id;

    if v_to is distinct from v_from then
      perform set_config('app.placing_learner', v_id::text, true);
      update public.profiles set school_id = v_to where id = v_id;
      perform set_config('app.placing_learner', '', true);
      foreach v_table in array array[
        'ability_estimates', 'assignment_progress', 'certificates', 'coin_ledger',
        'course_unit_progress', 'handwriting_progress', 'learner_notes', 'learner_profiles',
        'lesson_progress', 'map_adaptive_attempts', 'mock_attempts', 'placement_retakes',
        'productive_submissions', 'recommendations', 'redemptions', 'responses', 'streaks',
        'student_content', 'test_sessions', 'user_badges', 'xp_events'] loop
        execute format('update public.%I set school_id = $1 where student_id = $2', v_table)
          using v_to, v_id;
      end loop;
      update public.notifications set school_id = v_to where user_id = v_id;
      -- "Own account" rights follow the profile's school (trigger fill_scope_school).
      update public.user_roles set school_id = v_to where user_id = v_id and scope_type = 'self';
      update public.user_permission_overrides set school_id = v_to
        where user_id = v_id and scope_type = 'self';
    end if;

    if p_class is not null then
      insert into public.enrolments (student_id, class_id, year_id, school_id)
      values (v_id, p_class, v_year, v_school)
      on conflict (student_id, class_id) do update set status = 'active';
    end if;
    perform public.log_audit('learner.place', 'profiles', v_id, v_to,
      jsonb_build_object('class', p_class, 'left', to_jsonb(v_left), 'from_school', v_from));
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;
revoke all on function public.place_learners(uuid[], uuid) from public, anon;
grant execute on function public.place_learners(uuid[], uuid) to authenticated;
