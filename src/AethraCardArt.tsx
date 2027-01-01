import { useId, useLayoutEffect, useRef, useState } from 'react'
import type { Card, Timbre } from './game/aethra/cards.ts'
import { cardFrameVisual, cardVisual } from './aethra-visuals.ts'
import './aethra-visuals.css'

const palettes: Record<Timbre, [string, string, string]> = {
  'Térmico': ['#572b27', '#f18a50', '#ffe1a0'],
  'Cinético': ['#184d54', '#54cabc', '#bdfff0'],
  'Elétrico': ['#332b61', '#a18af0', '#e6dbff'],
  'Vibracional': ['#514026', '#d3a554', '#ffdf9b'],
  'Luminoso': ['#4c482b', '#e3d18b', '#fff6cd'],
  'Neutro': ['#304550', '#8ba8ac', '#e0d6b8'],
}

// Ilustrações vetoriais originais para o protótipo, construídas a partir do Timbre e do ID.
export function AethraCardArt({ card, loading = 'eager' }: { card: Card; loading?: 'eager' | 'lazy' }) {
  const art = cardVisual(card.id)
  const visual = cardFrameVisual(card)
  const [failed, setFailed] = useState('')
  const [loaded, setLoaded] = useState('')
  const element = useRef<HTMLSpanElement>(null)
  const src = art && failed !== art.src ? art.src : undefined
  useLayoutEffect(() => {
    // The frame belongs to the control, while its portrait remains inside the art window.
    // Inline decorative properties also survive the existing drag-ghost clone.
    const control = element.current?.closest<HTMLElement>('.ag-hand-card, .card-preview')
    if (!control) return
    const frame = visual.frame ? `url("${visual.frame.src}")` : 'none'
    control.style.setProperty('--aethra-frame', frame)
    control.style.setProperty('--aethra-accent', visual.accent)
    if (visual.costAnchor) {
      control.style.setProperty('--aethra-cost-x', `${visual.costAnchor[0]}%`)
      control.style.setProperty('--aethra-cost-y', `${visual.costAnchor[1]}%`)
    }
    return () => {
      if (control.style.getPropertyValue('--aethra-frame') === frame) control.style.removeProperty('--aethra-frame')
      if (control.style.getPropertyValue('--aethra-accent') === visual.accent) control.style.removeProperty('--aethra-accent')
      control.style.removeProperty('--aethra-cost-x')
      control.style.removeProperty('--aethra-cost-y')
    }
  }, [visual])
  return <span ref={element} className="aethra-card-art" data-card-art={card.id} data-timbre={card.timbre}
    data-frame={visual.key} data-frame-anchor={visual.costAnchor ? '' : undefined}
    data-art-loaded={Boolean(src && loaded === src) || undefined} aria-hidden="true">
    <VectorCardArt card={card} />
    {art && src && <img className="aethra-portrait" src={src} alt="" draggable={false} decoding="async" loading={loading}
      style={{ objectFit: art.fit, objectPosition: art.position }} onLoad={() => setLoaded(src)} onError={() => setFailed(src)} />}
  </span>
}

function VectorCardArt({ card }: { card: Card }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const [dark, mid, light] = palettes[card.timbre]
  const n = Number(card.id.slice(1)) || 1
  const fill = `url(#${uid}gem)`
  return <svg className="aethra-vector-art" viewBox="0 0 220 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <radialGradient id={uid + 'sky'} cx="50%" cy="44%" r="70%">
        <stop stopColor={dark} /><stop offset=".58" stopColor="#142932" /><stop offset="1" stopColor="#09141e" />
      </radialGradient>
      <linearGradient id={uid + 'gem'} x1="0" y1="0" x2="1" y2="1">
        <stop stopColor={light} /><stop offset=".4" stopColor={mid} /><stop offset="1" stopColor={dark} />
      </linearGradient>
      <radialGradient id={uid + 'halo'}>
        <stop stopColor={light} stopOpacity=".48" /><stop offset=".48" stopColor={mid} stopOpacity=".17" />
        <stop offset="1" stopColor={mid} stopOpacity="0" />
      </radialGradient>
      <pattern id={uid + 'lines'} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
        <path d="M0 0v7" stroke={mid} strokeWidth=".7" opacity=".17" />
      </pattern>
    </defs>
    <path d="M0 0h220v140H0z" fill={`url(#${uid}sky)`} />
    <path d="M0 0h220v140H0z" fill={`url(#${uid}lines)`} />
    <ellipse cx="110" cy="64" rx="75" ry="70" fill={`url(#${uid}halo)`} />
    <g fill={light} opacity=".65">
      {Array.from({ length: 25 }, (_, i) => <circle key={i} cx={(i * 47 + n * 13) % 220}
        cy={(i * 29 + n * 7) % 110} r={i % 5 === 0 ? 1.2 : .65} />)}
    </g>
    <g fill="none" stroke={mid} opacity=".36">
      <circle cx="110" cy="64" r="46" strokeWidth="1" /><circle cx="110" cy="64" r="52" strokeDasharray="2 4" />
      <path d="M0 91Q49 65 83 89T160 84T230 78M-10 99Q49 73 83 97T160 92T230 86" />
      <path d="m0 114 25-17 15 8 21-21 32 29 29-10 28 13 27-30 19 14 24-19v59H0Z" fill={dark} />
    </g>
    <g transform={`translate(110 63) rotate(${(n % 3 - 1) * 5})`} stroke={light} strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round">
      {card.timbre === 'Térmico' ? <>
        <path d="M0-41c6 17-9 25-4 37 6-7 15-13 17-25 17 19 22 36 12 51C13 42-13 43-27 27-39 12-28-6-18-18c-2 14 3 22 7 25-2-19 10-28 11-48Z" fill={fill} />
        <path d="M0-2c14 14 18 24 10 33-8 9-24 5-26-5-2-10 9-16 16-28Z" fill={light} opacity=".7" />
      </> : card.timbre === 'Cinético' ? <>
        <path d="M-36 10C-31-26 2-42 27-23 52-3 36 30 12 34-7 38-25 25-24 8-22-9-2-17 10-8c12 9 8 24-3 28-9 4-18-3-16-11 2-8 11-11 16-6" fill="none" stroke={light} strokeWidth="4" />
        <path d="M-38 23Q-15 44 9 39M-29-25Q-6-45 20-37" fill="none" stroke={mid} />
      </> : card.timbre === 'Elétrico' ? <>
        <path d="m8-41-35 47h23l-7 35 39-53H5l3-29Z" fill={fill} />
        <path d="m-35-20-8 12 11-2m61 28 11-14-10 1M-2-31l-9 13" fill="none" />
      </> : card.timbre === 'Vibracional' ? <>
        <circle r="33" fill={fill} opacity=".65" /><circle r="26" fill="none" /><circle r="17" fill="none" />
        <circle r="7" fill={light} /><path d="M-43 0h8m70 0h8M0-42v8m0 68v8" fill="none" />
      </> : card.timbre === 'Luminoso' ? <>
        <path d="m0-42 9 31 31 11-31 9-9 33-10-33-30-9 30-11Z" fill={fill} />
        <path d="m0-23 5 18 18 5-18 5-5 20-6-20-17-5 17-5Z" fill={light} />
      </> : <>
        <path d="m0-38 29 16 8 34-25 24-32-3-18-27 10-30Z" fill={fill} />
        <path d="m0-38 12 32 25 18-37 24-13-30-25 4m25-4 13-44 12 32-12 42" fill="none" />
      </>}
    </g>
    <g className="aethra-vector-trim" fill="none" stroke={light} opacity=".45" strokeWidth="1">
      <path d="M8 22V8h15m174 0h15v14M8 118v14h15m174 0h15v-14" />
      <path d={card.kind === 'scenario' ? 'M25 110Q110-25 195 110' : 'M25 124Q110 108 195 124'} />
    </g>
  </svg>
}
