begin;

insert into public.activities(club,name)
values ('orators','Orators')
on conflict (club,name) do nothing;

create table if not exists public.orator_session_details (
  session uuid primary key references public.sessions(id) on delete cascade,
  session_number integer not null unique check (session_number > 0),
  theme text not null default '',
  word_of_day text not null default '',
  roles jsonb not null default '[]' check (jsonb_typeof(roles)='array' and jsonb_array_length(roles)<=100)
);

alter table public.orator_session_details enable row level security;
revoke all on public.orator_session_details from public, anon;
grant select, insert, update on public.orator_session_details to authenticated;

create policy orator_workspace on public.orator_session_details
  for all to authenticated using (
    public.can_manage('orators') and exists (
      select 1 from public.sessions s join public.activities a on a.id=s.activity
      where s.id=session and a.club='orators'
    )
  ) with check (
    public.can_manage('orators') and exists (
      select 1 from public.sessions s join public.activities a on a.id=s.activity
      where s.id=session and a.club='orators'
    )
  );

create or replace function public.save_orator_session(
  session_id uuid, number integer, theme_text text, word_text text,
  session_day date, start_time time, end_time time, session_venue text,
  role_rows jsonb, session_status text
)
returns uuid language plpgsql security invoker set search_path='' as $$
declare
  target uuid;
  saved uuid;
  session_title text;
  speaker_names text;
begin
  if not public.can_manage('orators') then
    raise exception 'Orators access is required' using errcode='42501';
  end if;
  if number is null or number < 1 then
    raise exception 'Enter a positive session number';
  end if;
  if jsonb_typeof(role_rows) is distinct from 'array' or jsonb_array_length(role_rows)>100 then
    raise exception 'Enter up to 100 roles';
  end if;
  select id into strict target from public.activities where club='orators' and name='Orators';
  session_title := 'Orators Session ' || case when number < 10 then '0' else '' end || number
    || case when trim(theme_text) <> '' then ' · ' || trim(theme_text) else '' end;
  select string_agg(coalesce(nullif(trim(value->>'substitute'),''),nullif(trim(value->>'name'),'')), ' & ' order by ord)
    into speaker_names
    from jsonb_array_elements(role_rows) with ordinality r(value,ord)
    where trim(value->>'role') ~* '^prepared speaker( |$)';
  if session_id is null then
    insert into public.sessions(activity,title,day,start,finish,venue,presenter,published,status)
    values(target,session_title,session_day,start_time,end_time,session_venue,speaker_names,true,session_status)
    returning id into saved;
  else
    update public.sessions set title=session_title,day=session_day,start=start_time,finish=end_time,
      venue=session_venue,presenter=speaker_names,status=session_status,published=true
    where id=session_id and activity=target
    returning id into saved;
    if saved is null then raise exception 'Session unavailable'; end if;
  end if;
  insert into public.orator_session_details(session,session_number,theme,word_of_day,roles)
  values(saved,number,trim(coalesce(theme_text,'')),trim(coalesce(word_text,'')),role_rows)
  on conflict (session) do update set session_number=excluded.session_number,theme=excluded.theme,
    word_of_day=excluded.word_of_day,roles=excluded.roles;
  return saved;
end $$;

revoke all on function public.save_orator_session(uuid,integer,text,text,date,time,time,text,jsonb,text) from public, anon;
grant execute on function public.save_orator_session(uuid,integer,text,text,date,time,time,text,jsonb,text) to authenticated;
commit;
