import React, {useState} from 'react'
import {CalendarDays, CalendarPlus, Pencil, Trash2} from 'lucide-react'
import {db, dateLabel, hour, today} from './data'
import {sessionEnd} from './visibility.mjs'
import {webIntroNumber, webIntroRecord} from './web-intro-session.mjs'
import WebIntroReports, {reportDateOptions, webIntroStatus} from './WebIntroReports'
import './web-intro.css'

function SessionEditor({session, nextNumber, busy, onSave, onClose}) {
  const [publication, setPublication] = useState(session && !session.published ? 'draft' : 'published')
  const label = session ? 'Save changes' : publication === 'draft' ? 'Save draft' : 'Publish to calendar'

  return <form className="form webIntroEditor" onSubmit={onSave}>
    <h3>{session ? 'Edit session' : 'New Web Intro session'}</h3>
    <div className="webIntroFields">
      <label>Session number<input name="number" type="number" min="1" max="999999" defaultValue={webIntroNumber(session) || nextNumber} required/></label>
      <label>Presenter<input name="presenter" defaultValue={session?.presenter || ''}/></label>
      <label>Topic (optional)<input name="topic" defaultValue={session?.title.replace(/^Web Intro · Session \d+(?: · )?/, '') || ''}/></label>
      <label>Venue (optional)<input name="venue" defaultValue={session?.venue || ''}/></label>
      <label>Date<input name="day" type="date" defaultValue={session?.day || today()} required/></label>
      <label>Visibility<select name="publication" value={publication} onChange={event => setPublication(event.target.value)}>
        <option value="published">Published</option><option value="draft">Draft (staff only)</option>
      </select></label>
      <label>Start time<input name="start" type="time" defaultValue={session?.start?.slice(0, 5) || '09:30'} required/></label>
      <label>End time<input name="finish" type="time" defaultValue={session?.finish?.slice(0, 5) || '09:45'} required/></label>
      {session && <label>Session status<select name="status" defaultValue={session.status || 'scheduled'}>
        <option value="scheduled">Scheduled</option><option value="rescheduled">Rescheduled</option><option value="cancelled">Cancelled</option>
      </select></label>}
    </div>
    <div className="webIntroActions">
      <button className="primary" type="submit" disabled={busy}>{busy ? 'Saving…' : label}</button>
      <button className="button" type="button" disabled={busy} onClick={onClose}>Back to sessions</button>
    </div>
  </form>
}

export default function WebIntro({activity, sessions, run, reload, busy}) {
  const [view, setView] = useState('sessions')
  const [editing, setEditing] = useState(null)
  const [reportMonth, setReportMonth] = useState('')
  const current = sessions.find(session => session.id === editing)
  const now = Date.now()
  const upcoming = sessions.filter(session => sessionEnd(session) > now)
  const nextNumber = sessions.reduce((max, session) => Math.max(max, webIntroNumber(session)), 0) + 1
  const calendar = '#/calendar?' + new URLSearchParams({club:activity.club, activity:activity.id, view:'agenda'})

  function save(event) {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    run(async () => {
      const record = webIntroRecord(fields, activity.id, sessions, current)
      const request = current
        ? db.from('sessions').update(record).eq('id', current.id).eq('activity', activity.id)
        : db.from('sessions').insert(record)
      const {error} = await request.select('id').single()
      if (error?.code === '23505') throw Error('This session number is already in use. Refresh the schedule and choose another number.')
      if (error) throw error
      await reload()
      setEditing(null)
      if (sessionEnd(record) <= Date.now()) {
        setReportMonth(record.day.slice(0, 7))
        setView('reports')
      } else {
        setView('sessions')
      }
    }, 'Web Intro session saved.')
  }

  function remove(session) {
    if (!window.confirm('Delete “' + session.title + '”?')) return
    run(async () => {
      const {error} = await db.from('sessions').delete().eq('id', session.id).eq('activity', activity.id).select('id').single()
      if (error) throw error
      await reload()
    }, 'Web Intro session deleted.')
  }

  return <section className="panel staffWorkspace webIntroManager">
    <div className="heading webIntroManagerHeading">
      <h2>Web Intro sessions</h2>
      {!editing && <div className="webIntroActions">
        <a className="button" href={calendar}><CalendarDays size={16}/> Open calendar</a>
        <button className="primary" type="button" disabled={busy} onClick={() => setEditing('new')}><CalendarPlus size={17}/> New session</button>
      </div>}
    </div>
    {editing ? <SessionEditor key={editing} session={current} {...{nextNumber, busy}}
      onSave={save} onClose={() => setEditing(null)}/> : <>
      <div className="staffActions oratorViews" role="group" aria-label="Web Intro session views">
        <button type="button" aria-pressed={view === 'sessions'} onClick={() => setView('sessions')}>Upcoming sessions</button>
        <button type="button" aria-pressed={view === 'reports'} onClick={() => setView('reports')}>Session Reports</button>
      </div>
      {view === 'reports'
        ? <WebIntroReports {...{sessions, now, busy}} month={reportMonth} onMonthChange={setReportMonth}
          onEdit={session => setEditing(session.id)} onDelete={remove}/>
        : upcoming.length ? <ul className="accessList webIntroSessionList">
          {upcoming.map(session => <li key={session.id}>
            <div><strong>{session.title}</strong><small>{dateLabel(session.day, reportDateOptions)} · {hour(session.start)}
              {session.presenter && ' · ' + session.presenter}</small>
              <span className="webIntroStatus">{webIntroStatus(session)}</span>
            </div>
            <div className="oratorRowActions">
              <button type="button" disabled={busy} onClick={() => setEditing(session.id)}><Pencil size={15}/> Edit session</button>
              <button type="button" className="reportDelete" disabled={busy} onClick={() => remove(session)}><Trash2 size={16}/> Delete</button>
            </div>
          </li>)}
        </ul> : <p className="empty">No upcoming or ongoing Web Intro sessions.</p>}
    </>}
  </section>
}
