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
    const book = SpreadsheetApp.openById(config.sheet)
    const entries = []
    for (const tab of book.getSheets()) {
      const match = tab.getName().match(/^orators?\s+S-(\d+)$/i)
      if (!match || +match[1]<1 || +match[1]>25) continue
      // Only read the header and the roster. Never transmit whole rows.
      const top = tab.getRange('A1:E4').getDisplayValues()
      const roster = tab.getRange('A8:C28').getDisplayValues()
      if (!/^theme:?$/i.test(top[2][0].trim()) || !/^word of the day:?$/i.test(top[3][0].trim())
          || !/^date:?$/i.test(top[2][3].trim()) || !/^time:?$/i.test(top[3][3].trim()))
        throw Error('Check the header cells on '+tab.getName())
      entries.push(parseTab(top.concat(roster),Number(match[1])))
    }
    if (!entries.length) throw Error('No Orator S-01 to S-25 tabs found.')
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
