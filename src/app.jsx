import React,{useState,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {LayoutGrid,CalendarDays,Layers3,LockKeyhole,Menu,X,MapPin,Clock3,CodeXml,Mic,Clapperboard,Leaf,ChevronLeft,ChevronRight,ArrowUpRight,Radio,UserRound} from 'lucide-react'
import {db,today,shift,dateLabel,hour,clubs,demoActs,demoSessions} from './data'
import {useClubSchedules} from './ClubSheet'
import Staff from './staff'
import {sessionEnd} from './visibility.mjs'
import {monthlyTabs,sheetUrl,readWeb} from './web-feed.mjs'
import {source,readSchedule} from './talk-feed.mjs'
import './style.css'
const icons=[CodeXml,Mic,Clapperboard,Leaf]
function Mark({club}){let i=clubs.findIndex(c=>c[0]===club),Icon=icons[i]||Layers3;return <span className={'mark '+club}><Icon size={21}/></span>}
function useRoute(){let [r,set]=useState(location.hash.slice(1)||'/');useEffect(()=>{let f=()=>set(location.hash.slice(1)||'/');window.addEventListener('hashchange',f);return()=>window.removeEventListener('hashchange',f)},[]);return r}
function App(){let route=useRoute(),[path,query='']=route.split('?'),[,page='',id]=path.split('/'),params=new URLSearchParams(query),[acts,A]=useState(db?[]:demoActs),[rows,R]=useState(db?[]:demoSessions),[user,U]=useState(null),[loading,L]=useState(!!db),[err,E]=useState(''),[menu,M]=useState(false)
async function reload(){if(!db)return;let [a,s]=await Promise.all([db.from('activities').select('*').order('name'),db.from('sessions').select('*').order('day').order('start')]);if(a.error||s.error){E((a.error||s.error).message)}else{const removedActivity='869fc63e-095e-423a-8d4e-cbd91b753572';A(a.data.filter(item=>item.id!==removedActivity));R(s.data.filter(item=>item.activity!==removedActivity));E('')}L(false)}
useEffect(()=>{if(!db)return;let {data}=db.auth.onAuthStateChange((_,s)=>U(s?.user||null));return()=>data.subscription.unsubscribe()},[])
useEffect(()=>{reload()},[user]);useEffect(()=>{M(false);window.scrollTo(0,0)},[path])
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
const [webTabs,setWebTabs]=useState({}),[webError,setWebError]=useState(false)
useEffect(()=>{
  if(!db)return
  const controller=new AbortController()
  let pending=false
  async function refresh(){
    if(pending||document.hidden)return
    pending=true
    const results=await Promise.allSettled(monthlyTabs.map(async gid=>{
      const response=await fetch(sheetUrl(gid),{credentials:'omit',cache:'no-store',signal:controller.signal})
      if(!response.ok)throw Error('Monthly schedule unavailable')
      return [gid,readWeb(await response.text())]
    }))
    pending=false
    if(controller.signal.aborted)return
    setWebTabs(previous=>({...previous,...Object.fromEntries(results.filter(r=>r.status==='fulfilled').map(r=>r.value))}))
    setWebError(results.some(r=>r.status==='rejected'))
  }
  refresh()
  const timer=setInterval(refresh,60000)
  document.addEventListener('visibilitychange',refresh)
  return()=>{controller.abort();clearInterval(timer);document.removeEventListener('visibilitychange',refresh)}
},[])
const talk=acts.find(a=>a.club==='tech'&&a.name==='Tech Talk')
const linked=talk?talkFeed.map(s=>({...s,activity:talk.id})):[]
const web=acts.find(a=>a.club==='tech'&&a.name==='Web Intro')
if(web){
  const unique=new Map(Object.values(webTabs).flat().map(s=>[s.external_id,s]))
  for(const session of unique.values())linked.push({...session,activity:web.id})
}
const [clubFeed,clubFeedError]=useClubSchedules(acts)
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
let active=combined.filter(s=>s.published&&sessionEnd(s)>now).sort((a,b)=>(a.day+a.start).localeCompare(b.day+b.start)),up=active.filter(s=>s.status!=='cancelled'&&new Date(s.day+'T'+s.start+'+05:30')>=now),next=up[0],act=s=>acts.find(a=>a.id===s?.activity),clubOf=s=>act(s)?.club,clubName=c=>clubs.find(x=>x[0]===c)?.[1],eventLink=s=>'#/session/'+s.id
function listingTitle(s){
  if(act(s)?.name!=='Tech Talk')return s.title
  const number=s.external_id?.match(/^tech-talk-(\d+)$/)?.[1]
  return number?'Tech Talk · Session '+Number(number):'Tech Talk'
}
function agenda(items){return items.length?items.map(s=><a className="event" key={s.id} href={eventLink(s)}><div className="datebox"><small>{dateLabel(s.day,{month:'short'})}</small><b>{s.day.slice(-2)}</b></div><div className="grow"><small className={'tag '+clubOf(s)}>{clubName(clubOf(s))} · {act(s)?.name}</small><strong>{listingTitle(s)}</strong>{s.presenter&&<div className="speakerLine"><UserRound size={17}/><span>{s.presenter}</span></div>}<small>{s.status!=='scheduled'&&s.status+' · '}{hour(s.start)}{s.venue&&' · '+s.venue}</small></div><ChevronRight size={16}/></a>):<p className="empty">No sessions scheduled.</p>}
function tile(c){return <a className="tile" key={c[0]} href={'#/club/'+c[0]}><Mark club={c[0]}/><ArrowUpRight className="corner" size={17}/><strong>{c[1]}</strong><small>{c[2]}</small></a>}
let day=params.get('date')||today();if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||isNaN(Date.parse(day)))day=today();let cc=params.get('club')||'',aa=params.get('activity')||'',view=params.get('view')||(window.innerWidth<650?'agenda':'month')
function cal(change){let p=new URLSearchParams(params);for(let [k,v] of Object.entries(change))v?p.set(k,v):p.delete(k);location.hash='/calendar?'+p.toString()}
function grid(d,items,mini=false){let first=d.slice(0,7)+'-01',offset=(new Date(first+'T12:00Z').getUTCDay()+6)%7;return <div className={'grid '+(mini?'mini':'')} >{['M','T','W','T','F','S','S'].map((x,i)=><small key={'h'+i}>{x}</small>)}{Array.from({length:42},(_,i)=>{let dt=shift(first,i-offset),events=items.filter(s=>s.day===dt);return <button key={dt} aria-label={dt+' · '+events.length+' sessions'} className={(dt.slice(0,7)!==d.slice(0,7)?'muted ':'')+(dt===d?'selected ':'')+(dt===today()?'today':'')} onClick={()=>cal({date:dt})}>{+dt.slice(-2)}{mini?<i className={events.length?'dot':''}/>:events.slice(0,2).map(s=><span key={s.id} className={'chip '+clubOf(s)}>{hour(s.start)} {act(s)?.name}{s.presenter&&<b className="chipSpeaker">{s.presenter}</b>}</span>)}{!mini&&events.length>2&&<small>+{events.length-2} more</small>}</button>})}</div>}
function calendar(){let filtered=active.filter(s=>(!cc||clubOf(s)===cc)&&(!aa||s.activity===aa)),first=day.slice(0,7)+'-01',move=n=>cal({date:n<0?shift(first,-1).slice(0,7)+'-01':shift(first,32).slice(0,7)+'-01'});return <><h1>Calendar</h1><div className="panel"><div className="toolbar"><select aria-label="Filter club" value={cc} onChange={e=>cal({club:e.target.value,activity:''})}><option value="">All clubs</option>{clubs.map(c=><option key={c[0]} value={c[0]}>{c[1]}</option>)}</select><select aria-label="Filter activity" value={aa} onChange={e=>cal({activity:e.target.value})}><option value="">All activities</option>{acts.filter(a=>!cc||a.club===cc).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select><button onClick={()=>cal({club:'',activity:''})}>Reset</button></div><div className="toolbar"><h2>{dateLabel(day,{month:'long',year:'numeric'})}</h2><button aria-label="Previous month" onClick={()=>move(-1)}><ChevronLeft/></button><button onClick={()=>cal({date:today()})}>Today</button><button aria-label="Next month" onClick={()=>move(1)}><ChevronRight/></button><select aria-label="Calendar view" value={view} onChange={e=>cal({view:e.target.value})}><option value="month">Month</option><option value="agenda">Agenda</option></select></div>{view==='month'&&grid(day,filtered)}<h3>{view==='month'?dateLabel(day,{weekday:'long',month:'long',day:'numeric'}):'Monthly agenda'}</h3>{agenda(filtered.filter(s=>view==='month'?s.day===day:s.day.startsWith(day.slice(0,7))))}</div></>}
let weekStart=shift(today(),-((new Date(today()+'T12:00Z').getUTCDay()+6)%7)),weekEnd=shift(weekStart,6)
function home(){return <><div className="intro"><div><div className="eyebrow">UKI KILINOCHCHI</div><h1>Club's schedule</h1></div><span className="datestamp"><CalendarDays size={16}/>{dateLabel(today(),{weekday:'short',day:'numeric',month:'short',year:'numeric'})}</span></div><section className="hero"><div className="signalArt" aria-hidden="true"><svg viewBox="0 0 420 220"><g fill="none" stroke="currentColor" strokeLinejoin="round">{[0,1,2,3,4,5,6,7].map(i=><path key={i} transform={'translate('+(-i*3)+' '+(i*6)+')'} opacity={1-i*.105} strokeWidth={i?1.3:3.5} d="M0 108h78l15-12 20 22 37-84 35 139 37-98 23 33h175"/>)}</g></svg></div><div className="herobody"><div className="eyebrow lime"><Radio size={16}/> NEXT AT UKI</div>{next?<><p>{clubName(clubOf(next))} <span>/</span> {act(next)?.name}</p><h2>{listingTitle(next)}</h2>{next.presenter&&<div className="speakerLine heroSpeaker"><UserRound size={20}/><span>{next.presenter}</span></div>}<div className="meta"><span><CalendarDays/>{dateLabel(next.day,{weekday:'short',day:'numeric',month:'short'})}</span><span><Clock3/>{hour(next.start)}</span>{next.venue&&<span><MapPin/>{next.venue}</span>}</div><a className="heroBtn" href={eventLink(next)}>View session</a></>:<h2>No upcoming sessions</h2>}</div></section><div className="columns"><section><div className="heading"><h2>This week</h2><a href="#/calendar">View calendar</a></div>{agenda(active.filter(s=>s.day>=weekStart&&s.day<=weekEnd))}</section><section className="calpanel"><div className="heading"><h3>{dateLabel(today(),{month:'long',year:'numeric'})}</h3><CalendarDays size={18}/></div>{grid(today(),active,true)}</section></div><div className="heading"><h2>Explore clubs</h2><a href="#/clubs">All clubs</a></div><div className="tiles">{clubs.map(tile)}</div></>}
function content(){if(loading)return <p>Loading schedule…</p>;if(err)return <div role="alert">{err} <button onClick={reload}>Retry</button></div>;if(!page)return home();if(page==='calendar')return calendar();if(page==='manage')return <Staff {...{user,acts,rows,reload}}/>;if(page==='clubs')return <><h1>Clubs</h1><div className="tiles">{clubs.map(tile)}</div></>;if(page==='club'||page==='activity'){let a=acts.find(x=>x.id===id),c=page==='club'?id:a?.club;if(!clubName(c))return <p>Club or activity unavailable.</p>;return <><a href="#/clubs">Clubs</a><h1>{page==='club'?clubName(c):a.name}</h1>{page==='club'?<div className="toolbar">{acts.filter(x=>x.club===c).map(x=><a className="button" key={x.id} href={'#/activity/'+x.id}>{x.name}</a>)}</div>:a.link&&<a className="button" href={a.link} target="_blank" rel="noreferrer">Open {a.name} schedule</a>}<h2>Upcoming sessions</h2>{agenda(active.filter(s=>s.day>=today()&&clubOf(s)===c&&(page==='club'||s.activity===id)))}</>}
let s=active.find(s=>s.id===id);if(page==='session'&&s)return <section className="panel detail"><Mark club={clubOf(s)}/><p><a href={'#/club/'+clubOf(s)}>{clubName(clubOf(s))}</a> / <a href={'#/activity/'+s.activity}>{act(s)?.name}</a></p><h1>{s.title}</h1><p className="status">{s.status}</p><dl>{[['Date',dateLabel(s.day,{weekday:'long',year:'numeric',month:'long',day:'numeric'})],['Time',hour(s.start)+(s.finish?' – '+hour(s.finish):'')+' (Sri Lanka)'],['Venue',s.venue],['Presenters',s.presenter]].filter(x=>x[1]).map(([k,v])=><React.Fragment key={k}><dt>{k}</dt><dd>{v}</dd></React.Fragment>)}</dl></section>;return <p>Page unavailable. <a href="#/">Return home</a></p>}
return <><header><a className="brand" href="#/"><img src="/pulse.svg" alt="" width="43" height="43"/><strong>Pulse of Uki Club's</strong></a><button className="mobile" aria-label="Toggle menu" onClick={()=>M(!menu)}>{menu?<X/>:<Menu/>}</button><nav className={menu?'open':''}>{[['','Home',LayoutGrid],['calendar','Calendar',CalendarDays],['clubs','Clubs',Layers3]].map(([key,name,Icon])=><a className={(page===key||(key==='clubs'&&['activity','club'].includes(page)))?'active':''} key={key} href={'#/'+key}><Icon size={16}/>{name}</a>)}</nav><a className="staff" href="#/manage"><LockKeyhole size={15}/>{user?'Manage':'Staff sign in'}</a></header><main>{clubFeedError&&<p role="status" className="notice">A club schedule could not refresh. Retrying automatically.</p>}{webError&&<p role="status" className="notice">Some Web Intro schedules could not refresh. Retrying automatically.</p>}{feedError&&<p role="status" className="notice">Tech Talk updates are temporarily unavailable. Retrying automatically.</p>}{content()}</main><footer><strong>Pulse of Uki Club's</strong>{!db&&<span>Demo schedule</span>}</footer></>}
createRoot(document.getElementById('root')).render(<App/>)
