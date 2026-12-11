import test from 'node:test'
import assert from 'node:assert/strict'
import {parseTab, readTracker} from '../src/orator-import.mjs'

const sample = (role='Planned Role',date='14-Dec-2026',time='10:00 am')=>[
  ['Orators Club | Session 06'],
  ['Theme','Travel',null,'Date',date],
  ['Word of the Day','Journey',null,'Time',time],
  ['No.','Student Name',role,'Role Completed','Substitute','Attendance','Remarks'],
  [1,'Example','Timer',true,'Backup','Present','Private'],
  [2,null,null,false]
]

test('both tracker layouts expose only public fields',()=>{
  for (const heading of ['Session Role','Planned Role']) {
    assert.deepEqual(parseTab(sample(heading),6),{
      number:6,day:'2026-12-14',start:'10:00',theme:'Travel',word:'Journey',
      roles:[{name:'Example',role:'Timer'}]
    })
  }
})
test('spreadsheet values use UTC components as local date and time',()=>{
  const row = parseTab(sample(undefined,new Date('2026-12-14T00:00Z'),10/24),6)
  assert.equal(row.start,'10:00')
  assert.equal(row.day,'2026-12-14')
})
test('invalid dates, times and mismatched session numbers are rejected',()=>{
  assert.throws(()=>parseTab(sample(undefined,'31-Feb-2026'),6))
  assert.throws(()=>parseTab(sample(undefined,undefined,'26:00'),6))
  assert.throws(()=>parseTab(sample(),7))
})
test('ignore unrelated tabs and isolate malformed sessions',async()=>{
  const rows=await readTracker(null,{
    readSheetNames:async()=>['Notes','Orator S-06','Orator S-07'],
    default:async()=>sample()
  })
  assert.equal(rows.length,2)
  assert.equal(rows[0].number,6)
  assert.ok(rows[1].error)
})
