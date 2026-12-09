begin;
create table public.council_members(person uuid primary key references auth.users on delete cascade);
create table public.club_managers(person uuid references auth.users on delete cascade, club text check(club in ('tech','orators','story','wellness')), primary key(person,club));
create function public.is_council() returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.council_members where person=auth.uid()) $$;
create function public.can_manage(c text) returns boolean language sql stable security definer set search_path='' as $$ select public.is_council() or exists(select 1 from public.club_managers where club=c and person=auth.uid()) $$;
create table public.activities(id uuid primary key default gen_random_uuid(),club text not null check(club in ('tech','orators','story','wellness')),name text not null check(length(trim(name))>0),mode text not null default 'website' check(mode in ('website','sheet')),link text check(link is null or link ~ '^https://'),unique(club,name));
create table public.sessions(id uuid primary key default gen_random_uuid(),activity uuid not null references public.activities,title text not null check(length(trim(title))>0),day date not null,start time not null,finish time check(finish>start),venue text,presenter text,status text not null default 'scheduled' check(status in ('scheduled','rescheduled','cancelled')),published boolean not null default false,external_id text,unique(activity,external_id));
create function public.activity_access(a uuid) returns boolean language sql stable security invoker set search_path='' as $$ select exists(select 1 from public.activities where id=a and public.can_manage(club)) $$;
alter table public.council_members enable row level security;
alter table public.club_managers enable row level security;
alter table public.activities enable row level security;
alter table public.sessions enable row level security;
create policy council_self on public.council_members for select to authenticated using(person=auth.uid());
create policy assignments_read on public.club_managers for select to authenticated using(person=auth.uid() or public.is_council());
create policy assignments_edit on public.club_managers for all to authenticated using(public.is_council()) with check(public.is_council());
create policy activities_read on public.activities for select using(true);
create policy activities_edit on public.activities for all to authenticated using(public.can_manage(club)) with check(public.can_manage(club));
create policy sessions_read on public.sessions for select using(published or public.activity_access(activity));
create policy sessions_edit on public.sessions for all to authenticated using(public.activity_access(activity)) with check(public.activity_access(activity));
grant select on public.activities,public.sessions to anon,authenticated;
grant insert,update,delete on public.activities,public.sessions,public.club_managers to authenticated;
grant select on public.club_managers,public.council_members to authenticated;
create function public.staff_directory() returns table(person uuid,email text) language sql security definer set search_path='' as $$ select u.id,u.email::text from auth.users u where public.is_council() order by u.email $$;
revoke all on function public.staff_directory() from public,anon;
grant execute on function public.staff_directory() to authenticated;
insert into public.activities(club,name) values ('tech','Tech Talk'),('tech','Web Intro');
create table public.sheet_sources(activity uuid primary key references public.activities, url text not null,mapping jsonb not null,last_sync timestamptz);
alter table public.sheet_sources enable row level security;
create policy sources_staff on public.sheet_sources for all to authenticated using(public.activity_access(activity)) with check(public.activity_access(activity));
grant select,insert,update on public.sheet_sources to authenticated;
create function public.sync_sheet(a uuid, rows_json jsonb, source_url text, column_map jsonb) returns void language plpgsql security invoker set search_path='' as $$
begin
perform 1 from public.activities where id=a and mode='sheet' and public.can_manage(club) for update;
if not found then raise exception 'Sheet access required'; end if;
if jsonb_array_length(rows_json)=0 then raise exception 'Empty source. Existing sessions retained.'; end if;
insert into public.sessions(activity,external_id,title,day,start,finish,venue,presenter,status,published)
select a,r.external_id,r.title,r.day,r.start,r.finish,r.venue,r.presenter,r.status,true from jsonb_to_recordset(rows_json) as r(external_id text,title text,day date,start time,finish time,venue text,presenter text,status text)
on conflict(activity,external_id) do update set title=excluded.title,day=excluded.day,start=excluded.start,finish=excluded.finish,venue=excluded.venue,presenter=excluded.presenter,status=excluded.status,published=true;
update public.sessions set published=false where activity=a and external_id is not null and external_id not in (select value->>'external_id' from jsonb_array_elements(rows_json));
insert into public.sheet_sources values(a,source_url,column_map,now()) on conflict(activity) do update set url=excluded.url,mapping=excluded.mapping,last_sync=now();
end $$;
commit;
