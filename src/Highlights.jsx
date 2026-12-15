import React from 'react'
import {BellRing,CalendarDays,ChevronRight} from 'lucide-react'
import {dateLabel,hour,shift} from './data'
import './highlights.css'

export default function Highlights({today,items,title,club,link}) {
  const groups = [
    {day:today,label:'Today',Icon:BellRing},
    {day:shift(today,1),label:'Tomorrow',Icon:CalendarDays}
  ].map(group=>({...group,rows:items.filter(s=>s.day===group.day &&
    !['cancelled','completed'].includes(s.status))})).filter(group=>group.rows.length)
  if (!groups.length) return null
  return <div className="highlights">
    {groups.map(({day,label,Icon,rows})=>
      <section key={day} aria-label={label} className={day===today?'focusDay currentDay':'focusDay'}>
        <h2><Icon size={19} aria-hidden="true"/>{label}
          <time dateTime={day}>{dateLabel(day,{weekday:'short',day:'numeric',month:'short'})}</time>
        </h2>
        {rows.map(s=><a key={s.id} href={link(s)}>
          <time>{hour(s.start)}</time>
          <span><strong>{title(s)}</strong><small>{[club(s),s.presenter].filter(Boolean).join(' · ')}</small></span>
          <ChevronRight size={18} aria-hidden="true"/>
        </a>)}
      </section>)}
  </div>
}
