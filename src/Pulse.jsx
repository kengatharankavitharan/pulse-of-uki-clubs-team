import React from 'react'

const waveform = 'M0 108h78l15-12 20 22 37-84 35 139 37-98 23 33h175'
const logoWaveform = 'M9 36h12l7-18 7 29 7-19 3 8h10'
const trail = [7, 6, 5, 4, 3, 2, 1, 0]

export function PulseSignal() {
  return (
    <div className="signalArt" aria-hidden="true">
      <svg viewBox="-28 8 476 224" focusable="false">
        <g fill="none" stroke="currentColor" strokeLinejoin="round">
          {trail.map(offset => (
            <path
              key={offset}
              d={waveform}
              transform={`translate(${-offset * 3} ${offset * 6})`}
              opacity={offset === 0 ? .55 : .38 - offset * .04}
              strokeWidth={offset === 0 ? 3 : 1.3}
            />
          ))}
          <path
            className="pulseSignalSweep"
            d={waveform}
            pathLength="100"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </g>
      </svg>
    </div>
  )
}

export function PulseLogo() {
  return <svg className="pulseLogo" width="43" height="43" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <rect width="64" height="64" rx="16" fill="#143b34"/>
    <path className="pulseLogoWave" d={logoWaveform} fill="none" stroke="#d4fc84" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
}
