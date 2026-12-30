import { DECKS, getCard } from './cards.ts'
import type { Side, UnitCard } from './cards.ts'
import { validateDeck } from './decks.ts'

export const CORE_HEALTH = 18
export const SLOT_COUNT = 4
export const MAX_ENERGY = 7
export const HAND_LIMIT = 7
export const SIDES = ['player', 'opponent'] as const
export const labels: Record<Side, string> = { player: 'Você', opponent: 'IA' }

export type Unit = { card: string; health: number; ready: boolean; summoning?: boolean }
export type Target = { side: Side; slot: number | null }
export type PlayerState = {
  health: number
  energy: number
  capacity: number
  fatigue: number
  deck: string[]
  hand: string[]
  board: (Unit | null)[]
}
export type Match = {
  turn: number
  active: Side
  /** Omitted for the original player-first rules and older saves. */
  first?: Side
  /** Pending until the second side starts its first turn. */
  openingBonus?: 'second-card'
  winner: Side | null
  sides: Record<Side, PlayerState>
  log: string[]
}

export type Action =
  | { kind: 'deploy'; hand: number; slot: number }
  | { kind: 'cast'; hand: number; target: Target | null }
  | { kind: 'attack'; slot: number; target: Target }
  | { kind: 'end' }

export function enemy(side: Side): Side {
  return side === 'player' ? 'opponent' : 'player'
}

function log(state: Match, message: string) {
  state.log = [message, ...state.log].slice(0, 16)
}

function checkWinner(state: Match) {
  state.winner = SIDES.find((side) => state.sides[enemy(side)].health <= 0) ?? null
}

function draw(state: Match, side: Side) {
  const pilot = state.sides[side]
  const card = pilot.deck.shift()
  if (!card) {
    pilot.fatigue += 1
    pilot.health = Math.max(0, pilot.health - pilot.fatigue)
    log(state, `${labels[side]}: −${pilot.fatigue} de vida por fadiga.`)
    checkWinner(state)
    return
  }

  if (pilot.hand.length >= HAND_LIMIT) {
    log(state, `${labels[side]}: carta descartada por mão cheia.`)
  } else {
    pilot.hand.push(card)
    log(state, side === 'player' ? `Você comprou ${getCard(card).name}.` : 'A IA comprou uma carta.')
  }
}

function shuffled(cards: string[], random: () => number): string[] {
  const next = [...cards]
  for (let index = next.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1))
    const card = next[index]!
    next[index] = next[other]!
    next[other] = card
  }
  return next
}

function pilot(side: Side, first: Side, random: () => number, playerDeck?: readonly string[]): PlayerState {
  const deck = shuffled(side === 'player' && playerDeck ? [...playerDeck] : DECKS[side], random)
  const starter = deck.findIndex((id) => {
    const card = getCard(id)
    return card.kind === 'unit' && card.cost === 1
  })
  // Each opening hand has at least one unit playable on the first turn.
  const hand = [...deck.splice(starter, 1), ...deck.splice(0, 3)]
  const startingEnergy = Number(side === first)
  return {
    health: CORE_HEALTH, energy: startingEnergy, capacity: startingEnergy, fatigue: 0,
    deck, hand, board: Array.from({ length: SLOT_COUNT }, () => null),
  }
}

export type MatchOptions = { first?: Side; openingBonus?: 'second-card'; playerDeck?: readonly string[] }

export function createMatch(random: () => number = Math.random, options: MatchOptions = {}): Match {
  if (options.playerDeck !== undefined) {
    const error = validateDeck(options.playerDeck)
    if (error) throw new Error(error)
  }
  const first = options.first ?? 'player'
  return {
    turn: 1, active: first, winner: null,
    ...(first === 'opponent' ? { first } : {}),
    ...(options.openingBonus ? { openingBonus: options.openingBonus } : {}),
    sides: {
      player: pilot('player', first, random, options.playerDeck),
      opponent: pilot('opponent', first, random),
    },
    log: [first === 'player' ? 'Partida iniciada. Você joga primeiro.' : 'Partida iniciada. A IA joga primeiro.'],
  }
}

function targets(state: Match, side: Side): Target[] {
  return [
    { side, slot: null },
    ...state.sides[side].board.flatMap((unit, slot) => unit ? [{ side, slot }] : []),
  ]
}

export function unitCard(unit: Unit): UnitCard {
  const card = getCard(unit.card)
  if (card.kind !== 'unit') throw new Error('Uma tática não pode ocupar o campo.')
  return card
}

export function targetHealth(state: Match, target: Target): number {
  const pilot = state.sides[target.side]
  return target.slot === null ? pilot.health : (pilot.board[target.slot]?.health ?? 0)
}

export function targetMaxHealth(state: Match, target: Target): number {
  const unit = target.slot === null ? null : state.sides[target.side].board[target.slot]
  return unit ? unitCard(unit).health : CORE_HEALTH
}

export function legalActions(state: Match): Action[] {
  if (state.winner) return []
  const side = state.active
  const pilot = state.sides[side]
  const opposingTargets = targets(state, enemy(side))
  const guards = opposingTargets.filter(({ slot }) => {
    if (slot === null) return false
    const unit = state.sides[enemy(side)].board[slot]
    return unit && unitCard(unit).guard
  })
  const attackTargets = guards.length ? guards : opposingTargets
  const actions: Action[] = [{ kind: 'end' }]

  pilot.hand.forEach((id, hand) => {
    const card = getCard(id)
    if (card.cost > pilot.energy) return
    if (card.kind === 'unit') {
      pilot.board.forEach((unit, slot) => {
        if (!unit) actions.push({ kind: 'deploy', hand, slot })
      })
    } else if (card.effect.kind === 'draw') {
      if (pilot.deck.length) actions.push({ kind: 'cast', hand, target: null })
    } else {
      const valid = card.effect.kind === 'damage' ? opposingTargets : targets(state, side).filter(
        (target) => targetHealth(state, target) < targetMaxHealth(state, target),
      )
      valid.forEach((target) => actions.push({ kind: 'cast', hand, target }))
    }
  })

  pilot.board.forEach((unit, slot) => {
    if (unit?.ready) attackTargets.forEach((target) => actions.push({ kind: 'attack', slot, target }))
  })
  return actions
}

export function sameTarget(a: Target | null, b: Target | null): boolean {
  return a === b || Boolean(a && b && a.side === b.side && a.slot === b.slot)
}

function sameAction(a: Action, b: Action): boolean {
  switch (a.kind) {
    case 'deploy':
      return b.kind === 'deploy' && a.hand === b.hand && a.slot === b.slot
    case 'cast':
      return b.kind === 'cast' && a.hand === b.hand && sameTarget(a.target, b.target)
    case 'attack':
      return b.kind === 'attack' && a.slot === b.slot && sameTarget(a.target, b.target)
    case 'end':
      return b.kind === 'end'
  }
}

function targetName(state: Match, target: Target): string {
  const unit = target.slot === null ? null : state.sides[target.side].board[target.slot]
  if (unit) return unitCard(unit).name
  return target.side === 'player' ? 'seu núcleo' : 'núcleo da IA'
}

function changeHealth(state: Match, target: Target, change: number) {
  const pilot = state.sides[target.side]
  const maximum = targetMaxHealth(state, target)
  const health = Math.min(maximum, targetHealth(state, target) + change)
  if (target.slot === null) pilot.health = Math.max(0, health)
  else {
    const unit = pilot.board[target.slot]
    if (unit) {
      if (health <= 0) pilot.board[target.slot] = null
      else unit.health = health
    }
  }
}

function startNextTurn(state: Match) {
  state.active = enemy(state.active)
  if (state.active === (state.first ?? 'player')) state.turn += 1
  const pilot = state.sides[state.active]
  pilot.capacity = Math.min(MAX_ENERGY, pilot.capacity + 1)
  pilot.energy = pilot.capacity
  pilot.board.forEach((unit) => {
    if (unit) {
      unit.ready = true
      unit.summoning = false
    }
  })
  log(state, state.active === 'player' ? `Seu turno ${state.turn}.` : `Turno ${state.turn} da IA.`)
  draw(state, state.active)
  if (state.openingBonus && state.turn === 1 && state.active !== (state.first ?? 'player')) {
    delete state.openingBonus
    if (!state.winner) draw(state, state.active)
  }
}

export function applyAction(state: Match, action: Action): Match {
  if (!legalActions(state).some((legal) => sameAction(legal, action))) return state

  const next = structuredClone(state)
  const side = next.active
  const pilot = next.sides[side]

  if (action.kind === 'end') {
    startNextTurn(next)
  } else if (action.kind === 'attack') {
    const attacker = pilot.board[action.slot]!
    const defender = action.target.slot === null ? null : next.sides[action.target.side].board[action.target.slot]
    const { name, attack } = unitCard(attacker)
    log(next, `${name} atacou ${targetName(next, action.target)}.`)
    attacker.ready = false
    changeHealth(next, action.target, -attack)
    if (defender) changeHealth(next, { side, slot: action.slot }, -unitCard(defender).attack)
  } else {
    const id = pilot.hand.splice(action.hand, 1)[0]!
    const card = getCard(id)
    pilot.energy -= card.cost
    if (action.kind === 'deploy' && card.kind === 'unit') {
      pilot.board[action.slot] = { card: id, health: card.health, ready: false, summoning: true }
      log(next, `${labels[side]}: ${card.name} entrou em campo.`)
    }
    if (action.kind === 'cast' && card.kind === 'tactic') {
      const { effect } = card
      const target = action.target ? ` → ${targetName(next, action.target)}` : ''
      log(next, `${labels[side]}: ${card.name}${target}.`)
      if (effect.kind === 'draw') {
        for (let count = 0; count < effect.amount && !next.winner; count++) draw(next, side)
      } else if (action.target) {
        changeHealth(next, action.target, effect.kind === 'damage' ? -effect.amount : effect.amount)
      }
    }
  }
  checkWinner(next)
  return next
}
