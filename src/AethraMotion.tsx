import { useEffect, useLayoutEffect, useRef, type CSSProperties } from 'react'
import { AethraCardArt } from './AethraCardArt.tsx'
import { cardText, getCard } from './game/aethra/cards.ts'
import { isReducedMotion } from './motion.ts'
import { IMPACT_AT, COMBAT_DURATION } from './CombatFx.tsx'
import './combat-motion.css'
import './aethra-motion.css'

export { IMPACT_AT, COMBAT_DURATION, REDUCED_DURATION, SPELL_REVEAL } from './CombatFx.tsx'

type Side = 'player' | 'opponent'
export type AethraDraw = { side: Side; index: number }
export type AethraVisual = {
  kind: 'attack' | 'cast' | 'deploy' | 'end'
  source: DOMRect | null
  target?: DOMRect
  cardId?: string
  impacts: { rect: DOMRect; kind: 'damage' | 'heal' | 'deploy' | 'other'; amount: number; defeated?: boolean; cardId?: string }[]
  lead?: number
  tempo?: number
}

const bounds = (rect: DOMRect): CSSProperties => ({
  left: rect.left, top: rect.top, width: rect.width, height: rect.height,
})

function center(rect: DOMRect) {
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
}

function flightTransform(x: number, y: number, width: number, height: number, sx: number, sy: number, angle: number, turn = 0) {
  return `translate3d(${x - width / 2}px, ${y - height / 2}px, 0) rotate(${angle}deg) scale(${sx}, ${sy}) perspective(800px) rotateY(${turn}deg)`
}

// Mesmos tempos, curvas, giro e trajeto de compra usados no Nexus.
export function AethraDrawMotion({ cards, hand, onComplete, speed = 'normal' }: {
  cards: AethraDraw[]; hand: string[]; onComplete: () => void; speed?: 'normal' | 'fast'
}) {
  const layer = useRef<HTMLDivElement>(null)
  const done = useRef(onComplete)
  done.current = onComplete

  useLayoutEffect(() => {
    const root = layer.current
    if (!root) return
    if (isReducedMotion()) { done.current(); return }

    let active = true
    const animations: Animation[] = []
    const targets: HTMLElement[] = []
    const flights: HTMLElement[] = []
    const order = { player: 0, opponent: 0 }
    const opening = cards.some(c => c.side === 'player') && cards.some(c => c.side === 'opponent')

    for (const { side, index } of cards) {
      const deck = document.querySelector<HTMLElement>(`[data-draw-deck="${side}"]`)
      const target = document.querySelector<HTMLElement>(`[data-draw-hand="${side}-${index}"]`)
      if (!deck || !target) continue
      const from = deck.getBoundingClientRect()
      const to = target.getBoundingClientRect()
      const targetWidth = target.offsetWidth
      const targetHeight = target.offsetHeight
      if (!targetWidth || !targetHeight) continue

      const showcase = side === 'player' && !opening && order[side] === 0 && Boolean(hand[index])
      const width = showcase ? Math.min(250, Math.max(142, innerWidth * .48), (innerHeight - 28) / 1.42, innerWidth - 24) : targetWidth
      const height = showcase ? width * 1.42 : targetHeight
      const flight = target.cloneNode(true) as HTMLElement
      flight.removeAttribute('data-draw-pending')
      flight.removeAttribute('data-draw-hand')
      flight.setAttribute('aria-hidden', 'true')
      flight.inert = true
      flight.classList.add('draw-flight')
      if (showcase) flight.classList.add('draw-showcase')
      Object.assign(flight.style, { width: `${width}px`, height: `${height}px`, visibility: 'visible' })
      let back: HTMLSpanElement | null = null
      if (side === 'player') {
        back = document.createElement('span')
        back.className = 'draw-card-back'
        flight.appendChild(back)
      }
      let reading: HTMLSpanElement | null = null
      if (showcase) {
        const copy = flight.querySelector('.hand-copy')
        if (copy) {
          reading = document.createElement('span')
          reading.className = 'draw-reading'
          reading.textContent = cardText(getCard(hand[index]!))
          copy.querySelector('strong')?.after(reading)
        }
      }
      root.appendChild(flight)
      flights.push(flight)
      targets.push(target)
      const { x: x0, y: y0 } = center(from)
      const { x: x1, y: y1 } = center(to)
      const transform = getComputedStyle(target).transform
      const matrix = transform === 'none' ? null : new DOMMatrixReadOnly(transform)
      const angle = matrix ? Math.atan2(matrix.b, matrix.a) * 180 / Math.PI : 0
      const t = (x: number, y: number, sx: number, sy: number, rotation: number, turn = 0) => flightTransform(x, y, width, height, sx, sy, rotation, turn)
      const start = t(x0, y0, from.width / width, from.height / height, side === 'player' ? -12 : 12)
      const finish = t(x1, y1, targetWidth / width, targetHeight / height, angle)
      const number = order[side]++
      const duration = speed === 'fast' ? (showcase ? 480 : 340) : (showcase ? 1050 : 560)
      const delay = number * (speed === 'fast' ? 80 : 120)
      const timing = { duration, delay, easing: 'linear', fill: 'both' as const }
      let frames: Keyframe[]
      if (showcase) {
        const hx = innerWidth - width / 2 - Math.max(10, Math.min(30, innerWidth * .025))
        const hy = Math.max(height / 2 + 10, Math.min(innerHeight - height / 2 - 10, innerHeight * .43))
        const fx = Math.max(width / 2 + 6, Math.min(innerWidth - width / 2 - 6, x0 + (hx - x0) * .45 - 30))
        const fy = Math.max(height / 2 + 6, Math.min(innerHeight - height / 2 - 6, y0 + (hy - y0) * .45 - 16))
        frames = [
          { transform: start, opacity: 1, easing: 'cubic-bezier(.35,0,.8,.55)' },
          { transform: t(fx, fy, .55, .55, -7, -90), offset: .17 },
          { transform: t(fx, fy, .55, .55, -7, 90), offset: .171, easing: 'cubic-bezier(.18,.7,.24,1)' },
          { transform: t(hx, hy, 1, 1, 0), offset: .38 },
          { transform: t(hx, hy, 1, 1, 0), offset: .74, easing: 'cubic-bezier(.2,.65,.25,1)' },
          { transform: t(hx + (x1 - hx) * .55, hy + (y1 - hy) * .55 - 18, .55 + .45 * targetWidth / width, .55 + .45 * targetHeight / height, angle * .55), offset: .88 },
          { transform: finish },
        ]
      } else {
        const mx = Math.max(width / 2 + 5, Math.min(innerWidth - width / 2 - 5, (x0 + x1) / 2))
        const my = Math.max(height / 2 + 5, Math.min(innerHeight - height / 2 - 5, (y0 + y1) / 2 - 30))
        frames = [
          { transform: start, opacity: .85, easing: 'cubic-bezier(.2,.7,.25,1)' },
          ...(back ? [
            { transform: t(x0 + (mx - x0) * .8, y0 + (my - y0) * .8, targetWidth / width, targetHeight / height, -7, -90), offset: .3 },
            { transform: t(x0 + (mx - x0) * .8, y0 + (my - y0) * .8, targetWidth / width, targetHeight / height, -7, 90), offset: .301, easing: 'cubic-bezier(.2,.65,.25,1)' },
          ] : []),
          { transform: t(mx, my, .85, .85, side === 'player' ? -5 : 5), offset: .53, easing: 'cubic-bezier(.18,.72,.24,1)' },
          { transform: finish },
        ]
      }
      const animation = flight.animate(frames, timing)
      if (back) {
        const flip = showcase ? .17 : .3
        animations.push(back.animate([{ opacity: 1 }, { opacity: 1, offset: flip }, { opacity: 0, offset: flip + .001 }, { opacity: 0 }], timing))
      }
      if (reading) animations.push(reading.animate([
        { opacity: 0 }, { opacity: 0, offset: .17 }, { opacity: 1, offset: .38 },
        { opacity: 1, offset: .74 }, { opacity: 0, offset: .95 }, { opacity: 0 },
      ], timing))
      animations.push(animation)
      void animation.finished.then(() => {
        if (!active) return
        target.style.visibility = 'visible'
        flight.remove()
      }).catch(() => {})
    }
    void Promise.all(animations.map(a => a.finished)).then(() => { if (active) done.current() }).catch(() => {})
    return () => {
      active = false
      animations.forEach(a => a.cancel())
      flights.forEach(f => f.remove())
      targets.forEach(t => { t.style.visibility = '' })
    }
  }, [cards, hand, speed])

  return <div className="draw-layer" ref={layer} aria-hidden="true" />
}

export function AethraCombatMotion({ visual, landed }: { visual: AethraVisual; landed: boolean }) {
  const reduced = isReducedMotion()
  const source = visual.source ? center(visual.source) : null
  const first = visual.impacts[0]
  const destination = visual.target ? center(visual.target) : first ? center(first.rect) : null
  const dx = source && destination ? destination.x - source.x : 0
  const dy = source && destination ? destination.y - source.y : 0
  const distance = Math.hypot(dx, dy)
  const bend = Math.min(25, distance * .12)
  const travel = {
    '--motion-dx': `${dx}px`, '--motion-dy': `${dy}px`, '--motion-angle': `${Math.atan2(dy, dx)}rad`,
    '--aethra-arc-x': `${Math.abs(dx) < 12 ? bend * .55 : 0}px`, '--aethra-arc-y': `${-bend}px`,
    '--aethra-lean': `${dx < 0 ? -1 : 1}`,
  } as CSSProperties
  const card = visual.cardId ? getCard(visual.cardId) : null
  const tempo = visual.tempo ?? 1
  const impactTime = Math.round(IMPACT_AT * tempo)

  useLayoutEffect(() => {
    if (visual.kind !== 'attack' || !visual.source || !visual.cardId || reduced) return
    const rect = visual.source
    const slot = Array.from(document.querySelectorAll<HTMLElement>('[data-combat-anchor]')).find(element => {
      const r = element.getBoundingClientRect()
      return Math.abs(r.left - rect.left) < 1 && Math.abs(r.top - rect.top) < 1 &&
        Math.abs(r.width - rect.width) < 1 && Math.abs(r.height - rect.height) < 1
    })
    if (!slot) return
    const previous = slot.style.opacity
    slot.style.opacity = '0'
    return () => { slot.style.opacity = previous }
  }, [visual.kind, visual.source, visual.cardId, reduced])

  useEffect(() => {
    if (!landed || visual.kind !== 'attack' || reduced) return
    const field = document.querySelector<HTMLElement>('.battlefield')
    if (!field?.animate) return
    const shake = field.animate([
      { backgroundPosition: '50% 50%' }, { backgroundPosition: 'calc(50% - 1.5px) calc(50% + 1px)' },
      { backgroundPosition: 'calc(50% + 1.5px) calc(50% - 1px)' }, { backgroundPosition: '50% 50%' },
    ], { duration: 150, easing: 'cubic-bezier(.2,.7,.3,1)' })
    return () => shake.cancel()
  }, [landed, visual.kind, reduced])

  const targetHasImpact = Boolean(visual.target && visual.impacts.some(impact =>
    Math.abs(impact.rect.left - visual.target!.left) < 1 && Math.abs(impact.rect.top - visual.target!.top) < 1))
  const sigilX = source ? Math.max(27, Math.min(innerWidth - 27, source.x)) : 0
  const sigilY = source ? Math.max(27, Math.min(innerHeight - 27, source.y)) : 0
  return <div className="combat-fx motion-layer aethra-motion" data-timbre={card?.timbre} aria-hidden="true" style={{
    '--motion-lead': `${visual.lead ?? 0}ms`, '--motion-impact': `${impactTime}ms`,
    '--motion-duration': `${Math.round(COMBAT_DURATION * tempo)}ms`,
    '--motion-reveal-duration': `${Math.round(visual.lead ? visual.lead + 650 * tempo : 850 * tempo)}ms`,
    '--aethra-motion-tempo': tempo,
  } as CSSProperties}>
    {!reduced && card && visual.kind === 'cast' && source && <span className="aethra-cast-sigil"
      style={{ left: sigilX, top: sigilY }}><AethraCardArt card={card} /></span>}
    {!reduced && visual.kind === 'attack' && visual.source && destination && card &&
      <span className="motion-attacker" style={{ ...bounds(visual.source), ...travel }}><AethraCardArt card={card} /></span>}
    {!reduced && visual.kind === 'cast' && source && destination && <>
      {Boolean(visual.lead) && <span className="motion-cast-charge" style={{ left: source.x, top: source.y }} />}
      <span className={'motion-projectile' + (first?.kind === 'heal' ? ' heal' : '')} style={{ left: source.x, top: source.y, ...travel }} />
    </>}
    {!reduced && visual.kind === 'cast' && visual.target && !targetHasImpact &&
      <span className="aethra-target-pulse" style={{ ...bounds(visual.target),
        '--pulse-delay': `${(visual.lead ?? 0) + impactTime}ms` } as CSSProperties} />}
    {visual.impacts.map((impact, index) => {
      const { x, y } = center(impact.rect)
      const from = source ? { x: source.x - x, y: source.y - y } : { x: 0, y: -25 }
      const delay = { '--motion-delay': `${(visual.lead ?? 0) + impactTime}ms` } as CSSProperties
      return <div key={index} className="motion-result" style={delay}>
        {!reduced && impact.kind === 'deploy' && impact.cardId && <>
          <span className="motion-deploy" style={{ ...bounds(impact.rect),
            '--origin-x': `${from.x}px`, '--origin-y': `${from.y}px`,
            '--origin-scale-x': visual.source ? Math.max(.5, visual.source.width / impact.rect.width) : 1.18,
            '--origin-scale-y': visual.source ? Math.max(.5, visual.source.height / impact.rect.height) : 1.18,
          } as CSSProperties}><AethraCardArt card={getCard(impact.cardId)} /></span>
          <span className="motion-morph-flash" style={bounds(impact.rect)} />
        </>}
        {!reduced && landed && impact.defeated && impact.cardId && <span className="combat-fx-ghost motion-remains" style={bounds(impact.rect)}>
          <AethraCardArt card={getCard(impact.cardId)} /><span className="motion-skull">☠</span>
        </span>}
          <span className={`motion-impact ${impact.kind === 'other' ? 'damage' : impact.kind}${impact.defeated ? ' ko' : ''}`} style={{ left: x, top: y, ...travel }}>
          {!reduced && <><span className="motion-ring" /><span className="motion-burst" />
            {(impact.kind === 'damage' || impact.kind === 'other') && <span className="aethra-hit-streak" />}
            {Array.from({ length: 8 }, (_, i) => {
              const angle = i * Math.PI / 4
              return <i key={i} className="motion-shard" style={{
                '--shard-x': `${Math.cos(angle) * (32 + i % 3 * 8)}px`, '--shard-y': `${Math.sin(angle) * (32 + i % 3 * 8)}px`,
                '--shard-angle': `${i * 45}deg`,
              } as CSSProperties} />
            })}</>}
          {impact.amount !== 0 && <span className="combat-fx-number motion-number">{impact.kind === 'heal' ? '+' : '−'}{impact.amount}</span>}
        </span>
      </div>
    })}
  </div>
}
