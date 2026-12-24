import React, {useState} from 'react'
import {Pencil, Trash2} from 'lucide-react'
import {dateLabel, hour} from './data'
import {groupFinishedWebIntros} from './web-intro-reports.mjs'

export const reportDateOptions = {day:'numeric', month:'short', year:'numeric'}

export function webIntroStatus(session, ended = false) {
  if (session.status === 'cancelled') return session.published ? 'Cancelled' : 'Cancelled · Draft'
  if (!session.published) return 'Draft'
  if (ended) return 'Ended'
  return session.status === 'rescheduled' ? 'Rescheduled' : 'Published'
}

export default function WebIntroReports({sessions, now, month, onMonthChange, reportLink, onEdit, onDelete, busy}) {
  const [reportId, setReportId] = useState(null)
  const groups = groupFinishedWebIntros(sessions, now)
  const months = [...groups.keys()]
  const selected = groups.has(month) ? month : months[0]
  const monthlySessions = groups.get(selected) || []
  const report = monthlySessions.find(session => session.id === reportId)

  if (!months.length) return <p className="empty">No ended Web Intro sessions yet.</p>

  return <section className="webIntroReports" aria-label="Session Reports">
    <label className="sessionPicker">Report month
      <select value={selected} onChange={event => {onMonthChange(event.target.value); setReportId(null)}}>
        {months.map(key => <option key={key} value={key}>{dateLabel(key + '-01', {month:'long', year:'numeric'})}</option>)}
      </select>
    </label>
    {report ? <section className="oratorReport">
      <button type="button" onClick={() => setReportId(null)}>Back to reports</button>
      <h3>{report.title}</h3>
      <dl>
        <dt>Date and time</dt><dd>{dateLabel(report.day, reportDateOptions)} · {hour(report.start)}{report.finish && ' – ' + hour(report.finish)}</dd>
        <dt>Presenter</dt><dd>{report.presenter || 'To be assigned'}</dd>
        {report.venue && <><dt>Venue</dt><dd>{report.venue}</dd></>}
        <dt>Status</dt><dd>{webIntroStatus(report, true)}</dd>
      </dl>
      {onEdit && <button type="button" disabled={busy} onClick={() => onEdit(report)}><Pencil size={15}/> Edit session</button>}
    </section> : <ul className="accessList webIntroSessionList">
      {monthlySessions.map(session => <li key={session.id}>
        <div>
          <strong>{session.title}</strong>
          <small>{dateLabel(session.day, reportDateOptions)} · {hour(session.start)}{session.presenter && ' · ' + session.presenter}</small>
          <span className="webIntroStatus">{webIntroStatus(session, true)}</span>
        </div>
        <div className="oratorRowActions">
          {reportLink ? <a className="button" href={reportLink(session)}>View report</a>
            : <button type="button" onClick={() => setReportId(session.id)}>View report</button>}
          {onEdit && <button type="button" disabled={busy} onClick={() => onEdit(session)}><Pencil size={15}/> Edit session</button>}
          {onDelete && <button type="button" className="reportDelete" disabled={busy} onClick={() => onDelete(session)}><Trash2 size={16}/> Delete</button>}
        </div>
      </li>)}
    </ul>}
  </section>
}
