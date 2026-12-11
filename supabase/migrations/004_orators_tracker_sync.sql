-- Run after the Orators editor and public roles migrations.
begin;
create table public.orator_tracker (
  singleton boolean primary key default true check(singleton),
  owner_id uuid not null references auth.users on delete cascade,
  sheet_id text not null check(sheet_id ~ '^[A-Za-z0-9_-]{10,128}$'),
  key_hash bytea not null,
  last_sync timestamptz,
  last_count integer,
  fingerprints jsonb not null default '{}'
);
alter table public.orator_tracker enable row level security;
revoke all on public.orator_tracker from public,anon,authenticated;
grant select(sheet_id,last_sync,last_count) on public.orator_tracker to authenticated;
create policy orator_tracker_status on public.orator_tracker for select to authenticated
using (public.can_manage('orators'));

create function public.configure_orator_tracker(sheet text)
returns text language plpgsql security definer set search_path='' as $$
declare secret text;
begin
  if public.can_manage('orators') is not true then raise exception 'Orators access required'; end if;
  if sheet is null then
    delete from public.orator_tracker where singleton;
    return null;
  end if;
  secret := gen_random_uuid()::text || gen_random_uuid()::text;
  insert into public.orator_tracker(owner_id,sheet_id,key_hash)
    values(auth.uid(),sheet,sha256(convert_to(secret,'UTF8')))
    on conflict(singleton) do update set owner_id=excluded.owner_id,sheet_id=excluded.sheet_id,
      key_hash=excluded.key_hash,last_sync=null,last_count=null,fingerprints='{}';
  return secret;
end $$;
revoke all on function public.configure_orator_tracker(text) from public,anon;
grant execute on function public.configure_orator_tracker(text) to authenticated;

create function public.push_orator_tracker(secret text,sheet text,entries jsonb)
returns integer language plpgsql security definer set search_path='' as $$
declare
  cfg public.orator_tracker%rowtype;
  target uuid;
  item jsonb;
  n integer;
  d date;
  t time;
  theme_text text;
  word_text text;
  roster jsonb;
  speakers text;
  label text;
  saved public.sessions%rowtype;
  seen integer[] := '{}';
  fingerprint text;
  changed integer := 0;
begin
  select * into cfg from public.orator_tracker where singleton and sheet_id=sheet
    and key_hash=sha256(convert_to(secret,'UTF8')) for update;
  if not found or not (
    exists(select from public.club_managers where person=cfg.owner_id and club='orators')
    or exists(select from public.council_members where person=cfg.owner_id)
  ) then raise exception 'Inactive tracker connection'; end if;
  if jsonb_typeof(entries) is distinct from 'array' or jsonb_array_length(entries) not between 1 and 25
    or octet_length(entries::text)>500000 then raise exception 'Invalid tracker size'; end if;
  select id into strict target from public.activities where club='orators' and name='Orators' for update;
  for item in select value from jsonb_array_elements(entries) loop
    n := (item->>'number')::integer;
    d := (item->>'day')::date;
    t := (item->>'start')::time;
    theme_text := trim(coalesce(item->>'theme',''));
    word_text := trim(coalesce(item->>'word',''));
    if n is null or n not between 1 and 25 or n=any(seen) or d is null or not isfinite(d)
      or t is null or t>=time '24:00' or length(theme_text)>250 or length(word_text)>120
      or jsonb_typeof(item->'roles') is distinct from 'array'
      or jsonb_array_length(item->'roles') not between 1 and 100 then
      raise exception 'Invalid or duplicate session %',n;
    end if;
    seen := array_append(seen,n);
    select jsonb_agg(jsonb_build_object('name',trim(r->>'name'),'role',trim(r->>'role')) order by pos),
      string_agg(trim(r->>'name'),' & ' order by pos) filter(where trim(r->>'role') ~* '^prepared speaker( |$)')
    into roster,speakers from jsonb_array_elements(item->'roles') with ordinality x(r,pos)
    where jsonb_typeof(r->'name')='string' and jsonb_typeof(r->'role')='string'
      and length(trim(r->>'name')) between 1 and 150 and length(trim(r->>'role')) between 1 and 100;
    if jsonb_array_length(roster) is distinct from jsonb_array_length(item->'roles') then
      raise exception 'Invalid role in session %',n;
    end if;
    fingerprint := encode(sha256(convert_to(jsonb_build_array(d,t,theme_text,word_text,roster)::text,'UTF8')),'hex');
    if cfg.fingerprints->>(n::text)=fingerprint then continue; end if;
    select s.* into saved from public.sessions s join public.orator_session_details o on o.session=s.id
      where o.session_number=n for update of s;
    if found and (saved.activity<>target or not saved.published or saved.status='cancelled') then continue; end if;
    if exists(select from public.sessions s where s.activity=target and s.day=d and s.start=t
      and s.id is distinct from saved.id and s.status<>'cancelled') then
      raise exception 'Time conflict for session %',n;
    end if;
    label := 'Orators Session '||lpad(n::text,2,'0')||case when theme_text='' then '' else ' · '||theme_text end;
    if saved.id is null then
      insert into public.sessions(activity,title,day,start,presenter,published)
        values(target,label,d,t,speakers,true) returning id into saved.id;
    else
      update public.sessions set title=label,day=d,start=t,presenter=speakers where id=saved.id;
    end if;
    insert into public.orator_session_details(session,session_number,theme,word_of_day,roles)
      values(saved.id,n,theme_text,word_text,roster)
      on conflict(session) do update set theme=excluded.theme,word_of_day=excluded.word_of_day,roles=excluded.roles;
    cfg.fingerprints := cfg.fingerprints || jsonb_build_object(n::text,fingerprint);
    changed := changed+1;
  end loop;
  update public.orator_tracker set last_sync=now(),last_count=changed,fingerprints=cfg.fingerprints where singleton;
  return changed;
end $$;
revoke all on function public.push_orator_tracker(text,text,jsonb) from public;
grant execute on function public.push_orator_tracker(text,text,jsonb) to anon,authenticated;

create function public.orator_calendar_word(session_id uuid)
returns text language sql stable security definer set search_path='' as $$
  select o.word_of_day from public.orator_session_details o join public.sessions s on s.id=o.session
  join public.activities a on a.id=s.activity where s.id=session_id and a.club='orators' and s.published
    and s.status<>'cancelled' and coalesce(s.day+s.finish,(s.day+1)::timestamp)>now() at time zone 'Asia/Colombo'
$$;
revoke all on function public.orator_calendar_word(uuid) from public;
grant execute on function public.orator_calendar_word(uuid) to anon,authenticated;
commit;
