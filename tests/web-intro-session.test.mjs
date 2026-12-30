import assert from 'node:assert/strict'
import test from 'node:test'
import {webIntroRecord} from '../src/web-intro-session.mjs'

const fields = {
  number:'7', day:'2026-12-28', start:'09:30', finish:'09:45', status:'scheduled',
  presenter:'  Presenter  ', topic:' Topic ', venue:' Lab ', publication:'draft'
}

test('draft visibility and Sri Lankan schedule fields are stored without shifting local time', () => {
  assert.deepEqual(webIntroRecord(fields,'intro',[]),{
    activity:'intro',external_id:'web-intro-07',title:'Web Intro · Session 07 · Topic',
    day:'2026-12-28',start:'09:30',finish:'09:45',presenter:'Presenter',venue:'Lab',
    status:'scheduled',published:false
  })
})

test('editing keeps legacy session identifiers and allows a session to be published or cancelled', () => {
  const original = {id:'legacy',external_id:'web-intro-7'}
  const edit = webIntroRecord({...fields,publication:'published',status:'cancelled'},'intro',[original],original)
  assert.equal(edit.external_id,'web-intro-7')
  assert.equal(edit.published,true)
  assert.equal(edit.status,'cancelled')
  assert.throws(()=>webIntroRecord(fields,'intro',[original]),/already in use/)
})

test('rejects invalid date, number and time before sending the save request', () => {
  assert.throws(()=>webIntroRecord({...fields,day:'2026-02-30'},'intro',[]),/valid date/)
  assert.throws(()=>webIntroRecord({...fields,number:'0'},'intro',[]),/whole session number/)
  assert.throws(()=>webIntroRecord({...fields,finish:'09:15'},'intro',[]),/End time/)
})
