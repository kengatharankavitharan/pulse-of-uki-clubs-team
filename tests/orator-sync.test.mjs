import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const source = file=>readFileSync(new URL('../src/'+file,import.meta.url),'utf8')
const helpers = source('orator-import.mjs').split('export async function readTracker')[0].replace('export function parseTab','function parseTab')
const program = helpers+'\n'+source('orator-worker.gs')+'\ninstallOrators()'
function simulate(broken=false) {
  let sent, minutes, released=false
  const tabs=Array.from({length:25},(_,i)=>({
    getName:()=> 'Orator S-'+String(i+1).padStart(2,'0'),
    getRange(range) {
      assert.ok(['A1:E4','A8:C28'].includes(range))
      return {getDisplayValues:()=> range==='A1:E4' ? [
        ['Session '+(i+1)],[],['Theme','Travel','','Date',broken && i===4?'bad':'14-Dec-2026'],
        ['Word of the Day','Journey','private','Time','10:00 am']
      ] : [['No.','Student Name',i<4?'Session Role':'Planned Role'],['1','Example','Timer']]}
    }
  }))
  const context={
    config:{sheet:'test',secret:'fake',key:'fake',endpoint:'mock'},
    LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock:()=>{released=true}})},
    Sheets:{Spreadsheets:{
      get:()=>({sheets:tabs.map(t=>({properties:{title:t.getName()}}))}),
      Values:{batchGet:(_,opts)=>({valueRanges:opts.ranges.map(r=>{
        const [name,range]=r.split('!')
        const tab=tabs.find(t=>t.getName()===name.slice(1,-1))
        return {values:tab.getRange(range).getDisplayValues()}
      })})}
    }},
    UrlFetchApp:{fetch:(_,request)=>{
      sent=JSON.parse(request.payload)
      return {getResponseCode:()=>200,getContentText:()=>'25'}
    }},
    ScriptApp:{getProjectTriggers:()=>[],newTrigger:()=>({timeBased:()=>({
      everyMinutes:n=>({create:()=>{minutes=n}})
    })})}
  }
  try{runInNewContext(program,context)}finally{
    assert.equal(released,true)
    if (broken) assert.equal(sent,undefined)
  }
  return {sent,minutes}
}
test('25 tabs use only schedule fields and install a five minute trigger',()=>{
  const {sent,minutes}=simulate()
  assert.equal(minutes,5)
  assert.equal(sent.entries.length,25)
  assert.deepEqual(sent.entries[5],{number:6,theme:'Travel',word:'Journey',day:'2026-12-14',start:'10:00',roles:[{name:'Example',role:'Timer'}]})
  assert.ok(!JSON.stringify(sent).includes('private'))
})
test('a bad date stops the batch before transmission',()=>{
  assert.throws(()=>simulate(true),/session date/)
})

test('manifest limits spreadsheet access to reading',()=>{
  const manifest=JSON.parse(source('orator-manifest.json'))
  assert.deepEqual(manifest.oauthScopes.map(s=>s.split('/').pop()).sort(),
    ['script.external_request','script.scriptapp','spreadsheets.readonly'])
  assert.equal(manifest.dependencies.enabledAdvancedServices[0].userSymbol,'Sheets')
  assert.ok(!program.includes('SpreadsheetApp.'))
})
