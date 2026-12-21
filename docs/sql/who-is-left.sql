-- Read-only: who is still in the app, by school and type (changes nothing).
select coalesce(s.code, '(no school)') as school,
       p.kind,
       count(*) as people,
       count(*) filter (where exists (
         select 1 from public.user_roles ur join public.roles r on r.id = ur.role_id
         where ur.user_id = p.id and (r.key = 'owner' or ur.scope_type = 'platform')
       )) as with_platform_role
from public.profiles p
left join public.schools s on s.id = p.school_id
group by 1, 2
order by 1, 2;
