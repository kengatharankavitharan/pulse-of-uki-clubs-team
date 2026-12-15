const { timingSafeEqual } = require('node:crypto')
const normalize = name => String(name || '').normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ')
const address = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/

function directory(json) {
  const members = new Map()
  const roster = JSON.parse(json)
  if (!Array.isArray(roster) || !roster.length) throw Error('Missing roster')
  for (const {name,email,aliases=[]} of roster) {
    if (!address.test(email) || typeof email !== 'string' || !Array.isArray(aliases)) throw Error('Invalid roster')
    for (const alias of [name,...aliases]) {
      const key = normalize(alias)
      if (!key || members.has(key)) throw Error('Ambiguous name')
      members.set(key,{name,email})
    }
  }
  return members
}

function tomorrow(now) {
  const local = new Date(now.getTime() + 330*60000)
  local.setUTCDate(local.getUTCDate()+1)
  return local.toISOString().slice(0,10)
}

async function run(env,now,request) {
  const day = tomorrow(now)
  const delivery = new Date(Date.parse(day+'T19:00:00+05:30')-86400000)
  const members = directory(env.WEB_INTRO_ROSTER)
  const key = env.VITE_SUPABASE_ANON_KEY
  const url = new URL('/rest/v1/sessions',env.VITE_SUPABASE_URL)
  if (url.protocol !== 'https:' || !key) throw Error('Missing database settings')
  url.search = new URLSearchParams({
    select:'id,day,start,presenter,venue,activities!inner(club,name)',
    'activities.club':'eq.tech','activities.name':'eq.Web Intro',
    day:'eq.'+day,published:'eq.true',status:'in.(scheduled,rescheduled)',order:'start.asc'
  })
  const headers = {apikey:key}
  if (key.startsWith('eyJ')) headers.Authorization = 'Bearer '+key
  const response = await request(url,{headers,redirect:'error',signal:AbortSignal.timeout(8000)})
  if (!response.ok) throw Error('Schedule unavailable')
  const rows = await response.json()
  const live = env.WEB_INTRO_MODE === 'send'
  if (live && (!address.test(env.REMINDER_FROM) || !env.RESEND_API_KEY)) throw Error('Sender missing')
  if (live && now >= delivery) throw Error('Scheduling window closed')
  const result = {day,mode:live?'send':'preview',matched:0,unmatched:0,accepted:0,failed:0}
  for (const row of rows) {
    const person = members.get(normalize(row.presenter))
    if (!person) { result.unmatched++; continue }
    result.matched++
    if (!live) continue
    const [h,min] = row.start.split(':')
    const time = (Number(h)%12 || 12)+':'+min+(Number(h)<12?' AM':' PM')
    const lines = ['Hi '+person.name+',','','You are presenting Web Intro tomorrow, '+day+' at '+time+' (Sri Lanka time).']
    if (row.venue) lines.push('Venue: '+row.venue)
    lines.push('','Please prepare well and have your website and demo ready. Check the UKI calendar for any changes.','','Pulse of UKI Clubs')
    try {
      const sent = await request('https://api.resend.com/emails',{
        method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
        headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json',
          'Idempotency-Key':'web-intro/'+row.id+'/'+day},
        body:JSON.stringify({scheduled_at:delivery.toISOString(),from:'Pulse of UKI Clubs <'+env.REMINDER_FROM+'>',to:[person.email],
          subject:'Your Web Intro is tomorrow at '+time,text:lines.join('\n')})
      })
      if (sent.ok) result.accepted++
      else result.failed++
    } catch { result.failed++ }
  }
  return result
}

module.exports = async function handler(req,res) {
  res.setHeader('Cache-Control','private, no-store')
  const secret = process.env.CRON_SECRET
  const provided = Buffer.from(req.headers.authorization || '')
  const expected = Buffer.from('Bearer '+secret)
  if (req.method !== 'GET' || !secret || provided.length !== expected.length || !timingSafeEqual(provided,expected))
    return res.status(401).end()
  if (!['preview','send'].includes(process.env.WEB_INTRO_MODE)) return res.status(200).json({mode:'off'})
  try {
    const result = await run(process.env,new Date(),fetch)
    console.info('Web Intro reminders',result)
    return res.status(result.failed ? 502 : 200).json(result)
  } catch {
    return res.status(500).json({error:'Check roster, sender and schedule configuration'})
  }
}
module.exports.run = run
