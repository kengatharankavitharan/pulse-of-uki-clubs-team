import assert from 'node:assert/strict'
import test from 'node:test'
import {groupFinishedWebIntros} from '../src/web-intro-reports.mjs'

test('Web Intro archive uses Sri Lankan end time and groups sessions by month newest first', () => {
  const sessions = [
    {id: 'nov', day: '2026-11-30', start: '09:30', finish: '09:45'},
    {id: 'dec-early', day: '2026-12-08', start: '09:30', finish: '09:45'},
    {id: 'dec-exact', day: '2026-12-09', start: '09:30', finish: '09:45'},
    {id: 'ongoing', day: '2026-12-09', start: '09:30', finish: '10:00'},
    {id: 'future', day: '2027-01-04', start: '09:30', finish: '09:45'},
  ]
  const groups = groupFinishedWebIntros(sessions, Date.parse('2026-12-09T09:45:00+05:30'))
  assert.deepEqual([...groups.keys()], ['2026-12', '2026-11'])
  assert.deepEqual(groups.get('2026-12').map(row => row.id), ['dec-exact', 'dec-early'])
  assert.deepEqual(sessions.map(row => row.id), ['nov', 'dec-early', 'dec-exact', 'ongoing', 'future'])
})
