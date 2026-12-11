import manifest from './orator-manifest.json?raw'
import React,{useState,useEffect} from 'react'
import {db} from './data'
import parser from './orator-import.mjs?raw'
import worker from './orator-worker.gs?raw'

export default function OratorSync({reload,refresh}) {
  const [source,setSource]=useState(null)
  const [link,setLink]=useState('')
  const [script,setScript]=useState('')
  const [message,setMessage]=useState('')
  const [busy,setBusy]=useState(false)
  const [ready,setReady]=useState(false)
  const [action,setAction]=useState('')
  useEffect(()=>{
    let active=true, previous, pending=false
    async function check(){
      if (pending || document.hidden) return
      pending=true
      try {
        const {data,error}=await db.from('orator_tracker').select('sheet_id,last_sync,last_count').maybeSingle()
        if (!active) return
        if (error) {
          setMessage('Sync unavailable. Ask your Supabase admin to apply 004_orators_tracker_sync.sql. '+error.message)
          return
        }
        if (previous===undefined && data) setLink('https://docs.google.com/spreadsheets/d/'+data.sheet_id+'/edit')
        setSource(data)
        setReady(true)
        if (data?.last_sync && previous!==data.last_sync) await Promise.all([reload(),refresh()])
        previous=data?.last_sync || null
      } catch(e){if(active)setMessage(e.message)}
      finally{pending=false}
    }
    check()
    const timer=setInterval(check,30000)
    document.addEventListener('visibilitychange',check)
    return ()=>{active=false;clearInterval(timer);document.removeEventListener('visibilitychange',check)}
  },[])
  const id=link.trim().match(/^https:\/\/docs\.google\.com\/spreadsheets\/d\/([\w-]{10,128})(?:\/|$)/)?.[1]
  async function configure(){
    const sheet=action==='disconnect'?null:id
    if (busy || !action || sheet===undefined) return
    setBusy(true)
    setMessage('')
    try{
      const {data:secret,error}=await db.rpc('configure_orator_tracker',{sheet})
      if(error) throw error
      setAction('')
      setSource(sheet?{sheet_id:sheet}:null)
      setScript('')
      if(!sheet){
        setLink('')
        setMessage('Disconnected. Remove the sync trigger in Apps Script. Saved sessions remain on the calendar.')
        return
      }
      const config={sheet,secret,key:import.meta.env.VITE_SUPABASE_ANON_KEY,
        endpoint:import.meta.env.VITE_SUPABASE_URL.replace(/\/$/,'')+'/rest/v1/rpc/push_orator_tracker'}
      const helpers=parser.split('export async function readTracker')[0].replace('export function parseTab','function parseTab')
      setScript('const config = '+JSON.stringify(config)+'\n'+helpers+'\n'+worker)
    }catch(e){setMessage(e.message)}
    finally{setBusy(false)}
  }
  return <div className="form">
    <h3>Google Sheets auto-sync</h3>
    <p>Keep the tracker private. After setup, Google checks Orator S-01 through S-25 every five minutes, even when this page is closed.</p>
    {source && <div className="notice"><a href={'https://docs.google.com/spreadsheets/d/'+source.sheet_id+'/edit'} target="_blank" rel="noreferrer">Open saved tracker</a>
      <p>{source.last_sync?'Last sync · '+new Date(source.last_sync).toLocaleString('en-GB',{timeZone:'Asia/Colombo'})+' Sri Lanka · '+source.last_count+' changed':'Link saved · Waiting for the first sync'}</p></div>}
    <label>Google Sheet link<input type="url" value={link} disabled={busy || !ready} onChange={e=>{setLink(e.target.value);setAction('')}}/></label>
    <div className="toolbar">
      <button disabled={!id || busy || !ready} onClick={()=>setAction('connect')}>{source?'Replace connection':'Connect tracker'}</button>
      {source && <button disabled={busy} onClick={()=>setAction('disconnect')}>Disconnect</button>}
    </div>
    {action && <div>
      <p>{action==='disconnect'?'Stop future updates and keep existing sessions?':'Running the script publishes student names and planned roles for all matching tabs, including past sessions. The sheet controls theme, word, date, start and roles by session number. Continuing invalidates any previous script.'}</p>
      <button disabled={busy} onClick={configure}>{action==='disconnect'?'Confirm disconnect':'Generate private script'}</button>
      <button disabled={busy} onClick={()=>setAction('')}>Cancel</button>
    </div>}
    {script && <section>
      <h3>Finish setup once</h3>
      <p>This script contains a private sync key. Keep it out of shared files, GitHub and chat. Copy it before leaving this page.</p>
      <button onClick={async()=>{try{await navigator.clipboard.writeText(script);setMessage('Copied. Paste it into your private Apps Script project.')}catch{setMessage('Clipboard unavailable. Open this page in Chrome on localhost or HTTPS.')}}}>Copy private script</button>
      <ol>
        <li>Open <a href="https://script.google.com/home/projects/create" target="_blank" rel="noreferrer">a new private Google Apps Script project</a> using an account that can read the tracker.</li>
        <li>Replace the sample code, paste and save. Keep this project private.</li>
        <li>Open Project Settings and enable “Show appsscript.json manifest file in editor”. Go back to Editor and open appsscript.json.</li>
        <li><button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(manifest);setMessage('Manifest copied. Paste into appsscript.json and save.')}catch{setMessage('Open this page in Chrome on localhost or HTTPS.')}}}>Copy read-only manifest</button> Replace the contents of appsscript.json with this manifest and save. Return to Code.gs.</li>
        <li>Choose <strong>installOrators</strong>, click Run and review the Google permissions. Expect read-only Sheets access, external connections and background execution. Cancel if it asks to edit or delete spreadsheets. The first run publishes the schedule.</li>
        <li>Check the last sync time above. If setup fails, check Apps Script → Executions.</li>
      </ol>
    </section>}
    <p role="status">{message}</p>
  </div>
}
