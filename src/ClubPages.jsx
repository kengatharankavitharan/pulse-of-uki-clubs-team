import React from 'react'
import {ArrowLeft, ArrowUpRight, CalendarDays, ChevronRight, ExternalLink, Layers3} from 'lucide-react'
import {clubs, dateLabel} from './data'
import {sessionEnd} from './visibility.mjs'
import {Mark} from './ClubMotion'
import TechXActivities from './TechXActivities'
import TechTalk, {isTechTalk} from './TechTalk'
import {MonthToolbar, ScheduleEmpty, SessionCard, calendarLink, currentMonth, validMonth} from './ClubSchedule'
import './club-workspace.css'

const byDay = (a,b) => (a.day+a.start).localeCompare(b.day+b.start)

export function ClubCards({nextByClub, titleOf}) {
  return <div className="clubDirectoryGrid">
    {clubs.map(([key,name,description])=>{
      const session = nextByClub.get(key)
      return <a className="clubOverviewCard" key={key} data-club={key} href={'#/club/'+key}>
        <div className="clubOverviewTop"><Mark club={key}/><ArrowUpRight size={19} aria-hidden="true"/></div>
        <div><h2>{name}</h2><p>{description}</p></div>
        <div className="clubOverviewNext">
          <CalendarDays size={17} aria-hidden="true"/>
          {session ? <div>
            <small>{dateLabel(session.day,{weekday:'short',month:'short',day:'numeric'})}</small>
            <strong>{titleOf(session)}</strong>
          </div> : <span>No upcoming sessions</span>}
        </div>
      </a>
    })}
  </div>
}

export function ClubsDirectory(props) {
  return <div className="clubDirectory">
    <div className="clubDirectoryHero">
      <div><h1>Clubs</h1><p>Find your club’s next session and see who’s presenting.</p></div>
      <a className="clubCalendarLink" href="#/calendar"><CalendarDays size={18} aria-hidden="true"/> All-club calendar</a>
    </div>
    <ClubCards {...props}/>
  </div>
}

export function ClubRail({items=clubs, selected, onSelect, accessActive, onAccess, busy}) {
  return <aside className="clubRail" aria-label={onSelect?'Club management':'Club navigation'}>
    {!onSelect && <a className="clubRailOverview" href="#/clubs"><Layers3 size={17} aria-hidden="true"/> All clubs</a>}
    {onSelect && <h2>Your clubs</h2>}
    <div className="clubRailItems">
      {items.map(([key,name])=>{
        const contents = <><Mark club={key}/><span>{name}</span><ChevronRight size={16} aria-hidden="true"/></>
        return onSelect
          ? <button type="button" key={key} data-club={key} aria-pressed={!accessActive&&selected===key}
            disabled={busy} onClick={()=>onSelect(key)}>{contents}</button>
          : <a key={key} href={'#/club/'+key} data-club={key} aria-current={selected===key?'page':undefined}>{contents}</a>
      })}
    </div>
    {onAccess && <button className="clubRailAccess" type="button" aria-pressed={accessActive} disabled={busy} onClick={onAccess}>
      <span>Club Presidents</span><ChevronRight size={16} aria-hidden="true"/>
    </button>}
  </aside>
}

function ClubHeading({club, name, description, activity, calendarDay}) {
  return <section className="clubPageHeading">
    <Mark club={club}/>
    <div>
      {activity && <a className="clubParentLink" href={'#/club/'+club}>{name}</a>}
      <h1>{activity?.name || name}</h1>
      {!activity && <p>{description}</p>}
    </div>
    <a className="clubCalendarLink" href={calendarLink(club,activity?.id,calendarDay)}><CalendarDays size={18} aria-hidden="true"/> Open calendar</a>
  </section>
}

export function ClubPage({club, activity, options, sessions, now, params, titleOf, nameOfActivity}) {
  const [,name,description] = clubs.find(([key])=>key===club)
  const isTech = club==='tech'
  const webIntro = isTech && activity?.name==='Web Intro'
  const techTalk = isTechTalk(activity)
  const path = activity ? '#/activity/'+activity.id : '#/club/'+club
  const upcoming = sessions.filter(session=>sessionEnd(session)>now && (!techTalk || session.status!=='cancelled')).sort(byDay)
  const reports = webIntro ? sessions.filter(session=>sessionEnd(session)<=now).sort((a,b)=>byDay(b,a)) : []
  const reportView = webIntro && params.get('view')==='reports'

  function url(view, month) {
    const query = new URLSearchParams()
    if (view==='reports' || view==='rp') query.set('view',view)
    if (validMonth(month)) query.set('month',month)
    return path+(query.size?'?'+query:'')
  }
  const requestedMonth = params.get('month')
  const selection = reportView ? reports : upcoming
  const month = validMonth(requestedMonth) ? requestedMonth
    : selection[0]?.day.slice(0,7) || currentMonth()
  const results = selection.filter(session=>session.day.startsWith(month))
  const hasOtherMonths = !results.length && selection.length>0
  const calendarDay = !activity && isTech ? undefined : month+'-01'
  const detailLink = session => '#/session/'+session.id+'?'+new URLSearchParams({
    month, ...(reportView?{view:'reports'}:{}), ...(activity?{}:{from:'club'})
  })
  return <div className="clubLayout" data-club={club}>
    <ClubRail selected={club}/>
    <div className="clubWorkspace">
      <ClubHeading {...{club,name,description,activity,calendarDay}}/>
      {isTech && <TechXActivities options={options} selected={activity?.id} compact={Boolean(activity)}/>}
      {techTalk && <TechTalk activity={activity} sessions={sessions} now={now}
        publicView={params.get('view')} publicMonth={requestedMonth} publicUrl={url}/>}
      {(!isTech || activity) && !techTalk && <section className="clubSchedule" aria-label={reportView?'Session Reports':'Upcoming sessions'}>
        <div className="clubScheduleNav">
          {webIntro ? <div className="clubViewOptions" aria-label="Web Intro session views">
            <a href={url('schedule')} aria-current={!reportView?'page':undefined}>Upcoming</a>
            <a href={url('reports')} aria-current={reportView?'page':undefined}>Session Reports</a>
          </div> : <h2>Upcoming sessions</h2>}
          {activity?.link && <a className="clubSourceLink" href={activity.link} target="_blank" rel="noreferrer">
            Source schedule <ExternalLink size={14} aria-hidden="true"/>
          </a>}
          {!isTech && options.length>1 && <label className="clubActivityFilter">Activity
            <select value={activity?.id || ''} onChange={e=>{location.hash=(e.target.value?'/activity/'+e.target.value:'/club/'+club)+'?month='+month}}>
              <option value="">All activities</option>
              {options.map(item=><option value={item.id} key={item.id}>{item.name}</option>)}
            </select>
          </label>}
        </div>
        <MonthToolbar month={month} onChange={value=>{location.hash=url(reportView?'reports':'schedule',value).slice(1)}}/>
        {results.length ? <div className="clubSessionList">
          {results.map(session=><SessionCard key={session.id} session={session} title={titleOf(session)}
            activity={!activity && options.length>1?nameOfActivity(session):null}
            href={detailLink(session)} badge={session.status==='cancelled'?'Cancelled':session.status==='rescheduled'?'Rescheduled':reportView?'Finished':null}
            preview={reportView}/>)}
        </div> : <ScheduleEmpty title={reportView?'No session reports for this month.':'No upcoming sessions for this month.'}
          action={hasOtherMonths ? reportView?'Go to latest report':'Go to next session' : null}
          onAction={()=>{location.hash=url(reportView?'reports':'schedule').slice(1)}}/>}
      </section>}
    </div>
  </div>
}

export function SessionBack({href, label}) {
  return <a className="clubSessionBack" href={href}><ArrowLeft size={17} aria-hidden="true"/> {label}</a>
}
