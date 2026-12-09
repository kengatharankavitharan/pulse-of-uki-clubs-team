import React,{useState,useEffect} from 'react'
import {aliases,guess,settings,sheetLink,fetchTable,readRows} from './club-feed.mjs'
import {db} from './data'
export function ClubSheet({activity:a,ensureActivity,reload,run,busy}){
 const saved=settings(a.link)
 const [url,U]=useState(a.link?.split('&pulse=')[0]||''),[table,T]=useState(null),[cfg,C]=useState(saved||{}),[preview,P]=useState(null)
 function chooseHeader(t,i){
 const columns={}
 for(const [k,n] of Object.entries(guess(t[i]||[])))if(n>=0)columns[k]=t[i][n]
 const next={...cfg,header:i,columns}
 C(next);previewRows(t,next)
 }
 function previewRows(rows, mapping){
   try {
     const parsed=readRows(rows,mapping,a)
     P(parsed.length ? parsed : null)
   } catch {
     P(null)
   }
 }
 function change(p){
   const next={...cfg,...p}
   C(next);previewRows(table,next)
 }
 return <section className="panel form"><h2>Connect Google Sheet</h2>{saved&&<p className="notice">Connected · Calendar updates automatically.</p>}<p>Use a student-viewable Google Sheet containing schedule information. Open the correct tab and paste its link.</p><label>Google Sheet tab link<input type="url" value={url} onChange={e=>{U(e.target.value);T(null);P(null)}}/></label><button disabled={busy} onClick={()=>run(async()=>{const t=await fetchTable(url);T(t);P(null);if(saved&&sheetLink(url)===sheetLink(a.link)&&t[saved.header]){C(saved);previewRows(t,saved)}else chooseHeader(t,Math.max(0,t.findIndex(row=>guess(row).day>=0)))})}>Scan sheet</button>{table&&<><details><summary>Check columns and default times</summary><label>Header row<select value={cfg.header} onChange={e=>chooseHeader(table,+e.target.value)}>{table.slice(0,Math.max(50,cfg.header+1)).map((r,i)=><option key={i} value={i}>{i+1} · {r.filter(Boolean).slice(0,4).join(' / ')}</option>)}</select></label>{Object.keys(aliases).map(k=><label key={k}>{({day:'Date (required)',key:'Session ID',finish:'End time',start:'Start time'})[k]||k}<select value={cfg.columns?.[k]||''} onChange={e=>{const columns={...cfg.columns};if(e.target.value)columns[k]=e.target.value;else delete columns[k];change({columns})}}><option value="">Select column</option>{table[cfg.header]?.filter(Boolean).map((h,i)=><option key={i}>{h}</option>)}</select></label>)}{['start','finish'].map(k=><label key={k}>Default {k} time<input type="time" value={cfg[k]||''} onChange={e=>change({[k]:e.target.value})}/></label>)}</details>{!preview&&<p>Check the date column and enter a default start time if the sheet has no time column.</p>}<button disabled={busy} onClick={()=>run(()=>{const rows=readRows(table,cfg,a);if(!rows.length)throw Error('No dated sessions found.');P(rows)})}>Preview calendar</button>{preview&&<><strong>{preview.length} sessions</strong>{preview.slice(0,5).map(s=><p key={s.id}>{s.day} · {s.start} · {s.title} · {s.presenter}</p>)}<button disabled={busy} onClick={()=>run(async()=>{const link=sheetLink(url)+'&pulse='+encodeURIComponent(JSON.stringify(cfg));const target=await ensureActivity();const {error}=await db.from('activities').update({mode:'sheet',link}).eq('id',target.id).select('id').single();if(error)throw error;await reload()},'Automatic calendar updates enabled.')}>Connect to calendar</button></>}</>}</section>
}
export function useClubSchedules(acts){
 const key=JSON.stringify(acts.filter(a=>a.mode==='sheet'&&settings(a.link)).map(({id,name,link})=>({id,name,link})))
 const [state,S]=useState({}),[warning,W]=useState(false)
 useEffect(()=>{const sources=JSON.parse(key),c=new AbortController();let busy=false
 async function refresh(){if(document.hidden||busy)return;busy=true
 const results=await Promise.allSettled(sources.map(async a=>[a.link+a.id,readRows(await fetchTable(a.link,c.signal),settings(a.link),a)]))
 busy=false;if(c.signal.aborted)return
 S(old=>({...old,...Object.fromEntries(results.filter(r=>r.status==='fulfilled').map(r=>r.value))}));W(results.some(r=>r.status==='rejected'))}
 refresh();const timer=setInterval(refresh,60000);document.addEventListener('visibilitychange',refresh)
 return()=>{c.abort();clearInterval(timer);document.removeEventListener('visibilitychange',refresh)}
 },[key])
 return [JSON.parse(key).flatMap(a=>state[a.link+a.id]||[]),warning]
}
