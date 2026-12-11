import React, {useState} from 'react'
import {CalendarPlus, Trash2} from 'lucide-react'
import {db, dateLabel, hour, today} from './data'
import {sessionEnd} from './visibility.mjs'

function numberOf(session) {
  return Number(session?.external_id?.match(/^web-intro-(\d+)$/)?.[1] || 0)
}

const dateOptions = {day:'numeric', month:'short', year:'numeric'}

export default function WebIntro({activity, sessions, run, reload, busy}) {
  const [view, setView] = useState('sessions')
  const [editing, setEditing] = useState(null)
  const [reportId, setReportId] = useState(null)
  const current = sessions.find(session=>session.id===editing)
  const now = Date.now()
  const ended = sessions.filter(session=>sessionEnd(session)<=now)
  const report = ended.find(session=>session.id===reportId)
  const displayed = view==='reports' ? [...ended].reverse() : sessions.filter(session=>sessionEnd(session)>now)
  const nextNumber = Math.max(0,...sessions.map(numberOf))+1

  function save(event) {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    const number = String(Number(fields.number)).padStart(2,'0')
    const key = 'web-intro-'+number
    const title = 'Web Intro · Session '+number
    run(async()=>{
      if (fields.finish<=fields.start) throw Error('End time must be after start time.')
      if (sessions.some(s=>s.external_id===key && s.id!==current?.id)) throw Error('This session number is already in use.')
      const record = {
        activity:activity.id,external_id:key,title:fields.topic.trim()?title+' · '+fields.topic.trim():title,
        day:fields.day,start:fields.start,finish:fields.finish,venue:fields.venue.trim(),presenter:fields.presenter.trim(),
        status:fields.status||'scheduled',published:true
      }
      const request = current
        ? db.from('sessions').update(record).eq('id',current.id).eq('activity',activity.id)
        : db.from('sessions').insert(record)
      const result = await request.select('id').single()
      if (result.error) throw result.error
      await reload()
      setEditing(null)
    },'Web Intro session saved.')
  }

  function remove(session) {
    if (!window.confirm('Delete “'+session.title+'”?')) return
    run(async()=>{
      const result = await db.from('sessions').delete().eq('id',session.id).eq('activity',activity.id).select('id').single()
      if (result.error) throw result.error
      await reload()
      if(reportId===session.id) setReportId(null)
    },'Web Intro session deleted.')
  }

  return <section className="panel staffWorkspace">
    <div className="heading"><h2>Web Intro sessions</h2>
      {!editing && view==='sessions' && <button className="primary" onClick={()=>setEditing('new')}><CalendarPlus size={17}/> Add to calendar</button>}
    </div>
    {editing ? <form className="form" key={editing} onSubmit={save}>
      <label>Session number<input name="number" type="number" min="1" max="999999" defaultValue={numberOf(current)||nextNumber} required/></label>
      <label>Presenter<input name="presenter" defaultValue={current?.presenter||''}/></label>
      <label>Topic (optional)<input name="topic" defaultValue={current?.title.replace(/^Web Intro · Session \d+(?: · )?/,'')||''}/></label>
      <label>Date<input name="day" type="date" defaultValue={current?.day||today()} required/></label>
      <div className="staffTimeFields">
        <label>Start time<input name="start" type="time" defaultValue={current?.start?.slice(0,5)||'09:30'} required/></label>
        <label>End time<input name="finish" type="time" defaultValue={current?.finish?.slice(0,5)||'09:45'} required/></label>
      </div>
      <label>Venue (optional)<input name="venue" defaultValue={current?.venue||''}/></label>
      {current && <label>Status<select name="status" defaultValue={current.status}><option value="scheduled">Scheduled</option><option value="rescheduled">Rescheduled</option><option value="cancelled">Cancelled</option></select></label>}
      <button disabled={busy}>{current?'Save changes':'Publish to calendar'}</button>
      <button className="button" type="button" disabled={busy} onClick={()=>setEditing(null)}>Back to sessions</button>
    </form> : <>
      <div className="staffActions oratorViews" aria-label="Web Intro session views">
        <button aria-pressed={view==='sessions'} onClick={()=>{setView('sessions');setReportId(null)}}>Sessions</button>
        <button aria-pressed={view==='reports'} onClick={()=>setView('reports')}>Session Reports</button>
      </div>
      {report?<section className="oratorReport">
        <button onClick={()=>setReportId(null)}>Back to reports</button>
        <h3>{report.title}</h3>
        <dl>
          <dt>Date and time</dt><dd>{dateLabel(report.day,dateOptions)} · {hour(report.start)}{report.finish&&' – '+hour(report.finish)}</dd>
          <dt>Presenter</dt><dd>{report.presenter || 'To be assigned'}</dd>
          {report.venue&&<><dt>Venue</dt><dd>{report.venue}</dd></>}
          <dt>Status</dt><dd>{report.status==='cancelled'?'Cancelled':'Ended'}</dd>
        </dl>
      </section>:displayed.length ? <ul className="accessList">
        {displayed.map(session=><li key={session.id}>
          <div><strong>{session.title}</strong><small>{dateLabel(session.day,dateOptions)} · {hour(session.start)}{session.presenter&&' · '+session.presenter}{session.status==='cancelled'&&' · Cancelled'}</small></div>
          <div className="oratorRowActions">
            {view==='reports'?<button onClick={()=>setReportId(session.id)}>View report</button>:<button onClick={()=>setEditing(session.id)}>Edit session</button>}
            <button disabled={busy} onClick={()=>remove(session)}><Trash2 size={16}/> Delete</button>
          </div>
        </li>)}
      </ul>:<p>{view==='reports'?'No ended sessions yet.':'No upcoming or ongoing Web Intro sessions.'}</p>}
    </>}
  </section>
}
