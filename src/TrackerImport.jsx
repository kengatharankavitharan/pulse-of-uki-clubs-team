import OratorSync from './OratorSync'
import React, {useState} from 'react'
import {readTracker} from './orator-import.mjs'
import {db, today, hour} from './data'

async function withDeadline(action) {
  const controller = new AbortController()
  let timer
  try {
    return await Promise.race([
      action(controller.signal),
      new Promise((_,reject)=>{
        timer=setTimeout(()=>{
          reject(Error('Request timed out. Check Sessions and Session Reports before retrying.'))
          controller.abort()
        },30000)
      })
    ])
  } finally {
    clearTimeout(timer)
  }
}

export default function TrackerImport({usedNumbers,sessions,busy,run,refresh,reload}) {
  const [automatic,setAutomatic]=useState(false)
  const [rows,setRows] = useState([])
  const [selected,setSelected] = useState([])
  const [saved,setSaved] = useState([])
  const [link,setLink] = useState('')
  const [message,setMessage] = useState('')

  const [confirmation,confirm] = useState(null)
  const [uncertain,setUncertain] = useState(false)
  function scan(file) {
    confirm(null)
    setRows([])
    setSelected([])
    setMessage('')
    run(async()=>{
      let input = file
      if (!input) {
        const match = link.trim().match(/^https:\/\/docs\.google\.com\/spreadsheets\/d\/([\w-]+)\//)
        if (!match) throw Error('Enter a Google Sheets link.')
        try {
          const response = await fetch('https://docs.google.com/spreadsheets/d/'+match[1]+'/export?format=xlsx',{credentials:'omit'})
          if (!response.ok) throw Error()
          input = await response.blob()
          if (input.type.includes('text/html')) throw Error()
        } catch {
          throw Error('Cannot download this tracker. Keep it private and choose a downloaded .xlsx file instead.')
        }
      }
      if (input.size>5*1024*1024) throw Error('Choose a tracker smaller than 5 MB.')
      const data = await readTracker(await input.arrayBuffer(), await import('read-excel-file'))
      setRows(data)
    })
  }

  function reason(row) {
    if (row.error) return row.error
    if (saved.includes(row.number)) return 'Published'
    if (usedNumbers.has(row.number)) return 'Already saved'
    if (sessions.some(s=>s.day===row.day && s.start.slice(0,5)===row.start)) return 'Time already booked'
    if (rows.some(s=>s!==row && s.day===row.day && s.start===row.start)) return 'Duplicate time in tracker'
    return ''
  }

  const pending = rows.filter(r=>!reason(r) && selected.includes(r.number))
  const selectionKey = pending.map(r=>r.number).join(',')
  function publish() {
    if (busy || uncertain || !pending.length || confirmation!==selectionKey) return
    confirm(null)
    run(async()=>{
      let count = 0
      let failure = ""
      try {
        for (const row of pending) {
          setMessage('Saving '+row.sheet+' · '+(count+1)+' of '+pending.length)
          const {error} = await withDeadline(signal=>db.rpc('save_orator_session',{
            session_id:null, number:row.number, theme_text:row.theme, word_text:row.word,
            session_day:row.day, start_time:row.start, end_time:null, session_venue:'',
            role_rows:row.roles, session_status:'scheduled'
          }).abortSignal(signal))
          if (error) throw Error(error.message)
          count++
          setSaved(old=>[...old,row.number])
        }
      } catch (error) {
        failure = pending[count].sheet+' · '+error.message
        setUncertain(true)
      }
      const summary = count+' of '+pending.length+' selected sessions confirmed saved.'
      setMessage(summary+' '+failure+' Refreshing calendar…')
      try {
        await withDeadline(()=>Promise.all([reload(),refresh()]))
      } catch (error) {
        failure += ' Calendar refresh failed. '+error.message
        setUncertain(true)
      }
      setMessage(summary+' '+failure)
    })
  }

  return <div className="form trackerImport">
    <div className="staffActions">
      <button type="button" disabled={busy} aria-pressed={!automatic} onClick={()=>setAutomatic(false)}>One-time import</button>
      <button type="button" disabled={busy} aria-pressed={automatic} onClick={()=>{confirm(null);setSelected([]);setRows([]);setMessage('');setAutomatic(true)}}>Auto-sync</button>
    </div>
    {automatic ? <OratorSync {...{reload,refresh}}/> : <>
    <h3>Import Orators Club Tracker</h3>
    <p>Download the tracker from Google Sheets using File → Download → Microsoft Excel (.xlsx). The file stays in this browser. Only selected sessions are published.</p>
    <label>Tracker file<input type="file" accept=".xlsx" disabled={busy || uncertain} onChange={e=>{
      const file=e.target.files[0]
      e.target.value=''
      if (file) scan(file)
    }}/></label>
    <details><summary>Or use an existing public Google Sheet link</summary>
      <label>Google Sheet link<input type="url" value={link} disabled={busy || uncertain} onChange={e=>{setLink(e.target.value);setRows([])}}/></label>
      <button disabled={busy || uncertain || !link.trim()} onClick={()=>scan()}>Scan all tabs</button>
    </details>
    {busy && <p role="status">Working…</p>}
    {!!rows.length && <>
      <h3>Review {rows.length} session tabs</h3>
      <p>Expand a session to check planned roles. Attendance, remarks, completion and substitutes are excluded. Later sheet edits do not sync automatically.</p>
      <div className="toolbar">
        <button disabled={busy} onClick={()=>setSelected(rows.filter(r=>!reason(r) && r.day>=today()).map(r=>r.number))}>Select today and later</button>
        <button disabled={busy} onClick={()=>setSelected([])}>Clear selection</button>
      </div>
      {rows.map(row=>{
        const block=reason(row)
        return <div key={row.sheet} className="trackerRow">
          <input type="checkbox" aria-label={'Publish '+row.sheet} disabled={busy || !!block}
            checked={!block && selected.includes(row.number)}
            onChange={e=>setSelected(e.target.checked ? [...selected,row.number] : selected.filter(n=>n!==row.number))}/>
          <div><strong>{row.sheet}</strong> {block && <span> · {block}</span>}
            {!row.error && <details>
              <summary>{row.day} · {hour(row.start)} · {row.theme || 'No theme'} · {row.roles.length} roles</summary>
              <p>Word of the Day · {row.word || '—'}</p>
              <ul>{row.roles.map((r,i)=><li key={i}>{r.role} · {r.name}</li>)}</ul>
            </details>}
          </div>
        </div>
      })}
      {uncertain ? <p role="alert">Refresh the page and check Sessions and Session Reports before importing again.</p>
        : confirmation===selectionKey && pending.length ? <div role="group" aria-label="Confirm publication">
          <p>Publish {pending.length} selected sessions with student names and planned roles to the shared calendar?</p>
          <div className="toolbar">
            <button type="button" className="primary" disabled={busy} onClick={publish}>Confirm publish</button>
            <button type="button" disabled={busy} onClick={()=>confirm(null)}>Cancel</button>
          </div>
        </div>
        : <button type="button" className="primary" disabled={!pending.length || busy} onClick={()=>confirm(selectionKey)}>Publish selected ({pending.length})</button>}
      <p role="status">{message}</p>
    </>}
    </>}
  </div>
}
