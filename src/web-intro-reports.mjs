import {sessionEnd} from './visibility.mjs'

export function groupFinishedWebIntros(sessions, now) {
  const reports = new Map()
  const finished = sessions
    .filter(session => sessionEnd(session) <= now)
    .sort((a, b) => (b.day + b.start).localeCompare(a.day + a.start))

  for (const session of finished) {
    const month = session.day.slice(0, 7)
    if (!reports.has(month)) reports.set(month, [])
    reports.get(month).push(session)
  }

  return reports
}
