import test from 'node:test'
import assert from 'node:assert/strict'
import {christmasDate} from '../src/christmas.mjs'

for (const year of [2026, 2027, 2032]) {
  test('Christmas starts and ends at Colombo midnight in ' + year, () => {
    const at = time => christmasDate(Date.parse(year + '-' + time + 'Z'))
    const holiday = year + '-12-25'
    assert.equal(at('12-19T18:29:59.999'), null)
    assert.equal(at('12-19T18:30:00'), holiday)
    assert.equal(at('12-25T05:00:00'), holiday)
    assert.equal(at('12-30T18:29:59.999'), holiday)
    assert.equal(at('12-30T18:30:00'), null)
    assert.equal(at('01-01T00:00:00'), null)
    assert.equal(at('11-25T12:00:00'), null)
  })
}
