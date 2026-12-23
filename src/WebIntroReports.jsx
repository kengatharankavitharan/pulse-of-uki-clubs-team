import React, {useState} from 'react'
import {Trash2} from 'lucide-react'
import {dateLabel, hour} from './data'
import {groupFinishedWebIntros} from './web-intro-reports.mjs'
import {ScheduleEmpty, SessionCard} from './ClubSchedule'

const reportDateOptions = {day: 'numeric', month: 'short', year: 'numeric'}

export default function WebIntroReports({sessions, now, onDelete, busy}) {
  const [month, setMonth] = useState('')
  const [reportId, setReportId] = useState(null)
  const groups = groupFinishedWebIntros(sessions, now)
  const months = [...groups.keys()]
  const selected = groups.has(month) ? month : months[0]
  const monthlySessions = groups.get(selected) || []
  const report = monthlySessions.find(session => session.id === reportId)

  if (!months.length) return <ScheduleEmpty title="No ended Web Intro sessions yet."/>

  return <section className="webIntroReports" aria-label="Session Reports">
    <label className="sessionPicker">Report month
      <select value={selected} onChange={event => {setMonth(event.target.value); setReportId(null)}}>
        {months.map(key => <option key={key} value={key}>
          {dateLabel(key + '-01', {month: 'long', year: 'numeric'})}
        </option>)}
      </select>
    </label>
    {report ? <section className="oratorReport">
      <button onClick={() => setReportId(null)}>Back to reports</button>
      <h3>{report.title}</h3>
      <dl>
        <dt>Date and time</dt><dd>{dateLabel(report.day, reportDateOptions)} · {hour(report.start)}{report.finish && ' – ' + hour(report.finish)}</dd>
        <dt>Presenter</dt><dd>{report.presenter || 'To be assigned'}</dd>
        {report.venue && <><dt>Venue</dt><dd>{report.venue}</dd></>}
        <dt>Status</dt><dd>{report.status === 'cancelled' ? 'Cancelled' : 'Ended'}</dd>
      </dl>
    </section> : <div className="clubSessionList">
      {monthlySessions.map(session=><SessionCard key={session.id} session={session}
        badge={session.status==='cancelled'?'Cancelled':'Finished'} actions={<>
          <button type="button" onClick={()=>setReportId(session.id)}>View report</button>
          {onDelete && <button type="button" className="clubDelete" disabled={busy} onClick={()=>onDelete(session)}><Trash2 size={16}/> Delete</button>}
        </>}/>)}
    </div>}
  </section>
}
