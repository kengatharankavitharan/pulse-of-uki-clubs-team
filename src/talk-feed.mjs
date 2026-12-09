import Papa from 'papaparse'

export const source = 'https://docs.google.com/spreadsheets/d/1nD1oAQYOPELt3CApN3RCdc77yORlOgOp35l5gDjJW4k/gviz/tq?tqx=out:csv&gid=374524299&headers=0'
const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')

export function readSchedule(csv) {
  const parsed = Papa.parse(csv, {skipEmptyLines: 'greedy'})
  const header = parsed.data.findIndex(row => row.some(cell => cell.trim().toUpperCase() === 'PRESENTER 01'))
  if (header < 0 || parsed.errors.length) throw new Error('Unrecognized Tech Talk schedule')
  const sessions = []
  let current
  for (const row of parsed.data.slice(header + 1)) {
    const [number, date, first, topic1, second, topic2] = row.map(value => value.trim())
    if (number || date) {
      current = null
      const match = /^(\d{1,2}) ([A-Za-z]{3}) (\d{4})$/.exec(date)
      if (!/^\d+$/.test(number) || !match) continue
      const month = months.indexOf(match[2].toLowerCase()) + 1
      if (!month) continue
      const day = [match[3],String(month).padStart(2,'0'),match[1].padStart(2,'0')].join('-')
      const key = 'tech-talk-' + number.padStart(2,'0')
      current = {id:'sheet-'+key,external_id:key,day,start:'13:00',finish:'14:00',published:true,status:'scheduled',speakers:[],topics:[]}
      sessions.push(current)
    }
    if (!current) continue
    for (const [speaker,topic] of [[first,topic1],[second,topic2]]) {
      if (speaker) current.speakers.push(speaker.replace(/\s*\[RP.*?\]/g,'').trim())
      if (topic) current.topics.push(topic)
    }
  }
  return sessions.map(({speakers,topics,...s})=>({...s,presenter:speakers.join(' & '),title:topics.join(' / ')||'Tech Talk'}))
}
