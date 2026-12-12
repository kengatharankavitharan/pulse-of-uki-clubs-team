import React,{useState,useEffect} from 'react'
import {Pause,Play} from 'lucide-react'
import './club-motion.css'

function Code(){
  return <>
    <rect x="8" y="13" width="48" height="38" rx="8" fill="white" fillOpacity=".6"/>
    <path d="M9 23H55" opacity=".6"/>
    <path d="M16 18h.2m5 0h.2m5 0h.2" strokeWidth="3.2"/>
    <path className="leftBracket" d="M24 31l-7 6 7 6"/>
    <path className="rightBracket" d="M40 31l7 6-7 6"/>
    <path className="codeSlash" d="M34 29l-5 16" pathLength="1"/>
  </>
}
function Voice(){
  return <>
    <rect x="25" y="8" width="14" height="29" rx="7" fill="white" fillOpacity=".75"/>
    <path d="M25 18h5m-5 6h5m4-6h5m-5 6h5M19 30a13 13 0 0 0 26 0M32 43v10m-8 0h16"/>
    {[7,12,17,47,52,57].map((x,i)=><path key={x} className="voiceBar"
      style={{animationDelay:(i%3)*-.21+'s'}} d={'M'+x+' 16v12'}/>)}
  </>
}
function Cinema(){
  return <>
    <rect x="11" y="25" width="42" height="28" rx="4" fill="white" fillOpacity=".65"/>
    <path d="M11 33h42m-36 0 6-8m5 8 6-8m5 8 6-8"/>
    <g className="clap">
      <rect x="11" y="17" width="42" height="8" rx="2" fill="white"/>
      <path d="M17 17l6 8m5-8 6 8m5-8 6 8"/>
    </g>
    <path className="playTriangle" d="M29 39v8l7-4z" fill="currentColor" strokeWidth="1.7"/>
  </>
}
function Grow(){
  return <>
    <g className="sprout">
      <path d="M32 53V33C30 18 43 12 55 11c0 14-3 25-23 25M32 36l12-13"/>
      <path d="M32 44C16 47 9 36 8 23c15 0 25 7 24 21L19 33" fill="currentColor" fillOpacity=".13"/>
    </g>
    <path d="M20 54q12-4 24 0"/>
    <path className="sun" d="M20 8v10m-5-5h10"/>
  </>
}
const symbols={tech:Code,orators:Voice,story:Cinema,wellness:Grow}
export function Mark({club}){
  const Symbol=symbols[club]
  return Symbol?<span aria-hidden="true" className={'mark '+club}>
    <svg width="52" height="52" viewBox="0 0 64 64" fill="none" stroke="currentColor"
      strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><Symbol/></svg>
  </span>:null
}
export function MotionControl(){
  const [paused,setPaused]=useState(()=>{
    try{return localStorage.getItem('uki-pause')==='yes'}catch{return false}
  })
  useEffect(()=>{
    document.documentElement.classList.toggle('still',paused)
    return ()=>document.documentElement.classList.remove('still')
  },[paused])
  const label=paused?'Play animations':'Pause animations'
  return <button className="motionControl" type="button" title={label} aria-label={label} onClick={()=>{
    try{localStorage.setItem('uki-pause',paused?'no':'yes')}catch{}
    setPaused(!paused)
  }}>{paused?<Play size={17}/>:<Pause size={17}/>}</button>
}
