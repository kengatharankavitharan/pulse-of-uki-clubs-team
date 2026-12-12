// Keep this standalone project private. Never paste it into a shared sheet.
function installOrators() {
  syncOrators()
  for (const trigger of ScriptApp.getProjectTriggers()) {
    if (trigger.getHandlerFunction()==='syncOrators') ScriptApp.deleteTrigger(trigger)
  }
  ScriptApp.newTrigger('syncOrators').timeBased().everyMinutes(5).create()
}

function syncOrators() {
  const lock = LockService.getScriptLock()
  if (!lock.tryLock(1000)) return
  try {
    const book = Sheets.Spreadsheets.get(config.sheet,{fields:'sheets(properties(title))'})
    const tabs = book.sheets.map(s=>s.properties.title).filter(name=>{
      const match = name.match(/^orators?\s+S-(\d+)$/i)
      return match && +match[1]>=1 && +match[1]<=25
    })
    if (!tabs.length) throw Error('No Orator S-01 to S-25 tabs found.')
    const entries = []
    // Split requests to keep the encoded URLs short.
    for (let offset=0;offset<tabs.length;offset+=8) {
      const group=tabs.slice(offset,offset+8)
      const ranges=group.flatMap(name=>["'"+name+"'!A1:E4","'"+name+"'!A8:C28"])
      const result=Sheets.Spreadsheets.Values.batchGet(config.sheet,{ranges:ranges,valueRenderOption:'FORMATTED_VALUE'})
      group.forEach((name,i)=>{
        const top=result.valueRanges[2*i].values || []
        const roster=result.valueRanges[2*i+1].values || []
        if (!top[2] || !top[3] || !top[2][0] || !top[2][3] || !top[3][0] || !top[3][3])
          throw Error('Missing tracker header on '+name)
        if (!/^theme:?$/i.test(top[2][0].trim()) || !/^word of the day:?$/i.test(top[3][0].trim())
            || !/^date:?$/i.test(top[2][3].trim()) || !/^time:?$/i.test(top[3][3].trim()))
          throw Error('Check the header cells on '+name)
        entries.push(parseTab(top.concat(roster),Number(name.split('-').pop())))
      })
    }
    const result = UrlFetchApp.fetch(config.endpoint,{
      method:'post', contentType:'application/json', headers:{apikey:config.key},
      payload:JSON.stringify({sheet:config.sheet,secret:config.secret,entries:entries}),
      followRedirects:false,muteHttpExceptions:true
    })
    if (result.getResponseCode()!==200) {
      throw Error('Calendar sync failed ('+result.getResponseCode()+'). Check the connection, dates and session times.')
    }
    console.log('Updated sessions: '+result.getContentText())
  } finally {
    lock.releaseLock()
  }
}
