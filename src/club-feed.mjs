import Papa from 'papaparse'
export const aliases={
 day:['date','session date','day'],title:['title','topic','session title','session name','activity','event'],
 presenter:['presenter','presenter name','speaker','name','host','facilitator'],start:['start','start time','time'],finish:['end','end time','finish'],
 venue:['venue','location','room'],key:['session no','session number','session id','id','no'],status:['status']
}
const norm=x=>String(x||'').trim().toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
export function sheetLink(value){
 const u=new URL(value), m=u.pathname.match(/^\/spreadsheets\/d\/([\w-]+)\//)
 if(u.protocol!=='https:'||u.hostname!=='docs.google.com'||!m||m[1]==='e')throw Error('Paste a Google Sheets tab link.')
 const gid=new URLSearchParams(u.hash.slice(1)).get('gid')||u.searchParams.get('gid')||'0'
 if(!/^\d+$/.test(gid))throw Error('Invalid tab ID.')
 return 'https://docs.google.com/spreadsheets/d/'+m[1]+'/edit#gid='+gid
}
export function settings(link){
 try{const p=new URLSearchParams(new URL(link).hash.slice(1));return JSON.parse(p.get('pulse')||'null')}catch{return null}
}
export async function fetchTable(url,signal){
 const [base,gid]=sheetLink(url).split('/edit#gid=')
 const r=await fetch(base+'/gviz/tq?tqx=out:csv&headers=0&gid='+gid,{credentials:'omit',cache:'no-store',signal})
 if(!r.ok)throw Error('The tab must be readable without signing in.')
 const txt=await r.text()
 if(/^\s*</.test(txt))throw Error('Use a schedule sheet readable by link.')
 const result=Papa.parse(txt,{skipEmptyLines:'greedy'})
 if(result.errors.length||!result.data.length)throw Error('Could not read the schedule rows.')
 return result.data
}
export function guess(row){
 return Object.fromEntries(Object.entries(aliases).map(([k,names])=>[k,row.findIndex(c=>names.includes(norm(c)))]))
}
function clock(v){
 const m=String(v||'').trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm)?$/i)
 if(!m||+m[2]>59||(m[3]?(+m[1]<1||+m[1]>12):+m[1]>23))return ''
 const h=m[3]?+m[1]%12+(m[3].toLowerCase()==='pm'?12:0):+m[1]
 return String(h).padStart(2,'0')+':'+m[2]
}
function isoDate(v){
 const text=v.replace(/^[A-Za-z]+,\s*/,'')
 let d=text
 if(!/^\d{4}-\d\d-\d\d$/.test(text)){
 const m=text.match(/^(\d{1,2})[ /.-]([A-Za-z]+|\d{1,2})[ /.-](\d{4})$/)
 if(!m)return ''
 const month=/^\d+$/.test(m[2])?Number(m[2]):1+'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ').indexOf(m[2].slice(0,3).toLowerCase())
 d=m[3]+'-'+String(month).padStart(2,'0')+'-'+m[1].padStart(2,'0')
 }
 const stamp=Date.parse(d+'T12:00:00Z')
 return Number.isFinite(stamp)&&new Date(stamp).toISOString().startsWith(d)?d:''
}
export function readRows(table,cfg,a){
 const header=table[cfg.header]
 if(!header||!cfg.columns.day)throw Error('Choose a date column.')
 const cols=Object.fromEntries(Object.entries(cfg.columns).map(([k,name])=>[k,header.indexOf(name)]))
 if(Object.values(cols).includes(-1))throw Error('A mapped header changed. Check the connection.')
 const seen=new Set()
 return table.slice(cfg.header+1).flatMap((row,i)=>{
 const get=k=>String(row[cols[k]]||'').trim()
 if(!get('day'))return []
 const day=isoDate(get('day')),start=clock(get('start')||cfg.start),finish=clock(get('finish')||cfg.finish)
 if(!day||!start||((get('finish')||cfg.finish)&&(!finish||finish<=start)))throw Error('Check date and times on row '+(cfg.header+i+2))
 const key=get('key')||String(cfg.header+i+2)
 if(seen.has(key))throw Error('Duplicate session ID: '+key)
 seen.add(key)
 return [{id:'club-'+a.id+'-'+encodeURIComponent(key),activity:a.id,external_id:key,day,start,finish,title:get('title')||a.name,presenter:get('presenter'),venue:get('venue'),status:['cancelled','rescheduled'].includes(norm(get('status')))?norm(get('status')):'scheduled',published:true}]
 })
}
