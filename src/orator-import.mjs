const clean = value => String(value ?? '').trim()
const label = value => clean(value).toLowerCase().replace(/:$/, '')
const pad = n => String(n).padStart(2,'0')

function dayOf(value) {
  if (value instanceof Date) return value.toISOString().slice(0,10)
  const text = clean(value)
  const match = text.match(/^(\d{1,2})[- ./]([A-Za-z]+|\d{1,2})[- ./](\d{4})$/)
  let day = text
  if (match) {
    const month = Number(match[2]) || 1 + 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ').indexOf(match[2].slice(0,3).toLowerCase())
    day = match[3]+'-'+pad(month)+'-'+pad(match[1])
  }
  if (!/^\d{4}-\d\d-\d\d$/.test(day) || !Number.isFinite(Date.parse(day)) ||
      new Date(day).toISOString().slice(0,10)!==day) throw Error('Check the session date.')
  return day
}

function timeOf(value) {
  if (value instanceof Date) return value.toISOString().slice(11,16)
  if (typeof value==='number' && value>=0 && value<1) {
    const minutes = Math.round(value*1440)
    value = Math.floor(minutes/60)+':'+pad(minutes%60)
  }
  const match = clean(value).match(/^(\d{1,2}):(\d\d)(?::\d\d)?\s*(am|pm)?$/i)
  if (!match || +match[2]>59 || (match[3] ? +match[1]<1 || +match[1]>12 : +match[1]>23))
    throw Error('Check the start time.')
  const hour = match[3] ? +match[1]%12 + (/pm/i.test(match[3]) ? 12 : 0) : +match[1]
  return pad(hour)+':'+match[2]
}

export function parseTab(rows, number) {
  const header = rows.findIndex(row=>row.some(c=>['planned role','session role'].includes(label(c))))
  if (header<0) throw Error('Missing Planned Role header.')
  const columns = rows[header].map(label)
  const roleIndex = columns.findIndex(c=>['planned role','session role'].includes(c))
  const nameIndex = columns.indexOf('student name')
  if (nameIndex<0) throw Error('Missing Student Name header.')
  function field(key) {
    for (const row of rows.slice(0,header)) {
      const index = row.findIndex(cell=>label(cell)===key)
      if (index>=0) return row[index+1]
    }
  }
  const title = clean(rows[0]?.[0]).match(/session\s*(\d+)/i)
  if (!number || (title && +title[1]!==number)) throw Error('Check the session number against the tab name.')
  const roles = []
  for (const row of rows.slice(header+1)) {
    const name = clean(row[nameIndex])
    if (!name) continue
    const role = clean(row[roleIndex])
    if (!role) throw Error('A student is missing a planned role.')
    roles.push({name,role})
  }
  if (!roles.length) throw Error('No assigned students. Check the exported names and roles.')
  if (roles.length>100) throw Error('Too many roles.')
  return {number,theme:clean(field('theme')),word:clean(field('word of the day')),
    day:dayOf(field('date')),start:timeOf(field('time')),roles}
}

export async function readTracker(file, reader) {
  const {default:read,readSheetNames} = reader
  const names = await readSheetNames(file)
  const tabs = names.filter(name=>/^orators?\s+S-\d+$/i.test(name))
  if (!tabs.length) throw Error('Expected tabs named Orator S-01, Orator S-02, etc.')
  const numbers = tabs.map(name=>Number(name.split('-').pop()))
  if (new Set(numbers).size!==numbers.length) throw Error('Duplicate session numbers in tracker.')
  const result = []
  for (const [i,sheet] of tabs.entries()) {
    try {
      result.push({sheet,...parseTab(await read(file,{sheet}),numbers[i])})
    } catch (e) {
      result.push({sheet,error:e.message})
    }
  }
  return result
}
