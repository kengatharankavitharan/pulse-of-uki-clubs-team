// The calendar uses ISO dates in Sri Lanka, including when a visitor is abroad.
const colombo = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Colombo', year: 'numeric', month: '2-digit', day: '2-digit'
})

export function christmasDate(now) {
  const day = colombo.format(now)
  const md = day.slice(5)
  return md >= '12-20' && md <= '12-30' ? day.slice(0, 4) + '-12-25' : null
}
