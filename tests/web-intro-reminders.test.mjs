import test from 'node:test'
import assert from 'node:assert/strict'
import handler from '../api/web-intro-reminders.js'
const now = new Date('2026-12-31T12:40:00Z')
const person = {name:'Student One',email:'one@example.org',aliases:['One Student']}
const env = {VITE_SUPABASE_URL:'https://example.org',VITE_SUPABASE_ANON_KEY:'public',
  WEB_INTRO_ROSTER:JSON.stringify([person]),REMINDER_FROM:'clubs@example.org',RESEND_API_KEY:'mock'}
const row = {id:'session-1',presenter:' ONE  student ',start:'09:30:00',venue:'Hall'}
const rows = [row,{...row,presenter:'One'},{...row,presenter:null}]
function mock(out){
  return async (url,options)=>{
    if(url instanceof URL){
      for (const [key,value] of Object.entries({day:'eq.2027-01-01',published:'eq.true',
        status:'in.(scheduled,rescheduled)','activities.club':'eq.tech','activities.name':'eq.Web Intro'}))
        assert.equal(url.searchParams.get(key),value)
      return {ok:true,json:async()=>rows}
    }
    out.push(options)
    return {ok:true}
  }
}
test('only the assigned presenter, at 7 PM Sri Lanka on the preceding day',async()=>{
  const out=[]
  for(let i=0;i<2;i++){
    const r=await handler.run({...env,WEB_INTRO_MODE:'send'},now,mock(out))
    assert.equal(r.accepted,1)
    assert.equal(r.unmatched,2)
  }
  assert.equal(out[0].headers['Idempotency-Key'],out[1].headers['Idempotency-Key'])
  const mail=JSON.parse(out[0].body)
  assert.deepEqual(mail.to,[person.email])
  assert.equal(mail.scheduled_at,'2026-12-31T13:30:00.000Z')
  assert.match(mail.text,/2027-01-01 at 9:30 AM/)
  assert.match(mail.from,/Pulse of UKI Clubs/)
})
test('preview sends nothing and reports counts only',async()=>{
  const out=[]
  const r=await handler.run(env,now,mock(out))
  assert.equal(out.length,0)
  assert.equal(r.matched,1)
  assert.ok(!JSON.stringify(r).includes(person.email))
})
test('ambiguous names and late sends fail closed',async()=>{
  await assert.rejects(handler.run({...env,WEB_INTRO_ROSTER:JSON.stringify([person,person])},now,mock([])),/Ambiguous/)
  await assert.rejects(handler.run({...env,WEB_INTRO_MODE:'send'},new Date('2026-12-31T14:00Z'),mock([])),/closed/)
})
test('unauthorized calls cannot trigger mail',async()=>{
  await handler({method:'GET',headers:{}},{setHeader(){},status(n){assert.equal(n,401);return {end(){}}}})
})
