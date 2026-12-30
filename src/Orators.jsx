import TrackerImport from './TrackerImport'
import React, {useEffect, useState} from 'react'
import {CalendarPlus, Plus, Trash2} from 'lucide-react'
import {db, dateLabel, hour, today} from './data'
import {sessionEnd} from './visibility.mjs'
import {ScheduleEmpty, SessionCard} from './ClubSchedule'

const blankRole = {name:'',role:''}
const roleLabels = ['Toastmaster','General Evaluator','Prepared Speaker 1','Prepared Speaker 2','Evaluator 1','Evaluator 2','Table Topics Master','Round Robin Master','Timer','Ah-Counter','Grammarian','Member']

function fillDefaultRoles(savedRoles = []) {
  const assigned = new Set(savedRoles.map(row=>row.role.trim().toLowerCase()))
  return [
    ...savedRoles,
    ...roleLabels.filter(role=>!assigned.has(role.toLowerCase())).map(role=>({...blankRole,role}))
  ]
}

function assignedRoles(rows) {
  return rows.filter(row=>row.name.trim()).map(({substitute, ...row})=>row)
}

function OratorReport({session, detail, onBack}) {
  const roles = assignedRoles(detail?.roles || [])
  return <section className="oratorReport">
    <button onClick={onBack}>Back to reports</button>
    <h3>{session.title}</h3>
    <dl>
      <dt>Date and time</dt>
      <dd>{dateLabel(session.day,{day:'numeric',month:'long',year:'numeric'})} · {hour(session.start)}{session.finish && ' – '+hour(session.finish)}</dd>
      {session.venue && <><dt>Venue</dt><dd>{session.venue}</dd></>}
      {detail?.word_of_day && <><dt>Word of the Day</dt><dd>{detail.word_of_day}</dd></>}
      <dt>Status</dt>
      <dd>{session.status==='cancelled'?'Cancelled':'Ended'}</dd>
    </dl>
    {roles.length > 0 && <div className="publicOratorRoles">
      <h3>Session roles</h3>
      <ul>{roles.map(({name,role},index)=><li key={index}><span>{role}</span><strong>{name}</strong></li>)}</ul>
    </div>}
  </section>
}

export default function Orators({sessions, run, reload, busy}) {
  const [details, setDetails] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [edit, setEdit] = useState(null)
  const [roles, setRoles] = useState([])
  const [view, setView] = useState('sessions')
  const [reportId, setReportId] = useState(null)

  async function refresh() {
    const result = await db.from('orator_session_details').select('*')
    if (result.error) throw result.error
    setDetails(result.data)
  }

  useEffect(()=>{
    refresh().catch(error=>setLoadError(error.message)).finally(()=>setLoading(false))
  },[])

  const usedNumbers = new Set(details.map(row=>row.session_number))
  const next = Math.max(0,...usedNumbers)+1

  function open(session) {
    const detail = details.find(row=>row.session===session?.id)
    setRoles(fillDefaultRoles(detail?.roles))
    setEdit({session, detail})
  }

  function changeRole(index,key,value) {
    setRoles(rows=>rows.map((row,i)=>i===index?{...row,[key]:value}:row))
  }

  function save(event) {
    event.preventDefault()
    const form = Object.fromEntries(new FormData(event.currentTarget))
    run(async()=>{
      if (form.finish && form.finish<=form.start) throw Error('End time must be after start time.')
      const roleRows = assignedRoles(roles)
      if (roleRows.some(row=>!row.name.trim() || !row.role.trim())) throw Error('Enter a student name and role in every row in use.')
      if (usedNumbers.has(Number(form.number)) && edit.detail?.session_number!==Number(form.number)) throw Error('This session number is already in use.')
      const result = await db.rpc('save_orator_session',{
        session_id:edit.session?.id || null,number:Number(form.number),
        theme_text:form.theme,word_text:form.word,session_day:form.day,start_time:form.start,
        end_time:form.finish || null,session_venue:form.venue,role_rows:roleRows,session_status:form.status || 'scheduled'
      })
      if (result.error) throw result.error
      await Promise.all([reload(), refresh()])
      setEdit(null)
    },'Orators session saved.')
  }

  function deleteSession(session) {
    if (!window.confirm('Delete “'+session.title+'”? This removes the session and its assigned roles.')) return
    run(async()=>{
      const result = await db.from('sessions').delete().eq('id',session.id).eq('activity',session.activity).select('id').single()
      if (result.error) throw result.error
      if (edit?.session?.id===session.id) setEdit(null)
      if (reportId===session.id) setReportId(null)
      await Promise.all([reload(),refresh()])
    },'Orators session deleted.')
  }

  if (loading) return <p>Loading Orators sessions…</p>
  if (loadError) return <p role="alert">{loadError}</p>
  const current = edit?.session
  const now = Date.now()
  const reports = sessions.filter(session=>sessionEnd(session)<=now)
  const visible = view==='reports' ? [...reports].reverse() : sessions.filter(session=>sessionEnd(session)>now)
  const report = reports.find(session=>session.id===reportId)

  return <section className="panel staffWorkspace oratorsWorkspace">
    <div className="heading"><h2>Orators sessions</h2>
      {!edit && view==='sessions' && <button className="primary" onClick={()=>open(null)}><CalendarPlus size={17}/> New session</button>}
    </div>
    {!edit && <div className="clubViewOptions" role="group" aria-label="Orators session views">
      <button aria-pressed={view==='sessions'} onClick={()=>{setView('sessions');setReportId(null)}}>Sessions</button>
      <button aria-pressed={view==='reports'} onClick={()=>setView('reports')}>Session Reports</button>
      <button disabled={busy} aria-pressed={view==='import'} onClick={()=>{setView('import');setReportId(null)}}>Import tracker</button>
    </div>}
    {!edit && view==='reports' && report && <OratorReport session={report}
      detail={details.find(row=>row.session===report.id)} onBack={()=>setReportId(null)}/>}
    {!edit && view==='import' && <TrackerImport {...{usedNumbers,sessions,busy,run,refresh,reload}}/>}
    {!edit && view!=='import' && !report && (visible.length ? <div className="clubSessionList">
      {visible.map(session=><SessionCard key={session.id} session={session}
        badge={session.status==='cancelled'?'Cancelled':view==='reports'?'Finished':null}
        actions={<>
          {view==='reports'
            ? <button type="button" onClick={()=>setReportId(session.id)}>View report</button>
            : <button type="button" disabled={busy} onClick={()=>open(session)}>Edit session</button>}
          <button type="button" className="clubDelete" disabled={busy} onClick={()=>deleteSession(session)}><Trash2 size={16}/> Delete</button>
        </>}/>)}
    </div> : <ScheduleEmpty title={view==='reports'?'No ended sessions yet.':'No upcoming or ongoing Orators sessions.'}/>)}
    {edit && <form className="oratorsForm" key={current?.id||'new'} onSubmit={save}>
      <div className="oratorsSummary form">
        <label>Session number<input type="number" name="number" min="1" max="999999" defaultValue={edit.detail?.session_number||next} required/></label>
        <label>Theme<input name="theme" defaultValue={edit.detail?.theme || ''}/></label>
        <label>Word of the Day<input name="word" defaultValue={edit.detail?.word_of_day || ''}/></label>
        <label>Date<input type="date" name="day" defaultValue={current?.day||today()} required/></label>
        <label>Start time<input type="time" name="start" defaultValue={current?.start?.slice(0,5)} required/></label>
        <label>End time (optional)<input type="time" name="finish" defaultValue={current?.finish?.slice(0,5)}/></label>
        <label>Venue<input name="venue" defaultValue={current?.venue || ''}/></label>
        {current && <label>Status<select name="status" defaultValue={current.status}><option value="scheduled">Scheduled</option><option value="rescheduled">Rescheduled</option><option value="cancelled">Cancelled</option></select></label>}
      </div>
      <div className="heading"><h3>Session roles</h3><button type="button" disabled={roles.length>=100} onClick={()=>setRoles(rows=>[...rows,{...blankRole,role:'Member'}])}><Plus size={16}/> Add student</button></div>
      <datalist id="orators-role-options">{roleLabels.map(role=><option key={role} value={role}/>)}</datalist>
      {!!roles.length && <div className="oratorsTableScroll"><table className="oratorsTable">
        <thead><tr>{['No.','Student Name','Planned Role'].map(label=><th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{roles.map((row,i)=><tr key={i}>
          <td>{i+1}</td>
          <td><span aria-hidden="true" className="oratorRoleFieldLabel">Student name</span><input aria-label={'Student name '+(i+1)} value={row.name} onChange={e=>changeRole(i,'name',e.target.value)}/></td>
          <td><span aria-hidden="true" className="oratorRoleFieldLabel">Planned role</span><input aria-label={'Planned role '+(i+1)} list="orators-role-options" value={row.role} onChange={e=>changeRole(i,'role',e.target.value)}/></td>
        </tr>)}</tbody>
      </table></div>}
      <div className="toolbar"><button className="primary" disabled={busy}>{current?'Save changes':'Publish to calendar'}</button><button type="button" disabled={busy} onClick={()=>setEdit(null)}>Back to sessions</button></div>
    </form>}
  </section>
}

export function PublicOratorRoles({id}) {
  const [result,setResult] = useState(null)

  useEffect(()=>{
    let active = true
    db.rpc('orator_public_roles',{session_id:id}).then(({data,error})=>{
      if (active) setResult(error ? {error:true} : {roles:data})
    })
    return ()=>{active=false}
  },[id])

  if (!result) return <p role="status">Loading session roles…</p>
  if (result.error) return <p role="status">Session roles are temporarily unavailable.</p>
  if (!result.roles.length) return <p>No roles have been assigned yet.</p>
  return <section className="publicOratorRoles">
    <h2>Session roles</h2>
    <ul>{result.roles.map(({student_name,planned_role},i)=><li key={i}>
      <span>{planned_role}</span><strong>{student_name}</strong>
    </li>)}</ul>
  </section>
}
