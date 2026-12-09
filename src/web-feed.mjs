import Papa from 'papaparse'
export const monthlyTabs = [600462206,1653871497,421927768,1847604959,981949223]
export const sheetUrl = gid => 'https://docs.google.com/spreadsheets/d/1tSxgFVjglQatpZF62Mi-0O6uhlgZ8r0K0DqttoXhG-Y/gviz/tq?tqx=out:csv&headers=0&range=A7:C&gid='+gid
const months='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')
export function readWeb(csv){
  const result=Papa.parse(csv,{skipEmptyLines:'greedy'})
  if(result.errors.length || /^\s*</.test(csv))throw Error('Invalid Web Intro feed')
  return result.data.flatMap(row=>{
    const [number,date,presenter='']=row.map(v=>v.trim())
    if(!number&&!date)return []
    const match=/^(?:\w+,\s*)?(\d{1,2}) (\w{3}) (\d{4})$/.exec(date)
    if(!/^\d+$/.test(number)||!match||!months.includes(match[2]))throw Error('Invalid session date or number')
    const day=[match[3],String(months.indexOf(match[2])+1).padStart(2,'0'),match[1].padStart(2,'0')].join('-')
    const key='web-intro-'+number.padStart(2,'0')
    return [{id:'sheet-'+key,external_id:key,title:'Web Intro · Session '+number,presenter,day,start:'09:30',finish:'09:45',status:'scheduled',published:true}]
  })
}
