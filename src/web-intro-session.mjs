const sessionNumber = /^web-intro-(\d+)$/
const localTime = /^(?:[01]\d|2[0-3]):[0-5]\d$/
const statuses = new Set(['scheduled', 'rescheduled', 'cancelled'])

export function webIntroNumber(session) {
  return Number(session?.external_id?.match(sessionNumber)?.[1] || 0)
}

export function webIntroRecord(fields, activity, sessions, current) {
  const number = Number(fields.number)
  if (!Number.isInteger(number) || number < 1 || number > 999999) {
    throw Error('Enter a whole session number from 1 to 999999.')
  }
  if (sessions.some(session => session.id !== current?.id && webIntroNumber(session) === number)) {
    throw Error('This session number is already in use.')
  }

  const {day, start, finish, publication, status = 'scheduled'} = fields
  const date = new Date(day + 'T12:00:00Z')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(+date) || date.toISOString().slice(0, 10) !== day) {
    throw Error('Select a valid date.')
  }
  if (!localTime.test(start) || !localTime.test(finish) || finish <= start) {
    throw Error('End time must be after start time.')
  }
  if (!statuses.has(status) || !['published', 'draft'].includes(publication)) {
    throw Error('Choose a valid status and visibility.')
  }

  const label = String(number).padStart(2, '0')
  const title = 'Web Intro · Session ' + label
  const topic = fields.topic.trim()
  return {
    activity,
    external_id: webIntroNumber(current) === number ? current.external_id : 'web-intro-' + label,
    title: topic ? title + ' · ' + topic : title,
    day, start, finish,
    venue: fields.venue.trim(),
    presenter: fields.presenter.trim(),
    status,
    published: publication === 'published'
  }
}
