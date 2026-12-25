import React, {memo, useEffect, useState} from 'react'
import './christmas.css'

export function FestiveLogo({children}) {
  return <span className="noelLogo">
    {children}
    <svg aria-hidden="true" className="noelHat" viewBox="0 0 48 34">
      <path fill="#b71839" d="M7 23Q8 13 14 9Q25 0 39 25Z"/>
      <path fill="#ef3848" d="M6 21C9 -1 27 -6 42 21L14 27L18 12Q10 13 6 21"/>
      <path fill="#bb1533" d="M15 24Q25 20 27 10Q30 17 42 21Z"/>
      <g fill="#fff" stroke="#d4e3f6" strokeWidth="1.2">
        <rect x="11" y="21" width="35" height="9" rx="4.5" transform="rotate(-10 28 25)"/>
        <circle cx="6" cy="22" r="5"/>
      </g>
    </svg>
    <span aria-hidden="true" className="noelGlimmer"/>
  </span>
}

export const Garland = memo(function Garland() {
  return <div className="noelGarland" aria-hidden="true">
    {Array.from({length:10}, (_,i)=><span key={i}>
      <i/><i/><i/><i/>
    </span>)}
  </div>
})

// A fixed sequence keeps particles in the same place across schedule refreshes.
export const Snowfall = memo(function Snowfall() {
  return <div className="noelSnow" aria-hidden="true">
    {Array.from({length:56}, (_,i)=><i key={i} style={{
      left: (i*61.8034 % 100)+'%',
      width: (2+i*13%5)+'px',
      opacity: .38+(i*7%11)/25,
      animationDuration: (11+i*7%16)+'s',
      animationDelay: -(i*4.29%26)+'s',
      '--drift': (i*29%106-53)+'px'
    }}/>)}
  </div>
})

export function TreeIcon() {
  return <svg viewBox="0 0 20 24" fill="none" className="noelTree" aria-hidden="true">
    <path d="M9 18h2v5H9z" fill="#975023"/>
    <path d="M10 3 4 11h3l-5 5h4l-5 5h18l-5-5h4l-5-5h3Z" fill="#057957"/>
    <path d="m10 0 1.3 2.7 3 .4-2.2 2 .5 3L10 6.6 7.4 8l.5-3-2.2-2 3-.4Z" fill="#f6a916"/>
    <circle cx="8" cy="13" r="1.2" fill="#ffdf7b"/><circle cx="13" cy="18" r="1.3" fill="#fff"/>
  </svg>
}

export function ChristmasNote() {
  return <div className="noelNote"><TreeIcon/><strong>Merry Christmas!</strong><span>25 Dec</span></div>
}

function Sleigh() {
  return <g className="noelFlight">
    <path d="M41 36Q80 50 112 35T167 52M100 30Q142 26 172 53" fill="none" stroke="#ffda83" strokeWidth="1.4"/>
    {[0,1].map(n=><g key={n} transform={n?'translate(68 -5)':'translate(6 5)'}>
      <g stroke="#ffe7ba" strokeWidth="2.6" strokeLinecap="round" fill="none">
        <path d="M16 20 9 14 7 5M9 14 3 11M14 17 15 9M20 19 25 13 25 5M25 13 31 10"/>
      </g>
      <g fill="#ac5736">
        <path d="M4 24 13 18 30 18 24 23 31 27 Q45 23 53 30L60 26 56 34 Q48 41 36 37L23 36 18 26Q5 30 4 24Z"/>
        <path d="M26 34 17 40 4 37 15 44 34 36M31 33 22 46 12 47 25 49 37 36M45 35 53 45 66 47 57 42 53 33M42 35 45 48 55 53 49 46 50 35"/>
      </g>
      <path d="M18 26 26 23 28 26 20 30Z" fill="#f0463e"/>
      <circle cx="14" cy="22" r="1.3" fill="#201628"/><circle cx="5" cy="24" r="2.6" fill="#ff4a42"/>
      <path d="M25 30 32 35 28 35Z" fill="#ffe6b5"/>
    </g>)}
    <path fill="#c27a30" d="M199 52Q190 27 213 23L207 16 224 19 220 24Q240 39 227 54Z"/>
    <path fill="#e93139" d="M164 49Q178 22 195 31Q207 41 203 55ZM176 22Q190 -8 208 23L194 16 192 25Z"/>
    <circle cx="208" cy="23" r="4.5" fill="white"/>
    <circle cx="184" cy="24" r="10" fill="#f3aa83"/>
    <path fill="white" d="M171 20Q181 13 196 18L196 23Q183 19 171 25ZM171 27Q183 32 192 24Q192 41 177 41Z"/>
    <circle cx="179" cy="24" r="1.4" fill="#29162b"/>
    <path d="M152 48 174 52 183 47 197 51 234 38Q235 70 172 64L163 55Z" fill="#d7283c" stroke="#ffdc81" strokeWidth="2.5"/>
    <path d="M179 65 176 71M213 61 218 68M159 65Q153 74 171 73L233 67" fill="none" stroke="#ffdc81" strokeWidth="3" strokeLinecap="round"/>
  </g>
}

function WinterScene({fly}) {
  return <svg className="noelScene" aria-hidden="true" viewBox="0 0 540 184" preserveAspectRatio="xMidYMax meet">
    <defs>
      <radialGradient id="noelHalo">
        <stop stopColor="#ffeab2" stopOpacity=".62"/><stop offset="1" stopColor="#7be5e0" stopOpacity="0"/>
      </radialGradient>
      <path id="noelFir" d="M0 0 -13 26 -7 24 -21 43 -13 41 -29 65 -16 60 -36 86 Q0 96 36 86 L17 60 29 65 13 41 21 43 7 24 13 26Z"/>
      <path id="noelStar" d="M0 -6Q.7 -1 5 0Q.7 1 0 6Q-.7 1 -5 0Q-.7 -1 0 -6" fill="#fff2ba"/>
    </defs>
    <ellipse cx="216" cy="60" rx="92" ry="60" fill="url(#noelHalo)"/>
    <circle cx="216" cy="60" r="35" fill="#fff2c5"/>
    {[ [52,58],[125,27],[101,86],[279,21],[308,78],[357,37],[483,52],[516,24] ].map(([x,y])=>
      <use key={x} href="#noelStar" x={x} y={y} className="noelSpark"/>)}
    <path fill="#4689a6" d="M0 161 117 90 144 104 175 81 240 115 319 62 382 98 459 58 540 80V185H0Z"/>
    <path fill="#ade1ea" d="M85 110 117 90 144 104 117 98 115 103 111 100ZM274 92 319 62 359 85 328 77 319 82 312 74Z"/>
    {fly && <Sleigh/>}
    <path fill="#1d5e77" d="M0 150Q125 96 212 120T402 96L540 78V184H0Z"/>
    {[ [53,106,.8],[89,84,1.1],[121,105,.73],[149,100,.7],[180,115,.5],[365,82,.88],[390,57,1.25],[500,92,.85],[534,38,1.54] ].map(([x,y,k])=>
      <use key={x} href="#noelFir" transform={`translate(${x} ${y}) scale(${k})`} fill="#0a4155"/>)}
    <path d="M0 164Q126 111 278 135T540 116V185H0Z" fill="#c1e2ef"/>
    <g transform="translate(225 88)">
      <path d="M6 28H112V68H6Z" fill="#88402b"/><path d="M10 30 35 6 62 27V66H10Z" fill="#b95639"/>
      <path fill="#873934" d="M79 19V-5H92V24Z"/><path fill="white" d="M76 -8H95V-2H76Z"/>
      <path d="M0 32 36 0 98 0 126 32H64L34 10 10 32Z" fill="#472b37"/>
      <path d="M-1 32 34 1H96L124 28H65L34 5Z" fill="#f8fcfe" stroke="#f8fcfe" strokeWidth="5" strokeLinejoin="round"/>
      <path d="M34 3H96L121 26H67Z" fill="#c6e2f6"/>
      <g fill="#ffcb66" stroke="#5c352c" strokeWidth="2">
        <path d="M27 68V40H43V68M70 39H84V54H70ZM91 39H105V54H91Z"/>
        <path d="M77 39V54M98 39V54M70 46H105"/><circle cx="35" cy="25" r="6"/>
      </g>
      {[67,76,85,94,103,112].map(x=><circle key={x} cx={x} cy="33" r="1.8" fill="#fff3ad"/>)}
    </g>
    <path d="M0 175Q104 144 219 153T540 128V185H0Z" fill="#f2fbff"/>
    <path d="M265 155Q345 167 296 184H214Q308 164 258 155" fill="#adcfe5"/>
    <g transform="translate(445 32)">
      <use href="#noelFir" transform="scale(1.44)" fill="#074d49"/>
      <use href="#noelFir" transform="scale(1.18)" fill="#0a7860"/>
      <path d="M-19 35Q2 49 21 33M-27 61Q0 75 28 57M-38 90Q1 111 40 87M-49 123Q0 141 49 123" stroke="#e1f6ff" strokeWidth="5" strokeLinecap="round" fill="none"/>
      <path d="M-17 31Q-4 48 28 51M-28 58Q-19 73 39 83M-40 86Q-30 101 50 116" stroke="#ffd889" strokeWidth="1.8" fill="none"/>
      {[[-10,30],[9,26],[1,51],[-21,53],[23,56],[14,74],[-9,79],[-26,77],[32,86],[-37,111],[5,115],[28,110],[-13,103]].map(([x,y],i)=>
        <circle key={x} cx={x} cy={y} r={i%2?3.2:4.2} fill={i%2?'#ffda69':'#fa4544'}/>)}
      <circle r="30" fill="url(#noelHalo)"/>
      <path fill="#ffdd79" stroke="#ffefb2" d="M0 -13 4 -4 14 -3 6 3 9 13 0 7 -9 13 -6 3 -14 -3 -4 -4Z"/>
    </g>
    <g transform="translate(377 141)">
      <path fill="#dc3243" d="M0 3H29V28H0Z"/><path fill="#ffb935" d="M26 12H49V30H26Z"/>
      <path stroke="#fff1ae" strokeWidth="5" d="M14 3V28M37 12V30M-2 7H31M24 16H51"/>
    </g>
    <path d="M367 185Q440 153 540 164V185Z" fill="#d6ecfa"/>
  </svg>
}

// One flight per page load, even when navigating back from the calendar.
let lastFlight
export const ChristmasBanner = memo(function ChristmasBanner({day}) {
  const [fly] = useState(() => lastFlight !== day)
  useEffect(() => { lastFlight = day }, [day])
  const until = 25 - Number(day.slice(-2))
  return <section className="noelBanner" aria-label="Christmas greetings">
    <div className="noelCopy">
      {until > 0 && <span>{until} {until===1?'day':'days'} until Christmas</span>}
      <h2>Merry Christmas, <em>UKI Family!</em></h2>
      <p>May your holidays be filled with joy, laughter and new beginnings.</p>
    </div>
    <WinterScene fly={fly}/>
  </section>
})
