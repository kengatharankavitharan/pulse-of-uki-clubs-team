import React, {useState} from 'react'
import {Radio, CalendarDays, Clock3, MapPin, ArrowLeft, ArrowRight, ArrowDown} from 'lucide-react'
import {dateLabel,hour,shift} from './data'
import './highlights.css'

export default function Highlights({today,items,title,club,activity,link,next}) {
  const [selected,select] = useState(null)
  const tomorrow = shift(today,1)
  const near = items.filter(s=>[today,tomorrow].includes(s.day) && !['cancelled','completed'].includes(s.status))
  const start = next ? items.indexOf(next) : -1
  const later = start < 0 ? [] : items.slice(start).filter(s=>s.day>tomorrow && !['cancelled','completed'].includes(s.status))
  const slides = [...near,...later.slice(0,Math.max(0,5-near.length))]
  const days = [today,tomorrow].map(day=>near.find(s=>s.day===day)).filter(Boolean)
  const index = Math.max(0,slides.findIndex(s=>s.id===selected))
  const current = slides[index]
  const label = s=>s.day===today?'Today':s.day===tomorrow?'Tomorrow':dateLabel(s.day,{day:'numeric',month:'short'})
  const move = delta=>select(slides[(index+delta+slides.length)%slides.length].id)
  const [headline,...details] = current ? title(current).split(' · ') : ['Club schedule']
  return <section className="coast" aria-label="Featured club sessions" aria-roledescription="carousel">
    <div className="featureCopy" aria-live="polite" aria-atomic="true">
      {days.length===2 ? <div className="dayChoices">
        {days.map(s=><button key={s.day} aria-pressed={current.day===s.day} onClick={()=>select(s.id)}>{label(s)}</button>)}
      </div> : <div className="dayBadge"><Radio size={17}/>{current && current.day<=tomorrow?label(current)+' at UKI':'UKI · Kilinochchi'}</div>}
      <div key={current?.id} className="featureText">
        <h1>{!details.length && headline.includes(' ') ? <>{headline.slice(0,headline.lastIndexOf(' '))} <em>{headline.split(' ').pop()}</em></> : headline}{details.length>0 && <em> · {details.join(' · ')}</em>}</h1>
        {current ? <>
          <p>{[club(current),activity(current)!==club(current)&&activity(current)!==headline&&activity(current),current.presenter].filter(Boolean).join('  /  ')}</p>
          <div className="featureWhen">
            <span><CalendarDays/>{dateLabel(current.day,{weekday:'short',day:'numeric',month:'short'})}</span>
            <span><Clock3/>{hour(current.start)}</span>
            {current.venue && <span><MapPin/>{current.venue}</span>}
          </div></> : <p>No upcoming sessions</p>}
        <div className="featureActions">
          <a href={current?link(current):'#/clubs'}>{current?'View session':'Explore clubs'} <ArrowRight size={17}/></a>
          <a href="#/calendar">View calendar</a>
        </div>
      </div>
    </div>
    {slides.length>1 && <>
      <button className="slidePrev" aria-label="Previous session" onClick={()=>move(-1)}><ArrowLeft/></button>
      <button className="slideNext" aria-label="Next session" onClick={()=>move(1)}><ArrowRight/></button>
    </>}
    <div className="featureFoot">
      {slides.length>1 && <div className="slideTrack">{slides.map((s,i)=>
        <button key={s.id} aria-label={label(s)+' · '+hour(s.start)+' · '+title(s)} aria-current={i===index?'true':undefined} onClick={()=>select(s.id)}/>)}</div>}
      <button className="scrollClubs" onClick={e=>e.currentTarget.closest('section').nextElementSibling.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}>Explore clubs <ArrowDown size={15}/></button>
    </div>
  </section>
}
