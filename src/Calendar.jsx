import React, {useLayoutEffect, useRef} from 'react'
import {CalendarDays, LayoutGrid, List, SlidersHorizontal} from 'lucide-react'
import {clubs, dateLabel, hour, shift, today} from './data'
import {calendarLink, MonthToolbar, ScheduleEmpty, SessionCard} from './ClubSchedule'
import './calendar.css'
import {ChristmasNote, TreeIcon} from './Christmas'

const weekdays = [
  ['Mon','Monday'], ['Tue','Tuesday'], ['Wed','Wednesday'], ['Thu','Thursday'],
  ['Fri','Friday'], ['Sat','Saturday'], ['Sun','Sunday']
]
const monthOf = day => day.slice(0,7)
const weekday = day => (new Date(day+'T12:00:00Z').getUTCDay()+6)%7
const sessionCount = count => count+' '+(count===1?'session':'sessions')

function calendarDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return null
  const date = new Date(value+'T12:00:00Z')
  return !isNaN(date.valueOf()) && date.toISOString().slice(0,10)===value ? value : null
}

function monthDays(day) {
  const first = monthOf(day)+'-01'
  const monthLast = new Date(first+'T12:00:00Z')
  monthLast.setUTCMonth(monthLast.getUTCMonth()+1,0)
  const offset = weekday(first)
  const cells = Math.ceil((offset+monthLast.getUTCDate())/7)*7
  return Array.from({length:cells},(_,index)=>shift(first,index-offset))
}

function groupByDay(sessions) {
  const groups = new Map()
  for (const session of sessions) {
    if (!groups.has(session.day)) groups.set(session.day,[])
    groups.get(session.day).push(session)
  }
  return groups
}

function calendarSessionLink(session, {club, activity, view}) {
  const params = new URLSearchParams({from:'calendar', date:session.day, view})
  if (club) params.set('club',club)
  if (activity) params.set('activity',activity)
  return '#/session/'+session.id+'?'+params
}

export function calendarReturnLink(params) {
  return calendarLink(
    params.get('club'),
    params.get('activity'),
    calendarDate(params.get('date')),
    params.get('view')==='agenda'?'agenda':'month'
  )
}

function MonthGrid({christmas, day, days, currentDay, groups, activityOf, labelOf, onSelect, onPointerSelect}) {
  const element = useRef(null)
  const moveFocus = useRef(false)

  useLayoutEffect(()=>{
    if (!moveFocus.current) return
    moveFocus.current=false
    element.current?.querySelector('[data-day="'+day+'"]')?.focus()
  },[day])

  function keyDown(event, date) {
    const offsets = {ArrowLeft:-1, ArrowRight:1, ArrowUp:-7, ArrowDown:7, Home:-weekday(date), End:6-weekday(date)}
    if (!Object.hasOwn(offsets,event.key)) return
    event.preventDefault()
    const next = shift(date,offsets[event.key])
    if (next!==day && calendarDate(next)) {
      moveFocus.current=true
      onSelect(next)
    }
  }

  return <div ref={element} className="calendarMonthGrid" role="group" aria-label="Dates in the calendar">
    {weekdays.map(([short,long])=><span key={short} className="calendarWeekday" aria-label={long}>{short}</span>)}
    {days.map(date=>{
      const items=groups.get(date)||[]
      const outside=monthOf(date)!==monthOf(day)
      return <button type="button" key={date} data-day={date} data-christmas={date===christmas || undefined} data-outside={outside || undefined}
        data-today={date===currentDay || undefined} aria-current={date===currentDay?'date':undefined} aria-pressed={date===day} tabIndex={date===day?0:-1}
        aria-label={dateLabel(date,{weekday:'long',day:'numeric',month:'long',year:'numeric'})+' · '+sessionCount(items.length)+(date===christmas?' · Christmas Day':'')}
        onKeyDown={event=>keyDown(event,date)} onClick={event=>{onSelect(date); if(event.detail>0) onPointerSelect()}}
        className="calendarDay">
        <span className="calendarDayTop">
          <time dateTime={date}>{Number(date.slice(-2))}</time>
          {date===christmas && <TreeIcon/>}
          {!!items.length && <span className="calendarDayCount" aria-hidden="true">{items.length}</span>}
        </span>
        <span className="calendarDaySessions" aria-hidden="true">
          {items.slice(0,2).map(item=><span key={item.id} className="calendarDaySession"
            data-club={activityOf(item)?.club} data-cancelled={item.status==='cancelled'||undefined}>
            <span className="calendarDayTime">{hour(item.start)}</span>
            <strong className="calendarDayActivity">{labelOf(item)}</strong>
            {item.presenter && <span className="calendarDayPresenter">{item.presenter}</span>}
          </span>)}
          {items.length>2 && <small className="calendarDayMore">+{items.length-2} more</small>}
        </span>
      </button>
    })}
  </div>
}

function CalendarFilters({club, activity, activities, filter, counts}) {
  return <div className="calendarFilters">
    <div className="calendarClubFilters" role="group" aria-label="Filter by club">
      {[['','All clubs'],...clubs].map(([key,name])=><button key={key} type="button" aria-pressed={club===key}
        data-club={key||undefined} onClick={()=>filter({club:key,activity:''})}>
        {key && <span className="calendarClubDot" aria-hidden="true"/>}
        {name}<span className="calendarFilterCount" aria-hidden="true">{counts.get(key)||0}</span>
      </button>)}
    </div>
    <label className="calendarActivityFilter">
      <SlidersHorizontal size={16} aria-hidden="true"/>
      <select aria-label="Filter activity" value={activity} onChange={event=>filter({activity:event.target.value})}>
        <option value="">All activities</option>
        {activities.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
    </label>
  </div>
}

function CalendarSession({session, activity, title, href, dayPanel}) {
  const status = session.status==='cancelled'?'Cancelled':session.status==='rescheduled'?'Rescheduled':null
  const club = clubs.find(([key])=>key===activity?.club)?.[1]
  const label = [club,activity?.name!==club?activity?.name:null].filter(Boolean).join(' · ')
  return <div className={dayPanel?'calendarSession calendarSelectedSession':'calendarSession'} data-club={activity?.club}>
    <SessionCard {...{session,title,href}} activity={label} badge={status}/>
  </div>
}

export default function CampusCalendar({christmas, sessions, activities, params, titleOf, isRePresentation}) {
  const currentDay = today()
  const selectedDay = calendarDate(params.get('date')) || currentDay
  const month = monthOf(selectedDay)
  const club = clubs.some(([key])=>key===params.get('club')) ? params.get('club') : ''
  const visibleActivities = activities.filter(a=>!club||a.club===club)
  const activity = visibleActivities.some(a=>a.id===params.get('activity')) ? params.get('activity') : ''
  const requestedView = params.get('view')
  const view = requestedView==='agenda'||requestedView==='month' ? requestedView : window.innerWidth<650?'agenda':'month'
  const selectedAgenda = useRef(null)
  const activitiesById = new Map(activities.map(a=>[a.id,a]))
  const activityOf = session => activitiesById.get(session.activity)
  const labelOf = session => isRePresentation(session) ? 'Tech Talk · RP' : activityOf(session)?.name || 'Club session'
  const scheduled = sessions.filter(session=>session.status!=='completed')
  const visible = scheduled.filter(session=>(!club||activityOf(session)?.club===club)&&(!activity||session.activity===activity))
  const days = groupByDay(visible)
  const monthGroups = [...days].filter(([day])=>monthOf(day)===month)
  const monthCount = monthGroups.reduce((total,[,items])=>total+items.length,0)
  const selectedSessions = days.get(selectedDay)||[]
  const firstAfter = visible.find(session=>session.status!=='cancelled'&&session.day>selectedDay)
  const nextSession = firstAfter || visible.find(session=>session.status!=='cancelled'&&session.day>=currentDay)
  const counts = new Map([['',0]])
  for (const session of scheduled) {
    if (monthOf(session.day)!==month) continue
    counts.set('',counts.get('')+1)
    const key = activityOf(session)?.club
    if (key) counts.set(key,(counts.get(key)||0)+1)
  }

  function change(update) {
    const state = {club,activity,day:selectedDay,view,...update}
    location.hash=calendarLink(state.club,state.activity,state.day,state.view).slice(1)
  }

  function changeMonth(target) {
    change({day:target===monthOf(currentDay)?currentDay:target+'-01'})
  }

  const nextAction = nextSession ? 'Go to '+dateLabel(nextSession.day,{weekday:'short',day:'numeric',month:'short'}) : null
  const jump = () => change({day:nextSession.day})
  const sessionCard = (session, dayPanel=false) => <CalendarSession key={session.id} session={session}
    activity={activityOf(session)} title={titleOf(session)} href={calendarSessionLink(session,{club,activity,view})} dayPanel={dayPanel}/>

  return <div className="campusCalendar">
    <div className="calendarBanner">
      <div><h1>Calendar</h1><p>Club sessions and presenters</p></div>
      <div className="calendarViewOptions" role="group" aria-label="Calendar view">
        <button type="button" aria-pressed={view==='month'} onClick={()=>change({view:'month'})}><LayoutGrid size={16} aria-hidden="true"/> Month</button>
        <button type="button" aria-pressed={view==='agenda'} onClick={()=>change({view:'agenda'})}><List size={17} aria-hidden="true"/> Agenda</button>
      </div>
    </div>
    <CalendarFilters {...{club,activity,counts}} activities={visibleActivities} filter={change}/>
    <section className="calendarBody" aria-label="Club sessions calendar">
      <div className="calendarToolbar">
        <MonthToolbar month={month} onChange={changeMonth} onToday={()=>change({day:currentDay})}/>
        <span className="calendarMonthCount" role="status">{sessionCount(monthCount)} this month</span>
      </div>
      {view==='agenda' && christmas?.startsWith(month) && <ChristmasNote/>}
      {view==='month' ? <div className="calendarMonthLayout">
        <MonthGrid christmas={christmas} day={selectedDay} days={monthDays(selectedDay)} currentDay={currentDay} groups={days}
          activityOf={activityOf} labelOf={labelOf} onSelect={day=>change({day})}
          onPointerSelect={()=>{
            if (window.matchMedia('(max-width: 860px)').matches) {
              requestAnimationFrame(()=>selectedAgenda.current?.scrollIntoView({block:'nearest'}))
            }
          }}/>
        <aside className="calendarDayPanel" ref={selectedAgenda} aria-label="Selected day">
          <div className="calendarDayPanelTitle"><CalendarDays size={19} aria-hidden="true"/>
            <div><h2>{dateLabel(selectedDay,{weekday:'long',day:'numeric',month:'short'})}</h2>
              <p role="status">{sessionCount(selectedSessions.length)}</p></div>
          </div>
          {selectedDay===christmas && <ChristmasNote/>}
          {selectedSessions.length ? <div className="clubSessionList">{selectedSessions.map(session=>sessionCard(session,true))}</div>
            : <ScheduleEmpty title="No sessions on this day." action={nextAction} onAction={jump}/>}
        </aside>
      </div> : monthGroups.length ? <div className="calendarAgenda">
        {monthGroups.map(([date,items])=><section key={date} aria-label={dateLabel(date,{weekday:'long',day:'numeric',month:'long'})}
          className="calendarAgendaGroup" data-selected={date===selectedDay||undefined}>
          <div className="calendarAgendaHeading">
            <h3>{dateLabel(date,{weekday:'long',day:'numeric',month:'short'})}</h3>
            <span>{sessionCount(items.length)}</span>
          </div>
          <div className="clubSessionList">{items.map(session=>sessionCard(session))}</div>
        </section>)}
      </div> : <div className="calendarAgenda">
        <ScheduleEmpty title="No sessions match this month and filter." action={nextAction} onAction={jump}/>
      </div>}
    </section>
  </div>
}

export function MiniCalendar({day, sessions, christmas}) {
  const groups = groupByDay(sessions)
  return <div className="grid mini">
    {weekdays.map(([short])=><small key={short}>{short.slice(0,2)}</small>)}
    {monthDays(day).map(date=><button type="button" key={date}
      data-christmas={date===christmas || undefined}
      aria-label={date+' · '+sessionCount(groups.get(date)?.length||0)+(date===christmas?' · Christmas Day':'')}
      className={(monthOf(date)!==monthOf(day)?'muted ':'')+(date===day?'selected today':'')}
      onClick={()=>{location.hash=calendarLink('','',date,'month').slice(1)}}>
      {date===christmas && <TreeIcon/>}{Number(date.slice(-2))}<i className={groups.has(date)?'dot':''}/>
    </button>)}
  </div>
}
