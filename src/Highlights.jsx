import React from 'react'
import {Radio,CalendarDays,Clock3,MapPin,UserRound,ChevronRight} from 'lucide-react'
import {dateLabel,hour,shift} from './data'
import {PulseSignal} from './Pulse'
import './highlights.css'

export default function Highlights({today,items,title,club,activity,link,next}) {
  const groups = [
    {day:today,label:'Today at UKI'},
    {day:shift(today,1),label:'Tomorrow at UKI'}
  ].map(group=>({...group,rows:items.filter(s=>s.day===group.day &&
    !['cancelled','completed'].includes(s.status))})).filter(group=>group.rows.length)
  if (!groups.length) groups.push({day:'next',label:'Next at UKI',rows:next?[next]:[]})

  return <div className="highlights">
    {groups.map(({day,label,rows:[first,...rest]})=>
      <section key={day} aria-label={label} className="hero focusDay">
        <PulseSignal/>
        <div className="herobody">
          <div className="eyebrow lime"><Radio size={16}/>{label}</div>
          {first ? <>
            <p>{club(first)}{activity(first) && activity(first)!==club(first) &&
              <> <span>/</span> {activity(first)}</>}</p>
            <h2>{title(first)}</h2>
            {first.presenter && <div className="speakerLine heroSpeaker">
              <UserRound size={20}/><span>{first.presenter}</span>
            </div>}
            <div className="meta">
              <span><CalendarDays/>{dateLabel(first.day,{weekday:'short',day:'numeric',month:'short'})}</span>
              <span><Clock3/>{hour(first.start)}</span>
              {first.venue && <span><MapPin/>{first.venue}</span>}
            </div>
            <a className="heroBtn" href={link(first)}>View session <ChevronRight size={17}/></a>
          </> : <h2>No upcoming sessions</h2>}
        </div>
        {rest.map(s=><a className="dayEntry" key={s.id} href={link(s)}>
          <time>{hour(s.start)}</time>
          <span><strong>{title(s)}</strong><small>{[club(s),s.presenter].filter(Boolean).join(' · ')}</small></span>
          <ChevronRight size={18}/>
        </a>)}
      </section>)}
  </div>
}
