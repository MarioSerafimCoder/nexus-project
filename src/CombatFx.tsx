import { useEffect, useLayoutEffect, type CSSProperties } from 'react'
import type { CombatImpact } from './game/combat-feedback.ts'
import { cardText, getCard } from './game/cards.ts'
import './combat-motion.css'

export const IMPACT_AT = 390
export const COMBAT_DURATION = 1050
export const REDUCED_DURATION = 180
export const SPELL_REVEAL = 650

export type CombatVisual = {
  kind: 'attack' | 'cast' | 'deploy' | 'end'
  source: DOMRect | null
  sourceArt?: number
  playedCard?: string
  impacts: { impact: CombatImpact; rect: DOMRect }[]
  delay: number
  lead?: number
}

function center(rect: DOMRect) {
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
}

function bounds(rect: DOMRect): CSSProperties {
  return { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
}

function art(index: number): CSSProperties {
  return { '--motion-art-x': `${index % 3 * 50}%`, '--motion-art-y': `${Math.floor(index / 3) * 100}%` } as CSSProperties
}

export function CombatFx({ visual, landed }: { visual: CombatVisual; landed: boolean }) {
  const source = visual.source ? center(visual.source) : null
  const first = visual.impacts[0]
  const destination = first ? center(first.rect) : null
  const dx = source && destination ? destination.x - source.x : 0
  const dy = source && destination ? destination.y - source.y : 0
  const travel = { '--motion-dx': `${dx}px`, '--motion-dy': `${dy}px`, '--motion-angle': `${Math.atan2(dy, dx)}rad` } as CSSProperties
  const revealed = visual.playedCard ? getCard(visual.playedCard) : null

  useLayoutEffect(() => {
    if (visual.kind !== 'attack' || visual.sourceArt === undefined || !visual.source ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const sourceRect = visual.source
    const sourceSlot = Array.from(document.querySelectorAll<HTMLElement>('[data-combat-anchor]')).find((element) => {
      const rect = element.getBoundingClientRect()
      return Math.abs(rect.left - sourceRect.left) < 1 && Math.abs(rect.top - sourceRect.top) < 1 &&
        Math.abs(rect.width - sourceRect.width) < 1 && Math.abs(rect.height - sourceRect.height) < 1
    })
    if (!sourceSlot) return
    const previous = sourceSlot.style.opacity
    sourceSlot.style.opacity = '0'
    return () => { sourceSlot.style.opacity = previous }
  }, [visual.kind, visual.source, visual.sourceArt])

  useEffect(() => {
    if (!landed || visual.kind !== 'attack' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const battlefield = document.querySelector<HTMLElement>('.battlefield')
    if (!battlefield?.animate) return
    // Keep interactive elements stationary during impact to preserve hit testing.
    const shake = battlefield.animate([
      { backgroundPosition: '50% 50%' },
      { backgroundPosition: 'calc(50% - 1.5px) calc(50% + 1px)' },
      { backgroundPosition: 'calc(50% + 1.5px) calc(50% - 1px)' },
      { backgroundPosition: '50% 50%' },
    ], { duration: 150, easing: 'cubic-bezier(.2,.7,.3,1)' })
    return () => shake.cancel()
  }, [landed, visual.kind])

  return <div className="combat-fx motion-layer" aria-hidden="true" style={{
    '--motion-lead': `${visual.lead ?? 0}ms`,
    '--motion-impact': `${IMPACT_AT}ms`,
    '--motion-duration': `${COMBAT_DURATION}ms`,
    '--motion-reveal-duration': `${visual.lead ? visual.lead + 650 : 850}ms`,
  } as CSSProperties}>
    {revealed && <span className={`motion-reveal${visual.lead ? ' spell-reveal' : ''}`}>
      <span className="motion-reveal-cost">{revealed.cost}</span>
      <span className="art" style={{ '--art-x': `${revealed.art % 3 * 50}%`, '--art-y': `${Math.floor(revealed.art / 3) * 100}%` } as CSSProperties} />
      <strong>{revealed.name}</strong>
      <span>{cardText(revealed)}</span>
    </span>}
    {visual.kind === 'attack' && visual.source && visual.sourceArt !== undefined && destination
      ? <span className="motion-attacker" style={{ ...bounds(visual.source), ...travel }}>
          <span className="motion-art" style={art(visual.sourceArt)} />
        </span>
      : source && destination && visual.kind === 'attack' &&
        <span className={`combat-fx-trail ${visual.kind}`} style={{
          left: source.x, top: source.y, '--distance': `${Math.hypot(dx, dy)}px`, '--angle': `${Math.atan2(dy, dx)}rad`,
        } as CSSProperties} />}
    {visual.kind === 'cast' && source && destination && <>
      {Boolean(visual.lead) && <span className="motion-cast-charge" style={{ left: source.x, top: source.y }} />}
      <span className={`motion-projectile${first?.impact.kind === 'heal' ? ' heal' : ''}`} style={{
        left: source.x, top: source.y, ...travel,
      }} />
    </>}
    {visual.impacts.map(({ impact, rect }) => {
      const { x, y } = center(rect)
      const key = `${impact.target.side}-${impact.target.slot ?? 'core'}`
      const delay = { '--motion-delay': `${visual.delay}ms` } as CSSProperties
      const from = source ? { x: source.x - x, y: source.y - y } : { x: 0, y: -25 }
      return <div key={key} className="motion-result" style={delay}>
        {impact.kind === 'deploy' && impact.art !== undefined && <>
          <span className="motion-deploy" style={{
            ...bounds(rect), '--origin-x': `${from.x}px`, '--origin-y': `${from.y}px`,
            '--origin-scale-x': visual.source ? Math.max(.5, visual.source.width / rect.width) : 1.18,
            '--origin-scale-y': visual.source ? Math.max(.5, visual.source.height / rect.height) : 1.18,
          } as CSSProperties}><span className="motion-art" style={art(impact.art)} /></span>
          <span className="motion-morph-flash" style={bounds(rect)} />
        </>}
        {landed && impact.defeated && impact.art !== undefined && <span className="combat-fx-ghost motion-remains" style={bounds(rect)}>
          <span className="motion-art" style={art(impact.art)} />
          <span className="motion-skull">☠</span>
        </span>}
        <span className={`motion-impact ${impact.kind}${impact.defeated ? ' ko' : ''}`} style={{ left: x, top: y }}>
          <span className="motion-ring" />
          <span className="motion-burst" />
          {Array.from({ length: 8 }, (_, i) => {
            const angle = i * Math.PI / 4
            return <i key={i} className="motion-shard" style={{
              '--shard-x': `${Math.cos(angle) * (32 + i % 3 * 8)}px`,
              '--shard-y': `${Math.sin(angle) * (32 + i % 3 * 8)}px`,
              '--shard-angle': `${i * 45}deg`,
            } as CSSProperties} />
          })}
          {impact.amount !== 0 && <span className="combat-fx-number motion-number">{impact.kind === 'heal' ? '+' : '−'}{impact.amount}</span>}
        </span>
      </div>
    })}
  </div>
}
