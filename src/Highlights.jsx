import React from 'react'
import {Radio,CalendarDays,Clock3,MapPin,UserRound,ChevronRight} from 'lucide-react'
import {dateLabel,hour,shift} from './data'
import './highlights.css'

export default function Highlights({today,items,title,club,activity,link,next}) {
  const groups = [
    {day:today,label:'Today',tone:'today'},
    {day:shift(today,1),label:'Tomorrow',tone:'tomorrow'}
  ].map(group=>({...group,rows:items.filter(s=>s.day===group.day &&
    !['cancelled','completed'].includes(s.status))}))

  return <div className="highlights">
    <div className="schedulePulse">
      <div><Radio size={19}/>Pulse of UKI</div>
      <svg className="scheduleWave" aria-hidden="true" viewBox="0 0 760 80" preserveAspectRatio="none">
        <defs><path id="scheduleTrace" pathLength="100" vectorEffect="non-scaling-stroke"
          d="M0 39 H300 L320 32 340 42 370 8 400 70 428 24 446 39 H760"/></defs>
        <use href="#scheduleTrace" stroke="currentColor" opacity=".68"/>
        <use href="#scheduleTrace" className="pulseSignalSweep"/>
      </svg>
      <a href="#/calendar"><CalendarDays size={17}/>Calendar</a>
    </div>
    {groups.map(({day,label,tone,rows})=>
      <section key={day} aria-label={label} className={'hero focusDay '+tone}>
        <div className="dayTop">
          <strong>{label}</strong>
          <time dateTime={day}>{dateLabel(day,{weekday:'short',day:'numeric',month:'short'})}</time>
        </div>
        {rows.map(s=><article className="daySession" key={s.id}>
          <p>{club(s)}{activity(s) && activity(s)!==club(s) && <> <span>/</span> {activity(s)}</>}</p>
          <h2>{title(s)}</h2>
          {s.presenter && <div className="speakerLine heroSpeaker">
            <UserRound size={19}/><span>{s.presenter}</span>
          </div>}
          <div className="meta">
            <span><Clock3/>{hour(s.start)}</span>
            {s.venue && <span><MapPin/>{s.venue}</span>}
          </div>
          <div className="dayAction">
            <a className="heroBtn" href={link(s)} aria-label={'View session: '+title(s)}>View session <ChevronRight size={17}/></a>
          </div>
        </article>)}
        {!rows.length && <div className="dayEmpty">
          <h2>{tone==='today'?'No more sessions today':'No sessions scheduled'}</h2>
          <div className="dayAction">
            <a className="heroBtn" href={'#/calendar?date='+day}>View calendar <ChevronRight size={17}/></a>
          </div>
        </div>}
      </section>)}
    {next && groups.every(group=>!group.rows.length) &&
      <a className="nextAfter" href={link(next)}><CalendarDays size={18}/>Next at UKI · {dateLabel(next.day,{day:'numeric',month:'short'})} · {hour(next.start)} · {title(next)} <ChevronRight size={17}/></a>}
  </div>
}
