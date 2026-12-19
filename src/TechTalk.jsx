import React, {useCallback, useEffect, useState} from 'react'
import {CalendarDays, ChevronLeft, ChevronRight, FileText, Plus, RefreshCw, UserRound} from 'lucide-react'
import {db, dateLabel, hour, today} from './data'
import {sessionEnd} from './visibility.mjs'
import './tech-talk.css'

const views = {schedule:'Schedule', rp:'Re-Presentations', reports:'Session Reports'}
const statuses = {
  upcoming:'Upcoming', completed:'Completed', absent:'Absent',
  not_presented:'Not presented', re_presentation:'Re-presentation'
}

export const isTechTalk = activity => activity?.club === 'tech' && activity.name === 'Tech Talk'
export const isRePresentation = row => row.external_id?.startsWith('tech-rp-')
const numberOf = session => Number(/^tech-talk-(\d+)$/.exec(session?.external_id || '')?.[1]) || ''
const publicTitle = session => isRePresentation(session)
  ? 'Tech Talk · Re-presentation' : numberOf(session) ? 'Tech Talk · Session '+numberOf(session) : 'Tech Talk'
const timeRange = session => hour(session.start) + (session.finish ? ' – ' + hour(session.finish) : '')
const monthOf = date => (date || today()).slice(0,7)
const byDay = (a,b) => (a.day + a.start).localeCompare(b.day + b.start)
const newPresenter = () => ({key:crypto.randomUUID(), name:'', topic:'', resource_url:'', status:'upcoming'})

async function checked(request) {
  const {data,error} = await request
  if (error) throw error
  return data
}

function ResourceLink({url}) {
  if (!url || !/^https:\/\/[^\s]+$/i.test(url)) return null
  return <a className="tt-resource" href={url} target="_blank" rel="noreferrer"><FileText size={16}/> Open topic resource</a>
}

function PresenterStatus({status, ended}) {
  const label = status === 'upcoming' && ended ? 'Awaiting outcome' : statuses[status]
  return label ? <span className={'tt-badge tt-'+status}>{label}</span> : null
}

export function TechTalkDetails({session, now}) {
  const rp = isRePresentation(session)
  const [result, setResult] = useState({})
  useEffect(()=>{
    if (!db) return
    let current = true
    const request = rp
      ? db.rpc('tech_talk_rp_public',{event_id:session.id}).maybeSingle()
      : db.from('tech_talk_presenters').select('id,name,topic,status,resource_url').eq('session_id',session.id).order('position')
    checked(request).then(data=>{
      if (current) setResult({data, loaded:true})
    }).catch(()=>{
      if (current) setResult({error:'Presenter details could not load.'})
    })
    return ()=>{current=false}
  },[rp,session.id,session.presenter,session.title])

  if (!db) return null
  if (result.error) return <p role="status">{result.error}</p>
  if (!result.loaded) return <p role="status">Loading presenter details…</p>
  const ended = sessionEnd(session) <= now
  if (rp) return <div className="tt-detail">
    <PresenterStatus status={result.data?.outcome === 'pending' ? 'upcoming' : result.data?.outcome} ended={ended}/>
    <ResourceLink url={result.data?.resource_url}/>
  </div>
  return result.data?.length > 0 && <div className="tt-detail">
    <h2>Presenter details</h2>
    <ul className="tt-presenters">
      {result.data.map(p=><li key={p.id}>
        <div><strong>{p.name}</strong><p>{p.topic}</p><ResourceLink url={p.resource_url}/></div>
        <PresenterStatus status={p.status} ended={ended}/>
      </li>)}
    </ul>
  </div>
}

function MonthPicker({month,setMonth}) {
  function move(offset) {
    const date = new Date(month+'-01T12:00:00Z')
    date.setUTCMonth(date.getUTCMonth()+offset)
    setMonth(date.toISOString().slice(0,7))
  }
  return <div className="tt-month">
    <button type="button" aria-label="Previous month" onClick={()=>move(-1)}><ChevronLeft size={19}/></button>
    <label><span className="tt-sr-only">Choose month and year</span>
      <input type="month" value={month} min="2000-01" max="2099-12" onChange={e=>/^\d{4}-(0[1-9]|1[0-2])$/.test(e.target.value) && setMonth(e.target.value)}/>
    </label>
    <button type="button" aria-label="Next month" onClick={()=>move(1)}><ChevronRight size={19}/></button>
    <button type="button" onClick={()=>setMonth(monthOf())}>This month</button>
  </div>
}

function TalkCard({session, staff, busy, onEdit}) {
  return <article className="tt-card">
    <div className="tt-day">
      <small>{dateLabel(session.day,{weekday:'short'})}</small>
      <strong>{Number(session.day.slice(-2))}</strong>
      <small>{dateLabel(session.day,{month:'short'})}</small>
    </div>
    <div className="tt-card-copy">
      <strong>{staff && isRePresentation(session) ? session.title : publicTitle(session)}</strong>
      {session.presenter && <div className="tt-speaker"><UserRound size={16}/><span>{session.presenter}</span></div>}
      <small>{timeRange(session)}{session.venue && ' · '+session.venue}</small>
    </div>
    <div className="tt-card-actions">
      {isRePresentation(session) && <span className="tt-badge tt-re_presentation">RP</span>}
      {staff && !session.published && <span className="tt-badge">Draft</span>}
      {staff && session.status === 'cancelled' && <span className="tt-badge tt-absent">Cancelled</span>}
      {(!staff || session.published && session.status !== 'cancelled') &&
        <a className="button" href={'#/session/'+session.id}>View details</a>}
      {staff && onEdit && <button type="button" disabled={busy} onClick={onEdit}>Edit</button>}
    </div>
  </article>
}

function Field({label, ...props}) {
  return <label>{label}<input {...props}/></label>
}

function SessionForm({session, presenters, rpIds, nextNumber, month, busy, save, close}) {
  const [people,setPeople] = useState(presenters?.length
    ? presenters.map(p=>({...p,key:p.id}))
    : [{...newPresenter(),name:session?.presenter || '',topic:session?.title || ''}])
  function patch(key, field, value) {
    setPeople(list=>list.map(p=>p.key===key?{...p,[field]:value}:p))
  }
  function submit(event) {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget))
    if (values.status === 'cancelled' && session?.status !== 'cancelled' &&
      !window.confirm('Cancel this session? It will disappear from the public calendar and schedule.')) return
    save({...values, id:session?.id, published:values.published === 'on', presenters:people.map(({key,...person})=>person)})
  }
  const suggestedDay = today().startsWith(month) ? today() : month+'-01'
  return <form className="panel tt-form" onSubmit={submit}>
    <h3>{session?'Edit session':'New Tech Talk session'}</h3>
    <div className="tt-fields">
      <Field label="Session number" name="number" type="number" min={1} max={99999} defaultValue={numberOf(session)||nextNumber} required/>
      <Field label="Date" name="day" type="date" defaultValue={session?.day || suggestedDay} required/>
      <Field label="Start time" name="start" type="time" defaultValue={session?.start.slice(0,5)||'13:00'} required/>
      <Field label="End time" name="finish" type="time" defaultValue={session?.finish?.slice(0,5)||'14:00'} required/>
      <Field label="Venue" name="venue" maxLength={160} defaultValue={session?.venue||''}/>
      <label>Session status<select aria-label="Session status" name="status" defaultValue={session?.status || 'scheduled'}>
        <option value="scheduled">Scheduled</option><option value="rescheduled">Rescheduled</option><option value="cancelled">Cancelled</option>
      </select></label>
    </div>
    <div className="tt-form-heading"><h4>Presenters</h4><button type="button" disabled={busy||people.length>=30}
      onClick={()=>setPeople(list=>[...list,newPresenter()])}><Plus size={16}/> Add presenter</button></div>
    {people.map((p,index)=><fieldset key={p.key}>
      <legend>Presenter {index+1}</legend>
      <div className="tt-fields">
        <Field label="Name" value={p.name} maxLength={120} required onChange={e=>patch(p.key,'name',e.target.value)}/>
        <Field label="Topic" value={p.topic} maxLength={300} required onChange={e=>patch(p.key,'topic',e.target.value)}/>
        <Field label="PDF or resource link" type="url" pattern="https://.+" maxLength={2000} value={p.resource_url||''}
          onChange={e=>patch(p.key,'resource_url',e.target.value)}/>
        <label>Outcome<select aria-label="Outcome" value={p.status} onChange={e=>patch(p.key,'status',e.target.value)}>
          {Object.entries(statuses).map(([key,label])=><option key={key} value={key}>{label}</option>)}
        </select></label>
      </div>
      {people.length>1 && !rpIds.has(p.id) && <button type="button" disabled={busy}
        onClick={()=>setPeople(list=>list.filter(item=>item.key!==p.key))}>Remove presenter {index+1}</button>}
    </fieldset>)}
    <label className="tt-toggle"><input type="checkbox" name="published" defaultChecked={session?.published ?? false}/> Publish on the website and calendar</label>
    <div className="tt-form-actions">
      <button type="submit" disabled={busy}>{busy?'Saving…':'Save session'}</button>
      <button type="button" disabled={busy} onClick={close}>Cancel</button>
    </div>
  </form>
}

function RePresentationForm({entry, presenter, calendar, busy, save, close}) {
  const [dated,setDated] = useState(Boolean(calendar))
  function submit(event) {
    event.preventDefault()
    if (!dated && calendar && !window.confirm('Remove this date from the calendar and keep the re-presentation in the queue?')) return
    const values = Object.fromEntries(new FormData(event.currentTarget))
    if (dated && values.status === 'cancelled' && calendar?.status !== 'cancelled' &&
      !window.confirm('Cancel this re-presentation? It will disappear from the public calendar.')) return
    save({...values, presenter_id:entry.presenter_id, published:values.published === 'on'})
  }
  return <form className="panel tt-form" onSubmit={submit}>
    <h3>Re-presentation · {presenter.name}</h3>
    <div className="tt-fields">
      <Field name="topic" label="New topic" maxLength={300} required={dated} defaultValue={entry.topic||''}/>
      <Field name="resource_url" label="PDF or resource link" type="url" pattern="https://.+" maxLength={2000} defaultValue={entry.resource_url||''}/>
    </div>
    <label className="tt-toggle"><input type="checkbox" checked={dated} onChange={e=>setDated(e.target.checked)}/> Set a date and time</label>
    {dated && <>
      <div className="tt-fields">
        <Field label="Date" name="day" type="date" defaultValue={calendar?.day||today()} required/>
        <Field label="Start time" name="start" type="time" defaultValue={calendar?.start.slice(0,5)||'13:00'} required/>
        <Field label="End time" name="finish" type="time" defaultValue={calendar?.finish?.slice(0,5)||'13:30'} required/>
        <Field label="Venue" name="venue" maxLength={160} defaultValue={calendar?.venue||''}/>
        <label>Calendar status<select aria-label="Calendar status" name="status" defaultValue={calendar?.status||'scheduled'}>
          <option value="scheduled">Scheduled</option><option value="rescheduled">Rescheduled</option><option value="cancelled">Cancelled</option>
        </select></label>
        <label>Outcome<select aria-label="Outcome" name="outcome" defaultValue={entry.outcome||'pending'}>
          <option value="pending">Awaiting outcome</option><option value="completed">Completed</option>
          <option value="absent">Absent</option><option value="not_presented">Not presented</option>
        </select></label>
      </div>
      <label className="tt-toggle"><input type="checkbox" name="published" defaultChecked={calendar?.published ?? false}/> Publish on the website and calendar</label>
    </>}
    <div className="tt-form-actions">
      <button type="submit" disabled={busy}>{busy?'Saving…':'Save re-presentation'}</button>
      <button type="button" disabled={busy} onClick={close}>Cancel</button>
    </div>
  </form>
}

function ImportSnapshot({run,busy,refresh}) {
  const [snapshot,setSnapshot] = useState(null)
  function readFile(event) {
    const file = event.target.files[0]
    setSnapshot(null)
    if (!file) return
    run(async()=>{
      if (file.size > 1024*1024) throw Error('Choose an import file smaller than 1 MB.')
      let content
      try { content = JSON.parse(await file.text()) }
      catch { throw Error('Choose the Tech Talk JSON export.') }
      const sessions = content?.sessions
      if (content?.version!==1 || !Array.isArray(sessions) || !sessions.length ||
          sessions.some(s=>!s || !Array.isArray(s.presenters) || !Array.isArray(s.representations))) {
        throw Error('The file is missing Tech Talk schedule data.')
      }
      setSnapshot(content)
    })
  }
  return <details className="tt-import">
    <summary>Import previous schedule</summary>
    <p>Preview the Tech Talk export before importing it once. Existing managed sessions are kept.</p>
    <Field label="Tech Talk JSON export" type="file" accept=".json,application/json" disabled={busy} onChange={readFile}/>
    {snapshot && <div className="tt-form-actions">
      <span>{snapshot.sessions.length} sessions · {snapshot.sessions.flatMap(s=>s.presenters).length} presenters · {snapshot.sessions.flatMap(s=>s.representations).length} re-presentations</span>
      <button type="button" disabled={busy} onClick={()=>run(async()=>{
        await checked(db.rpc('import_tech_talk',{payload:snapshot}))
        setSnapshot(null)
        await refresh()
      },'Import complete. Existing managed sessions were kept.')}>Import schedule</button>
    </div>}
  </details>
}

export default function TechTalk({activity, sessions, now=Date.now(), run, reload, busy=false}) {
  const staff = Boolean(run)
  const [view,setView] = useState('schedule')
  const [month,setMonth] = useState(monthOf)
  const [editor,setEditor] = useState(null)
  const [data,setData] = useState(null)
  const [error,setError] = useState('')
  const loadData = useCallback(async()=>{
    const [people,queue] = await Promise.all([
      checked(db.from('tech_talk_presenters').select('*,sessions!inner(activity)').eq('sessions.activity',activity.id).order('position')),
      checked(db.from('tech_talk_representations').select('*'))
    ])
    return {people,queue}
  },[activity.id])

  useEffect(()=>{
    if (!staff) return
    let current = true
    loadData().then(result=>{if(current) setData(result)}).catch(err=>{if(current) setError(err.message)})
    return ()=>{current=false}
  },[staff,loadData])

  async function refresh() {
    const [result] = await Promise.all([loadData(),reload()])
    setData(result)
    setError('')
  }
  function save(action,payload) {
    run(async()=>{
      await checked(db.rpc(action,{payload}))
      setEditor(null)
      if (payload.day) setMonth(monthOf(payload.day))
      await refresh()
    }, action==='save_tech_talk_rp'?'Re-presentation saved.':'Session saved.')
  }
  function choose(viewName) {
    setView(viewName)
    setEditor(null)
  }
  const people = data?.people || []
  const queue = data?.queue || []
  const rpIds = new Set(queue.map(entry=>entry.presenter_id))
  const nextNumber = Math.max(0,...sessions.map(s=>numberOf(s)||0))+1
  const calendarById = new Map(sessions.map(s=>[s.id,s]))
  const visible = sessions.filter(s=>s.day.startsWith(month)&& (staff || s.published && s.status!=='cancelled'))
  const ended = s => sessionEnd(s)<=now && s.status!=='cancelled'
  const relevant = visible.filter(s=>{
    if (view==='reports') return ended(s)
    if (view==='rp') return isRePresentation(s)&&!ended(s)
    return !isRePresentation(s)&&!ended(s)
  }).sort(view==='reports'?(a,b)=>byDay(b,a):byDay)
  const queueRows = queue.flatMap(entry=>{
    const person = people.find(p=>p.id===entry.presenter_id)
    const calendar = calendarById.get(entry.calendar_session_id)
    const source = calendarById.get(person?.session_id)
    return person && source && (!calendar || calendar.day.startsWith(month)) ? [{entry,person,calendar,source}] : []
  }).sort((a,b)=>byDay(a.calendar||a.source,b.calendar||b.source))

  return <section className="tt-workspace">
    <div className="tt-toolbar">
      <div className="tt-tabs" role="group" aria-label="Tech Talk views">
        {Object.entries(views).map(([key,label])=><button type="button" key={key} aria-pressed={view===key} disabled={busy}
          onClick={()=>choose(key)}>{label}</button>)}
      </div>
      {staff && data && view==='schedule' && <button type="button" className="tt-primary" disabled={busy}
        onClick={()=>setEditor({type:'session'})}><Plus size={18}/> New session</button>}
    </div>
    <div className="tt-toolbar tt-month-header">
      <h2><CalendarDays size={21}/> {dateLabel(month+'-01',{month:'long',year:'numeric'})}</h2>
      <MonthPicker {...{month,setMonth}}/>
    </div>
    {staff && error && <p role="alert">{error} <button type="button" disabled={busy} onClick={()=>run(refresh)}>Retry</button></p>}
    {staff && !data && !error && <p role="status">Loading Tech Talk workspace…</p>}
    {editor?.type==='session' && <SessionForm key={editor.session?.id||'new'} session={editor.session}
      presenters={people.filter(p=>p.session_id===editor.session?.id).map(({sessions,session_id,position,...p})=>p)}
      {...{month,busy,rpIds,nextNumber}} close={()=>setEditor(null)} save={payload=>save('save_tech_talk',payload)}/>}
    {editor?.type==='rp' && <RePresentationForm key={editor.entry.presenter_id} {...editor} busy={busy}
      close={()=>setEditor(null)} save={payload=>save('save_tech_talk_rp',payload)}/>}
    {staff && !data ? null : staff && view==='rp' ? <div className="tt-list">
      {queueRows.map(({entry,person,calendar,source})=><article className="tt-card" key={entry.presenter_id}>
        <div className="tt-day"><RefreshCw size={19}/><small>RP</small></div>
        <div className="tt-card-copy">
          <strong>{person.name}</strong><p>{entry.topic || 'New topic pending'}</p>
          <small>{calendar ? dateLabel(calendar.day,{weekday:'short',month:'short',day:'numeric'})+' · '+timeRange(calendar)
            : 'Session '+(numberOf(source)||'')+' · No date yet'}</small>
        </div>
        <div className="tt-card-actions">
          <span className="tt-badge tt-re_presentation">{calendar?.status==='cancelled'?'Cancelled':entry.outcome!=='pending'
            ? statuses[entry.outcome] : calendar ? calendar.published?'Published':'Calendar draft' : entry.topic?'Topic assigned':'Pending'}</span>
          <button type="button" disabled={busy} onClick={()=>setEditor({type:'rp',entry,presenter:person,calendar})}>Edit</button>
        </div>
      </article>)}
      {!queueRows.length && <p className="tt-empty">No queued or scheduled re-presentations for this month.</p>}
    </div> : <div className="tt-list">
      {relevant.map(session=><TalkCard key={session.id} {...{session,staff,busy}} onEdit={!staff?null:isRePresentation(session)
        ? ()=>{const match=queueRows.find(row=>row.calendar?.id===session.id); if(match) setEditor({type:'rp',entry:match.entry,presenter:match.person,calendar:session})}
        : ()=>setEditor({type:'session',session})}/>)}
      {!relevant.length && <p className="tt-empty">{view==='reports'?'No finished sessions for this month.'
        : view==='rp'?'No re-presentations scheduled for this month.':'No upcoming Tech Talk sessions for this month.'}</p>}
    </div>}
    {staff && data && view==='schedule' && <ImportSnapshot {...{run,busy,refresh}}/>}
  </section>
}
