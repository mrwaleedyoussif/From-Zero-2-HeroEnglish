-- Delete every account that belongs to a school (students and staff), in ONE statement.
-- Kept: the Owner, anyone with a platform-wide role, and general learners (GENERAL school).
-- Schools, grades, classes and school years stay. This cannot be undone.
with doomed as (
  select p.id, p.school_id
  from public.profiles p
  join public.schools s on s.id = p.school_id
  where s.code <> 'GENERAL'
    and not exists (
      select 1 from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.user_id = p.id and (r.key = 'owner' or ur.scope_type = 'platform')
    )
),
logged as (
  insert into public.audit_log (action, target_table, school_id, after)
  select 'users.cleared', 'profiles', school_id, jsonb_build_object('accounts', count(*))
  from doomed group by school_id
  returning 1
),
gone as (
  delete from auth.users where id in (select id from doomed) returning id
)
select (select count(*) from gone) as accounts_deleted,
       (select count(*) from logged) as schools_logged;
