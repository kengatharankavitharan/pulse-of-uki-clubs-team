export function sessionEnd(session) {
  if (session.finish) return Date.parse(session.day+'T'+session.finish+'+05:30')
  return Date.parse(session.day+'T00:00:00+05:30') + 86400000
}
