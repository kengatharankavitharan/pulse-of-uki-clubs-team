import React,{useState,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {LayoutGrid,CalendarDays,Layers3,LockKeyhole,Menu,X,ChevronLeft,ChevronRight,UserRound} from 'lucide-react'
import {db,today,shift,dateLabel,hour,clubs,demoActs,demoSessions} from './data'
import {useClubSchedules} from './ClubSheet'
import Staff from './staff'
import {PulseLogo} from './Pulse'
import {ClubCards, ClubPage, ClubsDirectory, SessionBack} from './ClubPages'
import {calendarLink, validMonth} from './ClubSchedule'
import {PublicOratorRoles} from './Orators'
import {sessionEnd} from './visibility.mjs'
import {TechTalkDetails, isTechTalk, isRePresentation} from './TechTalk'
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
const talk=acts.find(isTechTalk)
const [linked,clubFeedError]=useClubSchedules(acts.filter(a=>!isTechTalk(a)&&!(a.club==='tech'&&a.name==='Web Intro')))
const keys=new Set(linked.map(s=>s.activity+'|'+s.external_id))
const combined=[...rows.filter(s=>!keys.has(s.activity+'|'+s.external_id)),...linked]
const [now,setNow]=useState(Date.now)
useEffect(()=>{
  const tick=()=>setNow(Date.now())
  const timer=setInterval(tick,1000)
  document.addEventListener('visibilitychange',tick)
  return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick)}
},[])
let active=combined.filter(s=>s.published&&sessionEnd(s)>now&&!(s.activity===talk?.id&&s.status==='cancelled')).sort((a,b)=>(a.day+a.start).localeCompare(b.day+b.start)),up=active.filter(s=>s.status!=='cancelled'&&s.status!=='completed'&&new Date(s.day+'T'+s.start+'+05:30')>=now),next=up[0],act=s=>acts.find(a=>a.id===s?.activity),clubOf=s=>act(s)?.club,clubName=c=>clubs.find(x=>x[0]===c)?.[1],eventLink=s=>'#/session/'+s.id
function listingTitle(s){
  if(act(s)?.name!=='Tech Talk')return s.title
  if(isRePresentation(s))return 'Tech Talk · Re-presentation'
  const number=s.external_id?.match(/^tech-talk-(\d+)$/)?.[1]
  return number?'Tech Talk · Session '+Number(number):'Tech Talk'
}
function agenda(items){return items.length?items.map(s=><a className="event" key={s.id} href={eventLink(s)}><div className={'datebox '+clubOf(s)}><small>{dateLabel(s.day,{month:'short'})}</small><b>{s.day.slice(-2)}</b></div><div className="grow"><small className={'tag '+clubOf(s)}>{clubName(clubOf(s))}{act(s)?.name!==clubName(clubOf(s)) && ' · '+act(s)?.name}</small><strong>{listingTitle(s)}</strong>{s.presenter&&<div className="speakerLine"><UserRound size={17}/><span>{s.presenter}</span></div>}<small>{s.status!=='scheduled'&&s.status+' · '}{hour(s.start)}{s.venue&&' · '+s.venue}</small></div><ChevronRight size={16}/></a>):<p className="empty">No sessions scheduled.</p>}
const nextByClub = new Map()
for (const session of active) {
  const club = clubOf(session)
  if (club && session.status!=='cancelled' && !nextByClub.has(club)) nextByClub.set(club,session)
}
const directory = {nextByClub,titleOf:listingTitle}
let day=params.get('date')||today();if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||isNaN(Date.parse(day)))day=today();let cc=params.get('club')||'',aa=params.get('activity')||'',view=params.get('view')||(window.innerWidth<650?'agenda':'month')
function cal(change){let p=new URLSearchParams(params);for(let [k,v] of Object.entries(change))v?p.set(k,v):p.delete(k);location.hash='/calendar?'+p.toString()}
function grid(d,items,mini=false){let first=d.slice(0,7)+'-01',offset=(new Date(first+'T12:00Z').getUTCDay()+6)%7;return <div key={d.slice(0,7)} className={'grid '+(mini?'mini':'')} >{['Mo','Tu','We','Th','Fr','Sa','Su'].map((x,i)=><small key={'h'+i}>{x}</small>)}{Array.from({length:42},(_,i)=>{let dt=shift(first,i-offset),events=items.filter(s=>s.day===dt);return <button key={dt} aria-label={dt+' · '+events.length+' sessions'} className={(dt.slice(0,7)!==d.slice(0,7)?'muted ':'')+(dt===d?'selected ':'')+(dt===today()?'today':'')} onClick={()=>cal({date:dt,view:mini?'month':view})}>{+dt.slice(-2)}{mini?<i className={events.length?'dot':''}/>:events.slice(0,2).map(s=><span key={s.id} className={'chip '+clubOf(s)}>{hour(s.start)} {isRePresentation(s)?'Tech Talk · RP':act(s)?.name}{s.presenter&&<b className="chipSpeaker">{s.presenter}</b>}</span>)}{!mini&&events.length>2&&<small>+{events.length-2} more</small>}</button>})}</div>}
function calendar(){let filtered=active.filter(s=>(!cc||clubOf(s)===cc)&&(!aa||s.activity===aa)),first=day.slice(0,7)+'-01',move=n=>cal({date:n<0?shift(first,-1).slice(0,7)+'-01':shift(first,32).slice(0,7)+'-01'});return <><h1>Calendar</h1><div className="panel"><div className="toolbar"><select aria-label="Filter club" value={cc} onChange={e=>cal({club:e.target.value,activity:''})}><option value="">All clubs</option>{clubs.map(c=><option key={c[0]} value={c[0]}>{c[1]}</option>)}</select><select aria-label="Filter activity" value={aa} onChange={e=>cal({activity:e.target.value})}><option value="">All activities</option>{acts.filter(a=>!cc||a.club===cc).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select><button onClick={()=>cal({club:'',activity:''})}>Reset</button></div><div className="toolbar"><h2>{dateLabel(day,{month:'long',year:'numeric'})}</h2><button aria-label="Previous month" onClick={()=>move(-1)}><ChevronLeft/></button><button onClick={()=>cal({date:today()})}>Today</button><button aria-label="Next month" onClick={()=>move(1)}><ChevronRight/></button><select aria-label="Calendar view" value={view} onChange={e=>cal({view:e.target.value})}><option value="month">Month</option><option value="agenda">Agenda</option></select></div>{view==='month'&&grid(day,filtered)}<h3>{view==='month'?dateLabel(day,{weekday:'long',month:'long',day:'numeric'}):'Monthly agenda'}</h3>{agenda(filtered.filter(s=>view==='month'?s.day===day:s.day.startsWith(day.slice(0,7))))}</div></>}
const weekStart=today(),weekEnd=shift(weekStart,6)
function home(){return <><div className="intro"><div><div className="eyebrow">UKI · KILINOCHCHI</div><h1>Club schedule</h1></div><span className="datestamp"><CalendarDays size={16}/>{dateLabel(today(),{weekday:'short',day:'numeric',month:'short',year:'numeric'})}</span></div>
<Highlights today={weekStart} items={active} title={listingTitle} club={s=>clubName(clubOf(s))}
  activity={s=>act(s)?.name} link={eventLink} next={next}/>
<div className="heading"><h2>Explore clubs</h2><a href="#/clubs">All clubs</a></div><ClubCards {...directory}/><div className="columns"><section><div className="heading"><h2>Next 7 days</h2><a href="#/calendar">View calendar <ChevronRight size={15}/></a></div>{agenda(active.filter(s=>s.day>=weekStart&&s.day<=weekEnd))}</section><section className="calpanel"><div className="heading"><h3>{dateLabel(today(),{month:'long',year:'numeric'})}</h3><a href="#/calendar" aria-label="Open calendar"><CalendarDays size={19}/></a></div>{grid(today(),active,true)}</section></div></>}
function clubPage() {
  const activity = page==='activity' ? acts.find(item=>item.id===id) : null
  const club = page==='club' ? id : activity?.club
  if (!clubName(club)) return <p>Club or activity unavailable.</p>
  const options = acts.filter(item=>item.club===club)
  const sessions = combined.filter(session=>session.published && clubOf(session)===club && (!activity || session.activity===activity.id))
  return <ClubPage {...{club,activity,options,sessions,now,params}} titleOf={listingTitle} nameOfActivity={session=>act(session)?.name}/>
}
function content(){
  if(loading)return <p>Loading schedule…</p>
  if(err)return <div role="alert">{err} <button onClick={reload}>Retry</button></div>
  if(!page)return home()
  if(page==='calendar')return calendar()
  if(page==='manage')return <Staff {...{user,acts,rows,reload}}/>
  if(page==='clubs')return <ClubsDirectory {...directory}/>
  if(page==='club'||page==='activity')return clubPage()

  if(page==='session'){
    const matches = session => session.id===id
      || (/^sheet-tech-talk-\d+$/.test(id) && isTechTalk(act(session)) && session.external_id===id.slice(6))
      || (/^sheet-web-intro-\d+$/.test(id) && clubOf(session)==='tech' && act(session)?.name==='Web Intro'
        && session.external_id===id.slice(6))
    const session = active.find(matches) || combined.find(session=>session.published && matches(session)
      && (isTechTalk(act(session))&&session.status!=='cancelled' || clubOf(session)==='tech'&&act(session)?.name==='Web Intro'))
    if(session){
      const club=clubOf(session), activity=act(session)
      const ended = sessionEnd(session)<=now
      const status=session.status==='cancelled'?'cancelled':ended?'finished':session.status
      const contextView=params.get('view')
      const contextMonth=params.get('month')
      const backQuery=new URLSearchParams()
      if (contextView==='reports' || contextView==='rp') backQuery.set('view',contextView)
      if (validMonth(contextMonth)) backQuery.set('month',contextMonth)
      if (ended && !backQuery.has('view')) {
        backQuery.set('view','reports')
        backQuery.set('month',session.day.slice(0,7))
      }
      const clubBack = !activity || params.get('from')==='club'
      const backPath = clubBack ? '#/club/'+club : '#/activity/'+session.activity
      const backLabel=backQuery.get('view')==='reports'?'Back to session reports'
        : backQuery.get('view')==='rp'?'Back to re-presentations':'Back to '+(clubBack?clubName(club):activity.name)
      const fields=[
        ['Date',dateLabel(session.day,{weekday:'long',year:'numeric',month:'long',day:'numeric'})],
        ['Time',hour(session.start)+(session.finish?' – '+hour(session.finish):'')+' (Sri Lanka)'],
        ['Venue',session.venue],['Presenters',session.presenter]
      ]
      return <section className="panel detail clubDetail" data-club={club}>
        <SessionBack href={backPath+(backQuery.size?'?'+backQuery:'')} label={backLabel}/>
        <div className="clubDetailHeading">
          <Mark club={club}/>
          <div>
            <span>{clubName(club)}{activity?.name!==clubName(club)&&activity?.name?' / '+activity.name:''}</span>
            <h1>{session.title}</h1>
          </div>
          <span className={'status '+status}>{status}</span>
        </div>
        {!ended && status!=='cancelled' && <a className="clubCalendarLink" href={calendarLink(club,session.activity,session.day)}>
          <CalendarDays size={18} aria-hidden="true"/> Open calendar
        </a>}
        <dl>{fields.filter(([,value])=>value).map(([key,value])=><React.Fragment key={key}>
          <dt>{key}</dt><dd>{value}</dd>
        </React.Fragment>)}</dl>
        {db&&club==='orators'&&session.status!=='cancelled'&&<React.Fragment key={session.id+'-'+Math.floor(now/60000)}>
          <OratorWord id={session.id}/><PublicOratorRoles id={session.id}/>
        </React.Fragment>}
        {isTechTalk(activity)&&<TechTalkDetails key={session.id} session={session} now={now}/>}
      </section>
    }
  }
  return <p>Page unavailable. <a href="#/">Return home</a></p>
}
return <><header><div className="brandGroup"><a className="schoolLink" href="https://uki.life/" aria-label="UKI Technology School" target="_blank" rel="noreferrer"><img width="62" height="44" alt="UKI" src="/uki-logo.png"/></a><a className="brand" href="#/"><PulseLogo/><strong>Pulse of UKI Clubs</strong></a></div><button className="mobile" aria-expanded={menu} aria-label="Toggle menu" onClick={()=>M(!menu)}>{menu?<X/>:<Menu/>}</button><nav onClick={()=>M(false)} className={menu?'open':''}>{[['','Home',LayoutGrid],['calendar','Calendar',CalendarDays],['clubs','Clubs',Layers3]].map(([key,name,Icon])=><a className={(page===key||(key==='clubs'&&['activity','club'].includes(page)))?'active':''} key={key} href={'#/'+key}><Icon size={16}/>{name}</a>)}</nav><a className="staff" aria-label={user?'Manage':'Staff sign in'} href="#/manage"><LockKeyhole size={15}/><span>{user?'Manage':'Staff sign in'}</span></a></header><main key={path} className={page==="manage" && !user ? "accessPage" : ""}>{clubFeedError&&<p role="status" className="notice">A club schedule could not refresh. Retrying automatically.</p>}{content()}</main><footer><strong>Pulse of UKI Clubs</strong>{!db&&<span>Demo schedule</span>}</footer></>}
createRoot(document.getElementById('root')).render(<App/>)
