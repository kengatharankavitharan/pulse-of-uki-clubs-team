import React from 'react'
import {ChevronRight, Mic, Monitor} from 'lucide-react'

const activities = [
  {name:'Web Intro', Icon:Monitor, description:'Website demos and presenter schedules'},
  {name:'Tech Talk', Icon:Mic, description:'Talks, re-presentations and session reports'},
]

export default function TechXActivities({options, selected, onSelect, compact=false, busy=false}) {
  return <div className={'clubActivities'+(compact?' compact':'')} aria-label="Tech X activities">
    {activities.map(({name, Icon, description})=>{
      const activity = options.find(item=>item.name===name)
      if (!activity) return null
      const active = selected===activity.id
      const label = <>
        <span className="clubActivityIcon"><Icon size={21} aria-hidden="true"/></span>
        <span className="clubActivityName"><strong>{name}</strong>{!compact && <small>{description}</small>}</span>
        <ChevronRight size={17} aria-hidden="true"/>
      </>
      return onSelect
        ? <button className="clubActivityCard" type="button" key={activity.id} aria-pressed={active}
          disabled={busy} onClick={()=>onSelect(activity.id)}>{label}</button>
        : <a className="clubActivityCard" key={activity.id} aria-current={active?'page':undefined}
          href={'#/activity/'+activity.id}>{label}</a>
    })}
  </div>
}
