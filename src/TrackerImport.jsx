import React, {useState} from 'react'
import {readTracker} from './orator-import.mjs'
import {db, today, hour} from './data'

export default function TrackerImport({usedNumbers,sessions,busy,run,refresh,reload}) {
  const [rows,setRows] = useState([])
  const [selected,setSelected] = useState([])
  const [saved,setSaved] = useState([])
  const [link,setLink] = useState('')
  const [message,setMessage] = useState('')

  function scan(file) {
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
  function publish() {
    if (!pending.length || !window.confirm('Publish '+pending.length+' sessions with student names and roles to the shared calendar?')) return
    run(async()=>{
      let count = 0
      try {
        for (const row of pending) {
          const {error} = await db.rpc('save_orator_session',{
            session_id:null, number:row.number, theme_text:row.theme, word_text:row.word,
            session_day:row.day, start_time:row.start, end_time:null, session_venue:'',
            role_rows:row.roles, session_status:'scheduled'
          })
          if (error) throw Error(row.sheet+' · '+error.message)
          count++
          setSaved(old=>[...old,row.number])
        }
      } finally {
        setMessage(count+' of '+pending.length+' selected sessions published.')
        await Promise.all([reload(),refresh()])
      }
    })
  }

  return <div className="form trackerImport">
    <h3>Import Orators Club Tracker</h3>
    <p>Download the tracker from Google Sheets using File → Download → Microsoft Excel (.xlsx). The file stays in this browser. Only selected sessions are published.</p>
    <label>Tracker file<input type="file" accept=".xlsx" disabled={busy} onChange={e=>{
      const file=e.target.files[0]
      e.target.value=''
      if (file) scan(file)
    }}/></label>
    <details><summary>Or use an existing public Google Sheet link</summary>
      <label>Google Sheet link<input type="url" value={link} disabled={busy} onChange={e=>{setLink(e.target.value);setRows([])}}/></label>
      <button disabled={busy || !link.trim()} onClick={()=>scan()}>Scan all tabs</button>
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
      <button className="primary" disabled={!pending.length || busy} onClick={publish}>Publish selected ({pending.length})</button>
      <p role="status">{message}</p>
    </>}
  </div>
}
