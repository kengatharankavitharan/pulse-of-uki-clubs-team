import React from 'react'

const waveform = 'M0 108h78l15-12 20 22 37-84 35 139 37-98 23 33h175'
const logoWaveform = 'M9 36h12l7-18 7 29 7-19 3 8h10'
const trail = [7, 6, 5, 4, 3, 2, 1, 0]

export function PulseSignal() {
  return <div className="signalArt" aria-hidden="true">
    <svg viewBox="0 0 420 220" focusable="false">
      <defs><path id="pulse-monitor-wave" d={waveform}/></defs>
      <g className="pulseSignalTrack" fill="none" stroke="currentColor" strokeLinejoin="round">
        {trail.map(offset => <g
          key={offset}
          transform={`translate(${-offset * 3} ${offset * 6})`}
          opacity={1 - offset * .105}
          strokeWidth={offset ? 1.3 : 3.5}
          className={offset ? undefined : 'pulseSignalLead'}
        >
          {[0, 420, 840].map(x => <use key={x} href="#pulse-monitor-wave" x={x}/>)}
        </g>)}
      </g>
    </svg>
  </div>
}

export function PulseLogo() {
  return <svg className="pulseLogo" width="43" height="43" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <rect width="64" height="64" rx="16" fill="#143b34"/>
    <path className="pulseLogoWave" d={logoWaveform} fill="none" stroke="#d4fc84" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
}
