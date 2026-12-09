import {createClient} from '@supabase/supabase-js'
export const db=import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY ? createClient(import.meta.env.VITE_SUPABASE_URL,import.meta.env.VITE_SUPABASE_ANON_KEY):null
export const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Colombo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
export function shift(d,n){let t=new Date(d+'T12:00:00Z');t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10)}
export const dateLabel=(d,opts)=>new Date(d+'T12:00:00Z').toLocaleDateString('en-GB',{timeZone:'UTC',...opts})
export function hour(t){let [h,m]=t.split(':');return (+h%12||12)+':'+m+' '+(+h<12?'AM':'PM')}
export const clubs=[['tech','Tech X','Technology & discovery'],['orators','Orators','Speaking & storytelling'],['story','Story Lab','Film & creative media'],['wellness','Wellness','Movement & wellbeing']]
export const demoActs=[['talk','tech','Tech Talk'],['web','tech','Web Intro'],['speak','orators','Speaking circle'],['film','story','Short Film'],['move','wellness','Movement club']].map(([id,club,name])=>({id,club,name,mode:'website'}))
const entries=[['talk','Inside the internet','Main Lab','10:00'],['speak','Stories from school','Seminar Room','14:00'],['film','Frame by frame','Media Room','11:00'],['move','Morning movement','Courtyard','08:30'],['web','Building for the web','Main Lab','10:30']]
export const demoSessions=entries.map(([activity,title,venue,start],i)=>({id:'sample-'+i,activity,title,venue,start,day:shift(today(),i+1),status:'scheduled',published:true}))
