import type { CSSProperties } from 'react'
import type { CombatImpact } from './game/combat-feedback.ts'

export const IMPACT_AT = 145
export const COMBAT_DURATION = 475
export const REDUCED_DURATION = 300

export type CombatVisual = {
  kind: 'attack' | 'cast' | 'deploy' | 'end'
  source: DOMRect | null
  impacts: { impact: CombatImpact; rect: DOMRect }[]
  delay: number
}

function center(rect: DOMRect) {
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
}

export function CombatFx({ visual, landed }: { visual: CombatVisual; landed: boolean }) {
  const source = visual.source ? center(visual.source) : null
  const destination = visual.impacts[0] ? center(visual.impacts[0].rect) : null
  const dx = source && destination ? destination.x - source.x : 0
  const dy = source && destination ? destination.y - source.y : 0

  return <div className="combat-fx" aria-hidden="true">
    {source && destination && visual.kind !== 'end' && <span className={`combat-fx-trail ${visual.kind}`} style={{
      left: source.x, top: source.y, '--distance': `${Math.hypot(dx, dy)}px`, '--angle': `${Math.atan2(dy, dx)}rad`,
    } as CSSProperties} />}
    {visual.impacts.map(({ impact, rect }) => {
      const { x, y } = center(rect)
      const key = `${impact.target.side}-${impact.target.slot ?? 'core'}`
      return <div key={key} className="combat-fx-result">
        {landed && impact.defeated && impact.art !== undefined && <span className="combat-fx-ghost" style={{
          left: rect.left, top: rect.top, width: rect.width, height: rect.height,
        }}><span className="art" style={{ '--art-x': `${impact.art % 3 * 50}%`, '--art-y': `${Math.floor(impact.art / 3) * 100}%` } as CSSProperties} /></span>}
        <span className={`combat-fx-impact ${impact.kind}${impact.defeated ? ' ko' : ''}`} style={{
          left: x, top: y, '--fx-delay': `${visual.delay}ms`,
        } as CSSProperties}>
          {impact.amount !== 0 && <span className="combat-fx-number">{impact.kind === 'heal' ? '+' : '−'}{impact.amount}</span>}
        </span>
      </div>
    })}
  </div>
}
