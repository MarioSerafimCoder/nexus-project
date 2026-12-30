import { getCard } from './cards.ts'
import { legalActions, targetHealth, targetMaxHealth, unitCard } from './engine.ts'
import type { Action, Match } from './engine.ts'

function score(state: Match, action: Action): number {
  const pilot = state.sides[state.active]
  switch (action.kind) {
    case 'end':
      return 0
    case 'deploy': {
      const card = getCard(pilot.hand[action.hand]!)
      return card.kind === 'unit' ? 5 + card.attack + card.health / 3 + Number(!!card.guard) : 0
    }
    case 'cast': {
      const card = getCard(pilot.hand[action.hand]!)
      if (card.kind !== 'tactic') return 0
      const { effect } = card
      if (effect.kind === 'draw') return pilot.deck.length >= effect.amount ? 4 : 0
      if (!action.target) return 0
      const health = targetHealth(state, action.target)
      if (effect.kind === 'repair') {
        return Math.min(effect.amount, targetMaxHealth(state, action.target) - health) * (health <= 4 ? 2 : 1)
      }
      if (health <= effect.amount) return action.target.slot === null ? 100 : 13
      return action.target.slot === null ? 5 : 3
    }
    case 'attack': {
      const attacker = pilot.board[action.slot]!
      const { attack } = unitCard(attacker)
      const health = targetHealth(state, action.target)
      if (action.target.slot === null) return health <= attack ? 100 : 8 + attack
      const defender = state.sides[action.target.side].board[action.target.slot]!
      const survives = attacker.health > unitCard(defender).attack
      if (health <= attack) return survives ? 18 : 9
      return survives ? 7 : 2
    }
  }
}

export function chooseAction(state: Match): Action {
  let best: Action = { kind: 'end' }
  let bestScore = 0
  for (const action of legalActions(state)) {
    const value = score(state, action)
    if (value > bestScore) {
      best = action
      bestScore = value
    }
  }
  return best
}
