import React, {useEffect, useState} from 'react'
import {CalendarDays, KeyRound, LogOut, Eye, EyeOff, ArrowRight, ChevronLeft} from 'lucide-react'
import {PulseLogo} from './Pulse'
import Orators from './Orators'
import WebIntro from './WebIntro'
import TechTalk, {isTechTalk} from './TechTalk'
import TechXActivities from './TechXActivities'
import {ClubRail} from './ClubPages'
import {calendarLink} from './ClubSchedule'
import {Mark} from './ClubMotion'
import {ClubSheet} from './ClubSheet'
import {db, clubs} from './data'

async function checked(request) {
  const {data, error} = await request
  if (error) throw error
  return data
}

function Field({label, ...props}) {
  return <label>{label}<input {...props}/></label>
}

function values(form) {
  return Object.fromEntries(new FormData(form))
}

function SignIn() {
  const [visible,setVisible] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await checked(db.auth.signInWithPassword(values(event.currentTarget)))
    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }
  return <section className="panel staffLogin">
    <div className="accessStory">
      <div className="accessTop"><PulseLogo/><strong>Pulse of UKI</strong><span>Staff access</span></div>
      <div className="accessIntro">
        <div className="accessLabel">UKI · Kilinochchi</div>
        <h2>Your clubs.<br/>One <em>schedule.</em></h2>
      </div>
      <div className="accessBase">Pulse of UKI Clubs <a href="#/calendar">View calendar →</a></div>
    </div>
    <div className="accessForm">
    <a href="#/"><ChevronLeft size={15}/> Back to schedule</a>
    <div className="accessLabel">Staff portal</div>
    <h1>Welcome back</h1>
    <p>Sign in with your staff email to manage your club.</p>
    <form className="form" onSubmit={db ? submit : e=>e.preventDefault()}>
      <Field label="Email address" name="email" placeholder="Your staff email" type="email" autoComplete="username" disabled={!db} required/>
      <div>
        <label htmlFor="staffPass">Password</label>
        <div className="secretField">
          <input id="staffPass" name="password" placeholder="Your password" type={visible?'text':'password'} autoComplete={db?"current-password":"off"} defaultValue={db?undefined:"Demo only"} readOnly={!db} required/>
          <button type="button" aria-controls="staffPass" onClick={()=>setVisible(v=>!v)} aria-label={visible?'Hide password':'Show password'}>
            {visible?<EyeOff size={19}/>:<Eye size={19}/>}
          </button>
        </div>
      </div>
      <button type="submit" disabled={!db||busy}>{busy ? 'Signing in…' : 'Sign in'} <ArrowRight size={20}/></button>
      {error && <p role="alert">{error}</p>}
      {!db && <small>Preview only. Try the eye icon with the sample password.</small>}
    </form>
    <small>Need access? Contact your Student Council.</small>
    </div>
  </section>
}

function Access({directory, assignments, run, refresh, busy}) {
  const [email, setEmail] = useState('')
  const existing = directory.some(account => account.email?.toLowerCase() === email.trim().toLowerCase())
  async function grant(event) {
    event.preventDefault()
    const form = event.currentTarget
    const entry = values(form)
    if (entry.name !== undefined) entry.name = entry.name.trim()
    const person = directory.find(account => account.email?.toLowerCase() === entry.email.trim().toLowerCase())
    run(async () => {
      if (person) {
        await checked(db.from('club_managers').upsert({person:person.person, club:entry.club}, {
          onConflict:'person,club', ignoreDuplicates:true
        }))
      } else {
        if (!entry.password || entry.password.length < 8) throw Error('Enter a password with at least 8 characters.')
        const {error} = await db.functions.invoke('provision-club-staff', {body:entry})
        if (error) {
          const detail = await error.context?.json?.().catch(()=>null)
          throw Error(detail?.error || 'Account setup is unavailable. Try again after the Supabase function is deployed.')
        }
      }
      form.reset()
      setEmail('')
      await refresh()
    }, 'Club access granted.')
  }
  return <section className="panel staffWorkspace">
    <h2><KeyRound size={20}/> Assign a club president</h2>
    <form className="form" onSubmit={grant}>
      {!existing && <Field label="President name" name="name" autoComplete="off" maxLength={100} required/>}
      <Field label="President email" type="email" name="email" required list="staff-email-list" value={email} onChange={event=>setEmail(event.target.value)}/>
      {!existing && <Field label="President password" type="password" name="password" autoComplete="new-password" minLength={8} maxLength={128} required/>}
      <datalist id="staff-email-list">{directory.map(account => <option key={account.person} value={account.email}/>)}</datalist>
      <label>Club<select name="club" required defaultValue="">
        <option value="" disabled>Select a club</option>
        {clubs.map(([id, name]) => <option key={id} value={id}>{name}</option>)}

      </select></label>
      <button disabled={busy}>{existing ? 'Grant access' : 'Create president login'}</button>
    </form>
    {assignments.length > 0 && <ul className="accessList">
      {assignments.map(entry => {
        const email = directory.find(account => account.person === entry.person)?.email
        const club = clubs.find(([id]) => id === entry.club)?.[1]
        return <li key={entry.person+entry.club}>
          <div><strong>{email}</strong><small>{club}</small></div>
          <button disabled={busy} onClick={()=>run(async()=>{
            await checked(db.from('club_managers').delete().match(entry))
            await refresh()
          },'Club access removed.')}>Remove</button>
        </li>
      })}
    </ul>}
  </section>
}

export default function Staff({user, ...props}) {
  return user ? <Dashboard key={user.id} user={user} {...props}/> : <SignIn/>
}

function Dashboard({user, acts, rows, reload}) {
  const [access, setAccess] = useState(null)
  const [clubId, setClub] = useState('')
  const [activityId, setActivity] = useState('')
  const [showAccess,setShowAccess] = useState(false)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function refresh() {
    const [council, assignments] = await Promise.all([
      checked(db.rpc('is_council')),
      checked(db.from('club_managers').select('*'))
    ])
    const directory = council ? await checked(db.rpc('staff_directory')) : []
    setAccess({council, assignments, directory})
  }
  useEffect(()=>{refresh().catch(error=>setMessage(error.message))},[])

  async function run(action, success='') {
    if (busy) return
    setBusy(true)
    setMessage('')
    try {
      await action()
      setMessage(success)
    } catch (error) {
      setMessage(error.message)
    } finally {
      setBusy(false)
    }
  }
  const allowed = clubs.filter(([id]) => access?.council || access?.assignments.some(row=>row.person===user.id&&row.club===id))
  const club = allowed.find(([id])=>id===clubId) || allowed[0]
  const activities = acts.filter(row=>row.club===club?.[0])
  const tech = club?.[0]==='tech'
  const activity = activities.find(row=>row.id===activityId) || (tech ? null : activities[0])
  const orators = club?.[0]==='orators'
  const oratorsActivity = activities.find(row=>row.name==='Orators')
  const oratorsSessions = rows.filter(row=>oratorsActivity && row.activity===oratorsActivity.id)
  const webIntro = club?.[0] === 'tech' && activity?.name==='Web Intro'
  async function ensureActivity() {
    if (activity) return activity
    const base = {name:club[1], club:club[0]}
    await checked(db.from('activities').upsert(base,{onConflict:'club,name',ignoreDuplicates:true}))
    return checked(db.from('activities').select('*').match(base).single())
  }
  function selectClub(id) {
    if(id!==club?.[0]) setActivity('')
    setClub(id)
    setShowAccess(false)
  }

  return <div className="manage clubManage">
    <header className="staffHero">
      <div><small>{access?.council ? 'Student Council' : (user.user_metadata?.display_name || 'Club president')}</small><h1>Manage clubs</h1></div>
      <button type="button" disabled={busy} onClick={()=>run(()=>checked(db.auth.signOut()))}><LogOut size={16}/> Sign out</button>
    </header>
    {message && <p className="notice" role="status">{message}</p>}
    {!access && !message && <p role="status">Loading your clubs…</p>}
    {access && !club && <p>Ask Student Council to grant your club access.</p>}
    {club && <div className="clubLayout" data-club={club[0]}>
      <ClubRail items={allowed} selected={club[0]} onSelect={selectClub} accessActive={showAccess}
        onAccess={access.council?()=>setShowAccess(true):null} busy={busy}/>
      <div className="clubWorkspace">
        {showAccess && access.council ? <Access {...access} {...{run,refresh,busy}}/> : <>
          <div className="clubPageHeading clubManageHeading">
            <Mark club={club[0]}/>
            <h2>{club[1]}</h2>
            <a className="clubCalendarLink" href={calendarLink(club[0],activity?.id)}>
              <CalendarDays size={18} aria-hidden="true"/> Open calendar
            </a>
          </div>
          {tech && <TechXActivities options={activities} selected={activity?.id} onSelect={setActivity} compact={Boolean(activity)} busy={busy}/>}
          {!orators && !tech && activities.length>1 && <label className="clubActivityFilter">Activity
            <select aria-label="Activity" value={activity.id} disabled={busy} onChange={event=>setActivity(event.target.value)}>
              {activities.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}
            </select>
          </label>}
          {orators ? <Orators sessions={oratorsSessions} {...{run,reload,busy}}/>
            : webIntro ? <WebIntro activity={activity} sessions={rows.filter(row=>row.activity===activity.id)} {...{run,reload,busy}}/>
            : isTechTalk(activity) ? <TechTalk activity={activity} sessions={rows.filter(row=>row.activity===activity.id)} {...{run,reload,busy}}/>
            : !tech ? <ClubSheet key={activity?.id||club[0]} activity={activity||{name:club[1]}} {...{ensureActivity,run,reload,busy}}/> : null}
        </>}
      </div>
    </div>}
  </div>
}
