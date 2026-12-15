import React from 'react'
import {ChevronRight, Mic, Monitor} from 'lucide-react'

const activities = [
  {name: 'Web Intro', Icon: Monitor},
  {name: 'Tech Talk', Icon: Mic},
]

export default function TechXActivities({options, selected, onSelect}) {
  return <div className="tiles techActivityTiles" aria-label="Tech X activities">
    {activities.map(({name, Icon}) => {
      const activity = options.find(item => item.name === name)
      if (!activity) return null
      const label = <>
        <span className="mark tech"><Icon size={21}/></span>
        <strong>{name}</strong>
        <ChevronRight className="corner" size={18}/>
      </>
      return onSelect
        ? <button className="tile" key={activity.id} aria-pressed={selected === activity.id} onClick={() => onSelect(activity.id)}>{label}</button>
        : <a className="tile" key={activity.id} href={'#/activity/' + activity.id}>{label}</a>
    })}
  </div>
}
