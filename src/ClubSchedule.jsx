import React from 'react'
import {CalendarDays, ChevronLeft, ChevronRight, Clock3, MapPin, UserRound} from 'lucide-react'
import {dateLabel, hour, today} from './data'

export const validMonth = value => /^\d{4}-(0[1-9]|1[0-2])$/.test(value || '')
export const currentMonth = () => today().slice(0,7)
export const timeRange = session => hour(session.start) + (session.finish ? ' – ' + hour(session.finish) : '')
export const calendarLink = (club, activity, day, view='agenda') => {
  const params = new URLSearchParams({view})
  if (club) params.set('club',club)
  if (activity) params.set('activity',activity)
  if (day) params.set('date',day)
  return '#/calendar?'+params
}

export function MonthToolbar({month, onChange, onToday}) {
  function move(offset) {
    const date = new Date(month+'-01T12:00:00Z')
    date.setUTCMonth(date.getUTCMonth()+offset)
    const target = date.toISOString().slice(0,7)
    if (validMonth(target)) onChange(target)
  }
  return <div className="clubMonthToolbar">
    <h2><CalendarDays size={19} aria-hidden="true"/> {dateLabel(month+'-01',{month:'long',year:'numeric'})}</h2>
    <div className="clubMonthControls">
      <button type="button" aria-label="Previous month" onClick={()=>move(-1)}><ChevronLeft size={18}/></button>
      <input aria-label="Choose month and year" type="month" value={month}
        onChange={event=>{if(validMonth(event.target.value)) onChange(event.target.value)}}/>
      <button type="button" aria-label="Next month" onClick={()=>move(1)}><ChevronRight size={18}/></button>
      <button type="button" onClick={onToday||(()=>onChange(currentMonth()))}>{onToday?'Today':'This month'}</button>
    </div>
  </div>
}

export function ScheduleEmpty({title, action, onAction}) {
  return <div className="clubScheduleEmpty">
    <CalendarDays size={23} aria-hidden="true"/>
    <p>{title}</p>
    {action && <button type="button" onClick={onAction}>{action}</button>}
  </div>
}

export function SessionCard({session, title=session.title, href, activity, badge, actions, preview=false}) {
  const details = <>
    <time className="clubSessionDate" dateTime={session.day}>
      <span>{dateLabel(session.day,{weekday:'short'})}</span>
      <strong>{Number(session.day.slice(-2))}</strong>
      <span>{dateLabel(session.day,{month:'short'})}</span>
    </time>
    <div className="clubSessionContent">
      {activity && <small className="clubSessionActivity">{activity}</small>}
      <strong className="clubSessionTitle">{title}</strong>
      {session.presenter && <span className="clubSessionPresenter"><UserRound size={16} aria-hidden="true"/>{session.presenter}</span>}
      <div className="clubSessionMeta">
        <span><Clock3 size={14} aria-hidden="true"/>{timeRange(session)}</span>
        {session.venue && <span><MapPin size={14} aria-hidden="true"/>{session.venue}</span>}
      </div>
    </div>
    <div className="clubSessionActions">
      {badge && <span className={'clubSessionBadge '+(session.status||'')}>{badge}</span>}
      {href && <span className="clubCardLink">{preview?'View report':'View details'} <ChevronRight size={16} aria-hidden="true"/></span>}
      {actions}
    </div>
  </>
  return href ? <a className="clubSessionCard" href={href}>{details}</a> : <article className="clubSessionCard">{details}</article>
}
