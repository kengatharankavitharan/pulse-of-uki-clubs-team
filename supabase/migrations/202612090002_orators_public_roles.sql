begin;

create or replace function public.orator_public_roles(session_id uuid)
returns table (student_name text, planned_role text)
language sql
stable
security definer
set search_path = ''
as $$
  select trim(r.value->>'name'), trim(r.value->>'role')
  from public.orator_session_details d
  join public.sessions s on s.id=d.session
  join public.activities a on a.id=s.activity
  cross join lateral jsonb_array_elements(d.roles) with ordinality as r(value,position)
  where s.id=session_id
    and a.club='orators'
    and s.published
    and s.status <> 'cancelled'
    and coalesce(s.day+s.finish, (s.day+1)::timestamp) > current_timestamp at time zone 'Asia/Colombo'
    and nullif(trim(r.value->>'name'),'') is not null
    and nullif(trim(r.value->>'role'),'') is not null
  order by r.position
$$;

revoke all on function public.orator_public_roles(uuid) from public;
grant execute on function public.orator_public_roles(uuid) to anon, authenticated;
commit;
