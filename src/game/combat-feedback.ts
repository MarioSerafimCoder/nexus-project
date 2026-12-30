import { targetHealth, unitCard } from './engine.ts'
import type { Action, Match, Target } from './engine.ts'

export type CombatImpact = {
  target: Target
  kind: 'damage' | 'heal' | 'deploy'
  amount: number
  defeated: boolean
  art?: number
}

export type CombatFeedback = {
  source: Target | null
  kind: Action['kind']
  impacts: CombatImpact[]
}

function healthImpact(before: Match, after: Match, target: Target): CombatImpact[] {
  const health = targetHealth(after, target)
  const change = health - targetHealth(before, target)
  if (change === 0) return []

  const unit = target.slot === null ? null : before.sides[target.side].board[target.slot]
  return [{
    target,
    kind: change < 0 ? 'damage' : 'heal',
    amount: Math.abs(change),
    defeated: health === 0,
    ...(unit ? { art: unitCard(unit).art } : {}),
  }]
}

export function combatFeedback(before: Match, after: Match, action: Action): CombatFeedback | null {
  if (before === after) return null

  let source: Target | null = null
  let impacts: CombatImpact[]
  switch (action.kind) {
    case 'attack':
      source = { side: before.active, slot: action.slot }
      impacts = [
        ...healthImpact(before, after, action.target),
        ...healthImpact(before, after, source),
      ]
      break
    case 'cast':
      // Draw tactics can cause fatigue damage even without a selected target.
      impacts = healthImpact(before, after, action.target ?? { side: before.active, slot: null })
      break
    case 'deploy': {
      const unit = after.sides[before.active].board[action.slot]
      if (!unit) return null
      impacts = [{
        target: { side: before.active, slot: action.slot },
        kind: 'deploy',
        amount: 0,
        defeated: false,
        art: unitCard(unit).art,
      }]
      break
    }
    case 'end':
      impacts = healthImpact(before, after, { side: after.active, slot: null })
      break
  }

  return impacts.length ? { source, kind: action.kind, impacts } : null
}
