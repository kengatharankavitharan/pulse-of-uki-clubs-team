begin;

create table public.tech_talk_presenters (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  position integer not null check (position > 0),
  name text not null check (char_length(trim(name)) between 1 and 120),
  topic text not null check (char_length(trim(topic)) between 1 and 300),
  resource_url text check (resource_url ~ '^https://[^[:space:]]+$' and char_length(resource_url) <= 2000),
  status text not null check (status in ('upcoming', 'completed', 'absent', 'not_presented', 're_presentation')),
  unique (session_id, position) deferrable initially deferred
);

create table public.tech_talk_representations (
  presenter_id uuid primary key references public.tech_talk_presenters(id) on delete restrict,
  calendar_session_id uuid unique references public.sessions(id) on delete set null,
  topic text check (char_length(trim(topic)) between 1 and 300),
  resource_url text check (resource_url ~ '^https://[^[:space:]]+$' and char_length(resource_url) <= 2000),
  outcome text not null default 'pending' check (outcome in ('pending', 'completed', 'absent', 'not_presented')),
  check (outcome = 'pending' or calendar_session_id is not null)
);

alter table public.tech_talk_presenters enable row level security;
alter table public.tech_talk_representations enable row level security;

revoke all on public.tech_talk_presenters, public.tech_talk_representations from anon, authenticated;
grant select on public.tech_talk_presenters to anon, authenticated;
grant select, insert, update on public.tech_talk_representations to authenticated;
grant insert, update, delete on public.tech_talk_presenters to authenticated;

create policy tech_talk_presenters_public on public.tech_talk_presenters for select
  using (exists (
    select 1 from public.sessions s join public.activities a on a.id = s.activity
    where s.id = session_id and s.published and s.status <> 'cancelled'
      and a.club = 'tech' and a.name = 'Tech Talk'
  ));

create policy tech_talk_presenters_staff on public.tech_talk_presenters for all to authenticated
  using (public.can_manage('tech') and exists (
    select 1 from public.sessions s join public.activities a on a.id = s.activity
    where s.id = session_id and a.club = 'tech' and a.name = 'Tech Talk'
  ));

create policy tech_talk_representations_staff on public.tech_talk_representations for all to authenticated
  using (public.can_manage('tech'));

-- Keep the existing activity and calendar IDs when taking over legacy rows.
update public.activities set mode = 'website', link = null where club = 'tech' and name = 'Tech Talk';

create function public.save_tech_talk(payload jsonb)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  talk_id uuid;
  target_id uuid := nullif(payload->>'id', '')::uuid;
  session_number integer := (payload->>'number')::integer;
  presenter_data jsonb := payload->'presenters';
  speaker jsonb;
  presenter_key uuid;
  kept_ids uuid[] := '{}';
  next_position integer := 0;
  names text;
  session_status text := coalesce(payload->>'status', 'scheduled');
  is_published boolean := coalesce((payload->>'published')::boolean, false);
  starts_at time := (payload->>'start')::time;
  ends_at time := (payload->>'finish')::time;
  session_key text;
begin
  if not public.can_manage('tech') then raise exception 'Tech X access required'; end if;
  if session_number is null or session_number not between 1 and 99999 then raise exception 'Enter a valid session number'; end if;
  if coalesce(jsonb_array_length(presenter_data), 0) not between 1 and 30 then raise exception 'Add 1 to 30 presenters'; end if;
  if starts_at is null or ends_at is null or ends_at <= starts_at then raise exception 'End time must be after the start time'; end if;

  select id into strict talk_id from public.activities where club = 'tech' and name = 'Tech Talk';
  session_key := 'tech-talk-' || case when session_number < 10 then '0' else '' end || session_number::text;
  select string_agg(trim(item.value->>'name'), ' & ' order by item.ordinality)
    into names from jsonb_array_elements(presenter_data) with ordinality as item;
  if target_id is null then
    insert into public.sessions(activity, external_id, title, day, start, finish, venue, presenter, status, published)
    values(talk_id, session_key, 'Tech Talk · Session ' || session_number, (payload->>'day')::date,
           starts_at, ends_at, nullif(trim(payload->>'venue'), ''), names, session_status, is_published)
    returning id into target_id;
  else
    update public.sessions set external_id = session_key, title = 'Tech Talk · Session ' || session_number,
      day = (payload->>'day')::date, start = starts_at, finish = ends_at, venue = nullif(trim(payload->>'venue'), ''),
      presenter = names, status = session_status, published = is_published
    where id = target_id and activity = talk_id and coalesce(external_id, '') not like 'tech-rp-%';
    if not found then raise exception 'Tech Talk session is unavailable'; end if;
  end if;

  for speaker in select value from jsonb_array_elements(presenter_data) loop
    next_position := next_position + 1;
    presenter_key := nullif(speaker->>'id', '')::uuid;
    if presenter_key is null then
      insert into public.tech_talk_presenters(session_id, position, name, topic, resource_url, status)
      values(target_id, next_position, trim(speaker->>'name'), trim(speaker->>'topic'),
             nullif(trim(speaker->>'resource_url'), ''), speaker->>'status')
      returning id into presenter_key;
    else
      if presenter_key = any(kept_ids) then raise exception 'Presenter is duplicated in this session'; end if;
      update public.tech_talk_presenters p set position = next_position, name = trim(speaker->>'name'),
        topic = trim(speaker->>'topic'), resource_url = nullif(trim(speaker->>'resource_url'), ''), status = speaker->>'status'
      where p.id = presenter_key and p.session_id = target_id;
      if not found then raise exception 'Presenter is unavailable'; end if;
    end if;
    kept_ids := array_append(kept_ids, presenter_key);

    if speaker->>'status' = 're_presentation' then
      insert into public.tech_talk_representations(presenter_id) values(presenter_key)
      on conflict (presenter_id) do nothing;
    end if;

    -- A name correction also applies to an existing re-presentation calendar item.
    update public.sessions s set presenter = trim(speaker->>'name')
    from public.tech_talk_representations r
    where r.presenter_id = presenter_key and r.calendar_session_id = s.id and s.activity = talk_id
      and s.external_id = 'tech-rp-' || presenter_key::text;
  end loop;

  if exists (
    select 1 from public.tech_talk_presenters p join public.tech_talk_representations r on r.presenter_id = p.id
    where p.session_id = target_id and not (p.id = any(kept_ids))
  ) then raise exception 'A presenter with a re-presentation record must stay on the session'; end if;

  delete from public.tech_talk_presenters p where p.session_id = target_id and not (p.id = any(kept_ids));
  return target_id;
end
$$;

create function public.save_tech_talk_rp(payload jsonb)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  presenter_key uuid := (payload->>'presenter_id')::uuid;
  talk_id uuid;
  presenter_name text;
  calendar_id uuid;
  rp_topic text := nullif(trim(payload->>'topic'), '');
  pdf text := nullif(trim(payload->>'resource_url'), '');
  session_day date := nullif(payload->>'day', '')::date;
  starts_at time := nullif(payload->>'start', '')::time;
  ends_at time := nullif(payload->>'finish', '')::time;
  rp_outcome text := coalesce(payload->>'outcome', 'pending');
  is_published boolean := coalesce((payload->>'published')::boolean, false);
  session_status text := coalesce(payload->>'status', 'scheduled');
  session_key text := 'tech-rp-' || presenter_key::text;
begin
  if not public.can_manage('tech') then raise exception 'Tech X access required'; end if;
  select s.activity, p.name, r.calendar_session_id into talk_id, presenter_name, calendar_id
  from public.tech_talk_representations r join public.tech_talk_presenters p on p.id = r.presenter_id
    join public.sessions s on s.id = p.session_id join public.activities a on a.id = s.activity
  where r.presenter_id = presenter_key and a.club = 'tech' and a.name = 'Tech Talk' for update of r;
  if not found then raise exception 'Re-presentation record is unavailable'; end if;

  if session_day is null then
    if starts_at is not null or ends_at is not null or is_published or rp_outcome <> 'pending' then
      raise exception 'Set the re-presentation date and time first';
    end if;
    -- Detach first so the outcome check still holds when removing a calendar draft.
    update public.tech_talk_representations set calendar_session_id = null, outcome = rp_outcome
      where presenter_id = presenter_key;
    delete from public.sessions where id = calendar_id and activity = talk_id and external_id = session_key;
    calendar_id := null;
  else
    if rp_topic is null or starts_at is null or ends_at is null or ends_at <= starts_at then
      raise exception 'Enter a topic, start time and a later end time';
    end if;
    if rp_outcome <> 'pending' and (session_day + ends_at) at time zone 'Asia/Colombo' > now() then
      raise exception 'Set the outcome after the re-presentation ends';
    end if;
    insert into public.sessions(activity, external_id, title, day, start, finish, venue, presenter, published, status)
    values(talk_id, session_key, 'RP · ' || rp_topic, session_day, starts_at, ends_at,
           nullif(trim(payload->>'venue'), ''), presenter_name, is_published, session_status)
    on conflict(activity, external_id) do update set title = excluded.title, day = excluded.day, start = excluded.start,
      finish = excluded.finish, venue = excluded.venue, presenter = excluded.presenter, published = excluded.published, status = excluded.status
    returning id into calendar_id;
  end if;
  update public.tech_talk_representations set calendar_session_id = calendar_id, topic = rp_topic,
    resource_url = pdf, outcome = rp_outcome where presenter_id = presenter_key;
  return calendar_id;
end
$$;

-- Public links and outcomes come from a published calendar item only.
create function public.tech_talk_rp_public(event_id uuid)
returns table(resource_url text, outcome text) language plpgsql stable security definer set search_path = '' as $$
begin
  return query
  select r.resource_url, r.outcome from public.tech_talk_representations r
  join public.sessions s on s.id = r.calendar_session_id
  join public.activities a on a.id = s.activity
  where s.id = event_id and s.published and s.status <> 'cancelled'
    and a.club = 'tech' and a.name = 'Tech Talk' and s.external_id = 'tech-rp-' || r.presenter_id::text;
end
$$;

create function public.import_tech_talk(payload jsonb)
returns integer language plpgsql security invoker set search_path = '' as $$
declare
  entry jsonb;
  queued jsonb;
  talk_id uuid;
  imported_session_id uuid;
  presenter_key uuid;
  session_key text;
  session_number integer;
  imported integer := 0;
begin
  if not public.can_manage('tech') then raise exception 'Tech X access required'; end if;
  if (payload->>'version') is distinct from '1' or coalesce(jsonb_array_length(payload->'sessions'), 0) not between 1 and 200 then
    raise exception 'Choose a valid Tech Talk import file';
  end if;
  select id into strict talk_id from public.activities where club = 'tech' and name = 'Tech Talk' for update;
  for entry in select value from jsonb_array_elements(payload->'sessions') loop
    session_number := (entry->>'number')::integer;
    session_key := 'tech-talk-' || case when session_number < 10 then '0' else '' end || session_number::text;
    select s.id into imported_session_id from public.sessions s where s.activity = talk_id and s.external_id = session_key for update;
    if exists (select 1 from public.tech_talk_presenters p where p.session_id = imported_session_id) then continue; end if;
    imported_session_id := public.save_tech_talk((entry - 'id') || jsonb_build_object('id', imported_session_id));
    for queued in select value from jsonb_array_elements(coalesce(entry->'representations', '[]'::jsonb)) loop
      select p.id into strict presenter_key from public.tech_talk_presenters p
      where p.session_id = imported_session_id and p.position = (queued->>'position')::integer and p.status = 're_presentation';
      perform public.save_tech_talk_rp(queued || jsonb_build_object('presenter_id', presenter_key));
    end loop;
    imported := imported + 1;
  end loop;
  return imported;
end
$$;

revoke all on function public.save_tech_talk(jsonb), public.save_tech_talk_rp(jsonb), public.import_tech_talk(jsonb)
  from public, anon, authenticated;
grant execute on function public.save_tech_talk(jsonb), public.save_tech_talk_rp(jsonb), public.import_tech_talk(jsonb) to authenticated;
revoke all on function public.tech_talk_rp_public(uuid) from public, anon, authenticated;
grant execute on function public.tech_talk_rp_public(uuid) to anon, authenticated;

commit;
