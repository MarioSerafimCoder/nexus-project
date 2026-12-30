import { CARDS, getCard, type Card, type Timbre } from './cards.ts'
import { defaultDeck, isMonoDeck, validateDeck } from './decks.ts'
export { CARDS, HEROES, getCard, cardText } from './cards.ts'
export type { Card, Timbre } from './cards.ts'
export { validateDeck, defaultDeck, monoDeck, DEFAULT_DECK, DECK_SIZE, MAX_COPIES } from './decks.ts'

export const MAX_ENERGY = 10
export const COUNTERFLOW_TURNS = 3
export const RESERVE_LIMIT = 2
export const WEAR_THRESHOLD = 5
export const SLOT_COUNT = 4
export const HAND_LIMIT = 7
export const HERO_HEALTH = 18
export type Side = 'player' | 'opponent'
export type Target = { side: Side; slot: number | null }
export type Modifier = { amount: number; expiresSide: Side; expiresTurn: number; phase: 'start' | 'end' }
export type Unit = { card: string; health: number; ready: boolean; modifiers: Modifier[] }
export type PlayerState = {
  hero: string; health: number; energy: number; capacity: number; reserve: number; wear: number
  fatigue: number; deck: string[]; hand: string[]; board: (Unit | null)[]
  weapon: { card: string; durability: number } | null; heroAttacked: boolean; turns: number
  playedTimbres: Timbre[]; discountUsed: boolean; convergenceUsed: boolean
  monoTimbre?: boolean; resonanceUsed?: boolean
}
export type Match = {
  turn: number; active: Side; first: Side; winner: Side | null; finished: boolean
  sides: Record<Side, PlayerState>; scenario: { card: string; owner: Side; expiresOn: number } | null
}
export type Action =
  | { kind: 'play'; hand: number; slot?: number; target?: Target; reserveSpent?: number; exhaustSlot?: number }
  | { kind: 'attack'; slot: number | null; target: Target }
  | { kind: 'end' }

export function enemy(side: Side): Side { return side === 'player' ? 'opponent' : 'player' }
export function canAttackHero(state: Match, side: Side, slot: number | null): boolean {
  return slot === null || state.sides[enemy(side)].board[slot] === null
}
export function unitAttack(unit: Unit): number {
  return Math.max(0, (getCard(unit.card).attack ?? 0) + unit.modifiers.reduce((n, m) => n + m.amount, 0))
}
export function effectiveCost(state: Match, side: Side, id: string): number {
  const card = getCard(id)
  const scenario = state.scenario && getCard(state.scenario.card)
  const discounted = scenario && !state.sides[side].discountUsed &&
    (card.kind === 'unit' || card.kind === 'spell') && card.cost >= 2 && card.timbre === scenario.affinity
  return discounted ? Math.max(1, card.cost - 1) : card.cost
}
function shuffled(ids: readonly string[], random: () => number): string[] {
  const deck = [...ids]
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[deck[i], deck[j]] = [deck[j]!, deck[i]!]
  }
  return deck
}
function checkFinished(state: Match) {
  const p = state.sides.player.health <= 0
  const o = state.sides.opponent.health <= 0
  if (p || o) {
    state.finished = true
    state.winner = p && o ? null : p ? 'opponent' : 'player'
  }
}
function draw(state: Match, side: Side) {
  const p = state.sides[side]
  const id = p.deck.shift()
  if (id === undefined) {
    p.fatigue++
    p.health = Math.max(0, p.health - p.fatigue)
    checkFinished(state)
  } else if (p.hand.length < HAND_LIMIT) p.hand.push(id)
}
export type MatchOptions = { first?: Side; playerDeck?: string[]; opponentDeck?: string[]; playerHero?: string; opponentHero?: string }
export function createMatch(random: () => number = Math.random, options: MatchOptions = {}): Match {
  const first = options.first ?? (random() < 0.5 ? 'player' : 'opponent')
  function prepare(hero: string, supplied?: string[]): PlayerState {
    const list = supplied ?? defaultDeck(hero)
    const error = validateDeck(list, hero)
    if (error) throw new Error(error)
    const deck = shuffled(list, random)
    const starter = deck.findIndex(id => getCard(id).kind === 'unit' && getCard(id).cost === 1)
    const hand = [deck.splice(starter, 1)[0]!, ...deck.splice(0, 3)]
    return { hero, health: HERO_HEALTH, energy: 0, capacity: 0, reserve: 0, wear: 0, fatigue: 0,
      deck, hand, board: Array.from({ length: SLOT_COUNT }, () => null), weapon: null,
      heroAttacked: false, turns: 0, playedTimbres: [], discountUsed: false, convergenceUsed: false,
      monoTimbre: isMonoDeck(list, hero), resonanceUsed: false }
  }
  const state: Match = { turn: 1, active: first, first, winner: null, finished: false, scenario: null,
    sides: { player: prepare(options.playerHero ?? 'H01', options.playerDeck),
      opponent: prepare(options.opponentHero ?? 'H02', options.opponentDeck) } }
  startTurn(state, first)
  return state
}
export function restoreMatch(state: Match): Match {
  const match = structuredClone(state)
  for (const side of ['player', 'opponent'] as const) {
    const p = match.sides[side]
    // Older saves omit discarded cards. Only grant Resonance for a verifiable full list.
    if (p.monoTimbre === undefined) {
      const known = [...p.hand, ...p.deck, ...p.board.flatMap(unit => unit ? [unit.card] : [])]
      if (p.weapon) known.push(p.weapon.card)
      if (match.scenario?.owner === side) known.push(match.scenario.card)
      p.monoTimbre = isMonoDeck(known, p.hero)
    }
    p.resonanceUsed ??= false
  }
  return match
}
export function turnEnergyCapacity(state: Match, side: Side): number {
  const p = state.sides[side]
  const counterflow = state.active === side && state.first !== side && p.turns >= 1 && p.turns <= COUNTERFLOW_TURNS
  return Math.min(MAX_ENERGY, p.capacity + (counterflow ? 1 : 0))
}
function startTurn(state: Match, side: Side) {
  state.active = side
  const p = state.sides[side]
  p.turns++
  if (state.scenario?.owner === side && p.turns >= state.scenario.expiresOn) state.scenario = null
  p.capacity = Math.min(MAX_ENERGY, p.capacity + 1)
  p.energy = turnEnergyCapacity(state, side)
  p.heroAttacked = false
  p.discountUsed = false
  p.convergenceUsed = false
  p.resonanceUsed = false
  p.playedTimbres = []
  for (const unit of state.sides.player.board.concat(state.sides.opponent.board)) {
    if (unit) unit.modifiers = unit.modifiers.filter(m => !(m.phase === 'start' && m.expiresSide === side && m.expiresTurn <= p.turns))
  }
  for (const unit of p.board) if (unit) unit.ready = true
  draw(state, side)
}
function endTurn(state: Match) {
  const side = state.active
  const p = state.sides[side]
  for (const unit of state.sides.player.board.concat(state.sides.opponent.board)) {
    if (unit) unit.modifiers = unit.modifiers.filter(m => !(m.phase === 'end' && m.expiresSide === side && m.expiresTurn <= p.turns))
  }
  p.reserve = Math.min(RESERVE_LIMIT, p.reserve + p.energy)
  p.energy = 0
  const next = enemy(side)
  if (next === state.first) state.turn++
  startTurn(state, next)
}
function targets(state: Match, side: Side, includeHero = true): Target[] {
  return [...(includeHero ? [{ side, slot: null }] : []),
    ...state.sides[side].board.flatMap((u, slot) => u ? [{ side, slot }] : [])]
}
function playTargets(state: Match, side: Side, card: Card, slot?: number): (Target | undefined)[] {
  switch (card.id) {
    case 'L01': case 'L04': case 'F01': case 'F04': {
      const t = targets(state, enemy(side), false)
      return t.length || card.kind === 'spell' ? t : [undefined]
    }
    case 'L02': {
      const t = targets(state, side, false)
      return t.length ? t : [undefined]
    }
    case 'L05': return [...targets(state, side), ...(slot === undefined ? [] : [{ side, slot }])]
    case 'F02': return targets(state, side, false)
    case 'F05': return targets(state, side)
    default: return [undefined]
  }
}
function hasCombo(p: PlayerState, card: Card): boolean {
  return p.playedTimbres.some(t => t !== 'Neutro' && t !== card.timbre)
}
export function legalActions(state: Match): Action[] {
  if (state.finished) return []
  const side = state.active
  const p = state.sides[side]
  const actions: Action[] = [{ kind: 'end' }]
  p.hand.forEach((id, hand) => {
    const card = getCard(id)
    const cost = effectiveCost(state, side, id)
    const maxReserve = card.kind === 'spell' ? Math.min(p.reserve, cost) : 0
    const wearDamage = Math.floor((p.wear + cost) / WEAR_THRESHOLD)
    if (p.health <= wearDamage) return
    const exhaustible: number[] = []
    if (card.convergence && !p.convergenceUsed && !hasCombo(p, card)) {
      p.board.forEach((unit, slot) => {
        if (!unit?.ready) return
        const timbre = getCard(unit.card).timbre
        if (timbre !== 'Neutro' && timbre !== card.timbre) exhaustible.push(slot)
      })
    }
    for (let reserveSpent = 0; reserveSpent <= maxReserve; reserveSpent++) {
      if (cost - reserveSpent > p.energy) continue
      const slots = card.kind === 'unit' ? p.board.flatMap((u, slot) => u ? [] : [slot]) : [undefined]
      for (const slot of slots) for (const target of playTargets(state, side, card, slot)) {
        const play: Action = { kind: 'play', hand, ...(slot === undefined ? {} : { slot }),
          ...(target ? { target } : {}), ...(card.kind === 'spell' ? { reserveSpent } : {}) }
        actions.push(play)
        for (const exhaustSlot of exhaustible) actions.push({ ...play, exhaustSlot })
      }
    }
  })
  const opposing = targets(state, enemy(side))
  p.board.forEach((u, slot) => {
    if (!u?.ready || unitAttack(u) === 0) return
    for (const target of opposing) {
      if (target.slot !== null || canAttackHero(state, side, slot)) actions.push({ kind: 'attack', slot, target })
    }
  })
  if (p.weapon && !p.heroAttacked && (getCard(p.weapon.card).attack ?? 0) > 0)
    for (const target of opposing) actions.push({ kind: 'attack', slot: null, target })
  return actions
}
function sameTarget(a?: Target, b?: Target): boolean { return a?.side === b?.side && a?.slot === b?.slot }
function sameAction(a: Action, b: Action): boolean {
  if (a.kind === 'end') return b.kind === 'end'
  if (a.kind === 'attack') return b.kind === 'attack' && a.slot === b.slot && sameTarget(a.target, b.target)
  return b.kind === 'play' && a.hand === b.hand && a.slot === b.slot &&
    a.reserveSpent === b.reserveSpent && a.exhaustSlot === b.exhaustSlot && sameTarget(a.target, b.target)
}
function addWear(p: PlayerState, amount: number) {
  const total = p.wear + amount
  p.health = Math.max(0, p.health - Math.floor(total / WEAR_THRESHOLD))
  p.wear = total % WEAR_THRESHOLD
}
function changeHealth(state: Match, target: Target, amount: number) {
  const p = state.sides[target.side]
  if (target.slot === null) p.health = Math.max(0, Math.min(HERO_HEALTH, p.health + amount))
  else {
    const unit = p.board[target.slot]
    if (!unit) return
    unit.health = Math.min(getCard(unit.card).health!, unit.health + amount)
    if (unit.health <= 0) {
      p.board[target.slot] = null
      if (unit.card === 'L11') addWear(p, 1)
      if (unit.card === 'L15') changeHealth(state, { side: target.side, slot: null }, 1)
    }
  }
}
function modify(state: Match, target: Target | undefined, amount: number, side: Side, phase: 'start' | 'end') {
  if (!target || target.slot === null) return
  const unit = state.sides[target.side].board[target.slot]
  if (unit) {
    const applied = Math.max(-unitAttack(unit), amount)
    if (applied !== 0) unit.modifiers.push({ amount: applied, expiresSide: side,
      expiresTurn: state.sides[side].turns + (phase === 'start' ? 1 : 0), phase })
  }
}
function healOrDamage(state: Match, target: Target | undefined, amount: number) {
  if (target) changeHealth(state, target, amount)
}
function resolveCard(state: Match, card: Card, side: Side, action: Extract<Action, { kind: 'play' }>) {
  const p = state.sides[side]
  const target = action.target
  const converge = card.convergence && !p.convergenceUsed && (hasCombo(p, card) || action.exhaustSlot !== undefined)
  if (action.exhaustSlot !== undefined) p.board[action.exhaustSlot]!.ready = false
  if (card.kind === 'unit') p.board[action.slot!] = { card: card.id, health: card.health!, ready: false, modifiers: [] }
  if (card.kind === 'weapon') p.weapon = { card: card.id, durability: card.durability! }
  if (card.kind === 'scenario') state.scenario = { card: card.id, owner: side, expiresOn: p.turns + 2 }
  switch (card.id) {
    case 'L01': healOrDamage(state, target, -1); break
    case 'L02': modify(state, target, 1, side, 'end'); break
    case 'L03': case 'F03': draw(state, side); break
    case 'L04': modify(state, target, -1, side, 'start'); break
    case 'L05': healOrDamage(state, target, 2); break
    case 'L12':
      if (action.slot! > 0) modify(state, { side, slot: action.slot! - 1 }, 1, side, 'end')
      break
    case 'L13': p.reserve = Math.min(RESERVE_LIMIT, p.reserve + 1); break
    case 'L14': modify(state, { side: enemy(side), slot: action.slot! }, -1, side, 'start'); break
    case 'F01': healOrDamage(state, target, -3); break
    case 'F02': modify(state, target, 2, side, 'end'); break
    case 'F04': modify(state, target, -2, side, 'start'); break
    case 'F05': healOrDamage(state, target, 3); break
  }
  checkFinished(state)
  if (converge && !state.finished) {
    p.convergenceUsed = true
    switch (card.id) {
      case 'F01': changeHealth(state, { side: enemy(side), slot: null }, -1); break
      case 'F02': modify(state, target, 1, side, 'end'); break
      case 'F03': draw(state, side); break
      case 'F04': modify(state, target, -1, side, 'start'); break
      case 'F05': healOrDamage(state, target, 1); break
    }
  }
  if (card.timbre !== 'Neutro' && !p.playedTimbres.includes(card.timbre)) p.playedTimbres.push(card.timbre)
  checkFinished(state)
}
export function applyAction(state: Match, action: Action): Match {
  if (!legalActions(state).some(a => sameAction(a, action))) return state
  const next = structuredClone(state)
  const side = next.active
  const p = next.sides[side]
  if (action.kind === 'end') endTurn(next)
  else if (action.kind === 'play') {
    const id = p.hand.splice(action.hand, 1)[0]!
    const card = getCard(id)
    const cost = effectiveCost(next, side, id)
    const reserve = action.reserveSpent ?? 0
    p.reserve -= reserve
    p.energy -= cost - reserve
    addWear(p, cost)
    // Both rewards reduce the counter after paying, never reversing damage already paid.
    if (cost < card.cost && next.scenario) {
      p.discountUsed = true
      const owner = next.sides[next.scenario.owner]
      owner.wear = Math.max(0, owner.wear - 1)
    }
    if (p.monoTimbre && !p.resonanceUsed && card.timbre !== 'Neutro' && p.playedTimbres.includes(card.timbre)) {
      p.resonanceUsed = true
      p.wear = Math.max(0, p.wear - 1)
    }
    resolveCard(next, card, side, action)
  } else {
    const defender = action.target.slot === null ? null : next.sides[action.target.side].board[action.target.slot]!
    const retaliation = defender ? unitAttack(defender) : 0
    let attack: number
    if (action.slot === null) {
      attack = getCard(p.weapon!.card).attack!
      p.heroAttacked = true
      p.weapon!.durability--
      if (p.weapon!.durability <= 0) p.weapon = null
    } else {
      const attacker = p.board[action.slot]!
      attack = unitAttack(attacker)
      attacker.ready = false
    }
    changeHealth(next, action.target, -attack)
    if (retaliation) changeHealth(next, { side, slot: action.slot }, -retaliation)
    checkFinished(next)
  }
  return next
}
