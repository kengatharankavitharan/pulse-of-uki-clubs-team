import React,{useState,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {LayoutGrid,CalendarDays,Layers3,LockKeyhole,Menu,X,ChevronLeft,ChevronRight,ArrowUpRight,UserRound} from 'lucide-react'
import {db,today,shift,dateLabel,hour,clubs,demoActs,demoSessions} from './data'
import {useClubSchedules} from './ClubSheet'
import Staff from './staff'
import {PulseLogo} from './Pulse'
import TechXActivities from './TechXActivities'
import WebIntroReports from './WebIntroReports'
import {PublicOratorRoles} from './Orators'
import {sessionEnd} from './visibility.mjs'
import {source,readSchedule} from './talk-feed.mjs'
import './style.css'
import './campus.css'
import {Mark} from './ClubMotion'
import Highlights from './Highlights'
function useRoute(){let [r,set]=useState(location.hash.slice(1)||'/');useEffect(()=>{let f=()=>set(location.hash.slice(1)||'/');window.addEventListener('hashchange',f);return()=>window.removeEventListener('hashchange',f)},[]);return r}
function OratorWord({id}) {
  const [word,setWord]=useState('')
  useEffect(()=>{
    let active=true
    db.rpc('orator_calendar_word',{session_id:id}).then(({data,error})=>{
      if(active && !error) setWord(data)
    })
    return ()=>{active=false}
  },[id])
  return word ? <p><strong>Word of the Day</strong> · {word}</p> : null
}
function App(){let route=useRoute(),[path,query='']=route.split('?'),[,page='',id]=path.split('/'),params=new URLSearchParams(query),[acts,A]=useState(db?[]:demoActs),[rows,R]=useState(db?[]:demoSessions),[user,U]=useState(null),[loading,L]=useState(!!db),[err,E]=useState(''),[menu,M]=useState(false)
async function reload(){if(!db)return;let [a,s]=await Promise.all([db.from('activities').select('*').order('name'),db.from('sessions').select('*').order('day').order('start')]);if(a.error||s.error){E((a.error||s.error).message)}else{const removedActivity='869fc63e-095e-423a-8d4e-cbd91b753572';A(a.data.filter(item=>item.id!==removedActivity && (item.id!=='0e94c04f-e17f-493b-afca-19cc14a843bd'||s.data.some(session=>session.activity===item.id))));R(s.data.filter(item=>item.activity!==removedActivity));E('')}L(false)}
useEffect(()=>{if(!db)return;let {data}=db.auth.onAuthStateChange((_,s)=>U(s?.user||null));return()=>data.subscription.unsubscribe()},[])
useEffect(()=>{reload()},[user]);useEffect(()=>{M(false);window.scrollTo(0,0)},[path])
// Keep public calendars current after background imports without resetting staff forms.
useEffect(()=>{
  if (!db || page==='manage') return
  let stopped=false, pending=false
  async function poll(){
    if (document.hidden || pending) return
    pending=true
    try {
      const result=await db.from('sessions').select('*').order('day').order('start')
      if (!stopped && !result.error) R(result.data.filter(row=>row.activity!=='869fc63e-095e-423a-8d4e-cbd91b753572'))
    } finally {pending=false}
  }
  const timer=setInterval(poll,60000)
  document.addEventListener('visibilitychange',poll)
  return ()=>{stopped=true;clearInterval(timer);document.removeEventListener('visibilitychange',poll)}
},[page,user])
const [talkFeed,setTalkFeed]=useState([]), [feedError,setFeedError]=useState(false)
useEffect(()=>{
  if(!db)return
  let stopped=false, pending=false
  const controller=new AbortController()
  async function refresh(){
    if(pending||document.hidden)return
    pending=true
    try{
      const response=await fetch(source,{credentials:'omit',cache:'no-store',signal:controller.signal})
      if(!response.ok)throw Error('Schedule unavailable')
      const items=readSchedule(await response.text())
      if(!stopped){setTalkFeed(items);setFeedError(false)}
    }catch{if(!stopped)setFeedError(true)}finally{pending=false}
  }
  refresh()
  const timer=setInterval(refresh,60000)
  document.addEventListener('visibilitychange',refresh)
  return()=>{stopped=true;controller.abort();clearInterval(timer);document.removeEventListener('visibilitychange',refresh)}
},[])
const talk=acts.find(a=>a.club==='tech'&&a.name==='Tech Talk')
const linked=talk?talkFeed.map(s=>({...s,activity:talk.id})):[]
const [clubFeed,clubFeedError]=useClubSchedules(acts.filter(a=>!(a.club==='tech'&&a.name==='Web Intro')))
linked.push(...clubFeed)
const keys=new Set(linked.map(s=>s.activity+'|'+s.external_id))
const combined=[...rows.filter(s=>!keys.has(s.activity+'|'+s.external_id)),...linked]
const [now,setNow]=useState(Date.now)
useEffect(()=>{
  const tick=()=>setNow(Date.now())
  const timer=setInterval(tick,1000)
  document.addEventListener('visibilitychange',tick)
  return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick)}
},[])
let active=combined.filter(s=>s.published&&sessionEnd(s)>now).sort((a,b)=>(a.day+a.start).localeCompare(b.day+b.start)),up=active.filter(s=>s.status!=='cancelled'&&s.status!=='completed'&&new Date(s.day+'T'+s.start+'+05:30')>=now),next=up[0],act=s=>acts.find(a=>a.id===s?.activity),clubOf=s=>act(s)?.club,clubName=c=>clubs.find(x=>x[0]===c)?.[1],eventLink=s=>'#/session/'+s.id
function listingTitle(s){
  if(act(s)?.name!=='Tech Talk')return s.title
  const number=s.external_id?.match(/^tech-talk-(\d+)$/)?.[1]
  return number?'Tech Talk · Session '+Number(number):'Tech Talk'
}
function agenda(items){return items.length?items.map(s=><a className="event" key={s.id} href={eventLink(s)}><div className={'datebox '+clubOf(s)}><small>{dateLabel(s.day,{month:'short'})}</small><b>{s.day.slice(-2)}</b></div><div className="grow"><small className={'tag '+clubOf(s)}>{clubName(clubOf(s))}{act(s)?.name!==clubName(clubOf(s)) && ' · '+act(s)?.name}</small><strong>{listingTitle(s)}</strong>{s.presenter&&<div className="speakerLine"><UserRound size={17}/><span>{s.presenter}</span></div>}<small>{s.status!=='scheduled'&&s.status+' · '}{hour(s.start)}{s.venue&&' · '+s.venue}</small></div><ChevronRight size={16}/></a>):<p className="empty">No sessions scheduled.</p>}
function tile(c){return <a className="tile" key={c[0]} href={'#/club/'+c[0]}><Mark club={c[0]}/><ArrowUpRight className="corner" size={17}/><strong>{c[1]}</strong><small>{c[2]}</small></a>}
let day=params.get('date')||today();if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||isNaN(Date.parse(day)))day=today();let cc=params.get('club')||'',aa=params.get('activity')||'',view=params.get('view')||(window.innerWidth<650?'agenda':'month')
function cal(change){let p=new URLSearchParams(params);for(let [k,v] of Object.entries(change))v?p.set(k,v):p.delete(k);location.hash='/calendar?'+p.toString()}
function grid(d,items,mini=false){let first=d.slice(0,7)+'-01',offset=(new Date(first+'T12:00Z').getUTCDay()+6)%7;return <div key={d.slice(0,7)} className={'grid '+(mini?'mini':'')} >{['Mo','Tu','We','Th','Fr','Sa','Su'].map((x,i)=><small key={'h'+i}>{x}</small>)}{Array.from({length:42},(_,i)=>{let dt=shift(first,i-offset),events=items.filter(s=>s.day===dt);return <button key={dt} aria-label={dt+' · '+events.length+' sessions'} className={(dt.slice(0,7)!==d.slice(0,7)?'muted ':'')+(dt===d?'selected ':'')+(dt===today()?'today':'')} onClick={()=>cal({date:dt,view:mini?'month':view})}>{+dt.slice(-2)}{mini?<i className={events.length?'dot':''}/>:events.slice(0,2).map(s=><span key={s.id} className={'chip '+clubOf(s)}>{hour(s.start)} {act(s)?.name}{s.presenter&&<b className="chipSpeaker">{s.presenter}</b>}</span>)}{!mini&&events.length>2&&<small>+{events.length-2} more</small>}</button>})}</div>}
function calendar(){let filtered=active.filter(s=>(!cc||clubOf(s)===cc)&&(!aa||s.activity===aa)),first=day.slice(0,7)+'-01',move=n=>cal({date:n<0?shift(first,-1).slice(0,7)+'-01':shift(first,32).slice(0,7)+'-01'});return <><h1>Calendar</h1><div className="panel"><div className="toolbar"><select aria-label="Filter club" value={cc} onChange={e=>cal({club:e.target.value,activity:''})}><option value="">All clubs</option>{clubs.map(c=><option key={c[0]} value={c[0]}>{c[1]}</option>)}</select><select aria-label="Filter activity" value={aa} onChange={e=>cal({activity:e.target.value})}><option value="">All activities</option>{acts.filter(a=>!cc||a.club===cc).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select><button onClick={()=>cal({club:'',activity:''})}>Reset</button></div><div className="toolbar"><h2>{dateLabel(day,{month:'long',year:'numeric'})}</h2><button aria-label="Previous month" onClick={()=>move(-1)}><ChevronLeft/></button><button onClick={()=>cal({date:today()})}>Today</button><button aria-label="Next month" onClick={()=>move(1)}><ChevronRight/></button><select aria-label="Calendar view" value={view} onChange={e=>cal({view:e.target.value})}><option value="month">Month</option><option value="agenda">Agenda</option></select></div>{view==='month'&&grid(day,filtered)}<h3>{view==='month'?dateLabel(day,{weekday:'long',month:'long',day:'numeric'}):'Monthly agenda'}</h3>{agenda(filtered.filter(s=>view==='month'?s.day===day:s.day.startsWith(day.slice(0,7))))}</div></>}
const weekStart=today(),weekEnd=shift(weekStart,6)
function home(){return <><div className="intro"><div><div className="eyebrow">UKI · KILINOCHCHI</div><h1>Club schedule</h1></div><span className="datestamp"><CalendarDays size={16}/>{dateLabel(today(),{weekday:'short',day:'numeric',month:'short',year:'numeric'})}</span></div>
<Highlights today={weekStart} items={active} title={listingTitle} club={s=>clubName(clubOf(s))}
  activity={s=>act(s)?.name} link={eventLink} next={next}/>
<div className="heading"><h2>Explore clubs</h2><a href="#/clubs">All clubs</a></div><div className="tiles">{clubs.map(tile)}</div><div className="columns"><section><div className="heading"><h2>Next 7 days</h2><a href="#/calendar">View calendar <ChevronRight size={15}/></a></div>{agenda(active.filter(s=>s.day>=weekStart&&s.day<=weekEnd))}</section><section className="calpanel"><div className="heading"><h3>{dateLabel(today(),{month:'long',year:'numeric'})}</h3><a href="#/calendar" aria-label="Open calendar"><CalendarDays size={19}/></a></div>{grid(today(),active,true)}</section></div></>}
function clubPage() {
  const activity = page==='activity' ? acts.find(item=>item.id===id) : null
  const club = page==='club' ? id : activity?.club
  if (!clubName(club)) return <p>Club or activity unavailable.</p>
  const options = acts.filter(item=>item.club===club)
  const webIntro = club==='tech' && activity?.name==='Web Intro'
  const reports = webIntro && params.get('view')==='reports'
  const activityLink = '#/activity/'+activity?.id
  const reportMonth = params.get('month') || ''
  const webIntroCalendar = '#/calendar?' + new URLSearchParams({club:'tech', activity:activity?.id || '', view:'agenda'})

  return <>
    <a href={activity?'#/club/'+club:'#/clubs'}>{activity?clubName(club):'Clubs'}</a>
    <div className="clubTitle"><Mark club={club}/><h1>{activity?.name||clubName(club)}</h1></div>
    {page==='club' && club==='tech' ? <TechXActivities options={options}/> : <>
      {page==='club' && <div className="toolbar">{options.map(item=><a className="button" key={item.id} href={'#/activity/'+item.id}>{item.name}</a>)}</div>}
      {activity?.link && <a className="button" href={activity.link} target="_blank" rel="noreferrer">Open {activity.name} schedule</a>}
      {webIntro && <div className="webIntroViews" role="navigation" aria-label="Web Intro views">
        <a className="button" aria-current={!reports?'page':undefined} href={activityLink}>Upcoming sessions</a>
        <a className="button" aria-current={reports?'page':undefined} href={activityLink+'?view=reports'}>Session Reports</a>
        <a className="button" href={webIntroCalendar}>Open calendar</a>
      </div>}
      {reports ? <section className="panel">
        <h2>Session Reports</h2>
        <WebIntroReports sessions={rows.filter(session=>session.published && session.activity===activity.id)} now={now}
          month={reportMonth}
          onMonthChange={month=>{location.hash=activityLink.slice(1)+'?'+new URLSearchParams({view:'reports',month})}}
          reportLink={session=>eventLink(session)+'?'+new URLSearchParams({view:'report',month:session.day.slice(0,7)})}/>
      </section> : <>
        <h2>Upcoming sessions</h2>
        {agenda(active.filter(session=>session.day>=today() && clubOf(session)===club && (!activity||session.activity===activity.id)))}
      </>}
    </>}
  </>
}
function content(){if(loading)return <p>Loading schedule…</p>;if(err)return <div role="alert">{err} <button onClick={reload}>Retry</button></div>;if(!page)return home();if(page==='calendar')return calendar();if(page==='manage')return <Staff {...{user,acts,rows,reload}}/>;if(page==='clubs')return <><h1>Clubs</h1><div className="tiles">{clubs.map(tile)}</div></>;if(page==='club'||page==='activity')return clubPage()
if(page==='session'){
  const isWebIntro = session => clubOf(session)==='tech' && act(session)?.name==='Web Intro'
  const matches = session => session.id===id || (isWebIntro(session) && /^sheet-web-intro-\d+$/.test(id) && session.external_id===id.slice(6))
  const s = active.find(matches) || rows.find(session=>session.published && isWebIntro(session) && matches(session))
  if(s){
    const archived = isWebIntro(s) && sessionEnd(s)<=now
    const backToReports = isWebIntro(s) && (archived || params.get('view')==='report')
    const month = params.get('month') || s.day.slice(0,7)
    const reportBack = '#/activity/'+s.activity+'?'+new URLSearchParams({view:'reports',month})
    const status = archived && s.status!=='cancelled' ? 'ended' : s.status
    const details = [
      ['Date',dateLabel(s.day,{weekday:'long',year:'numeric',month:'long',day:'numeric'})],
      ['Time',hour(s.start)+(s.finish?' – '+hour(s.finish):'')+' (Sri Lanka)'],
      ['Venue',s.venue],['Presenters',s.presenter]
    ]
    return <section className="panel detail">
      <Mark club={clubOf(s)}/>
      <p>
        {backToReports ? <a className="webIntroReportBack" href={reportBack}>Back to session reports</a>
          : <><a href={'#/club/'+clubOf(s)}>{clubName(clubOf(s))}</a>{act(s)?.name!==clubName(clubOf(s)) && <> / <a href={'#/activity/'+s.activity}>{act(s)?.name}</a></>}</>}
      </p>
      <h1>{s.title}</h1><p className={'status '+status}>{status}</p>
      <dl>{details.filter(([,value])=>value).map(([label,value])=><React.Fragment key={label}><dt>{label}</dt><dd>{value}</dd></React.Fragment>)}</dl>
      {db&&clubOf(s)==='orators'&&s.status!=='cancelled'&&<React.Fragment key={s.id+'-'+Math.floor(now/60000)}><OratorWord id={s.id}/><PublicOratorRoles id={s.id}/></React.Fragment>}
    </section>
  }
}
return <p>Page unavailable. <a href="#/">Return home</a></p>}

return <><header><div className="brandGroup"><a className="schoolLink" href="https://uki.life/" aria-label="UKI Technology School" target="_blank" rel="noreferrer"><img width="62" height="44" alt="UKI" src="/uki-logo.png"/></a><a className="brand" href="#/"><PulseLogo/><strong>Pulse of UKI Clubs</strong></a></div><button className="mobile" aria-expanded={menu} aria-label="Toggle menu" onClick={()=>M(!menu)}>{menu?<X/>:<Menu/>}</button><nav onClick={()=>M(false)} className={menu?'open':''}>{[['','Home',LayoutGrid],['calendar','Calendar',CalendarDays],['clubs','Clubs',Layers3]].map(([key,name,Icon])=><a className={(page===key||(key==='clubs'&&['activity','club'].includes(page)))?'active':''} key={key} href={'#/'+key}><Icon size={16}/>{name}</a>)}</nav><a className="staff" aria-label={user?'Manage':'Staff sign in'} href="#/manage"><LockKeyhole size={15}/><span>{user?'Manage':'Staff sign in'}</span></a></header><main key={path} className={page==="manage" && !user ? "accessPage" : ""}>{clubFeedError&&<p role="status" className="notice">A club schedule could not refresh. Retrying automatically.</p>}{feedError&&<p role="status" className="notice">Tech Talk updates are temporarily unavailable. Retrying automatically.</p>}{content()}</main><footer><strong>Pulse of UKI Clubs</strong>{!db&&<span>Demo schedule</span>}</footer></>}
createRoot(document.getElementById('root')).render(<App/>)
