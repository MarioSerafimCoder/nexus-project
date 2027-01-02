import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { applyAction, canAttackHero, cardText, effectiveCost, getCard, legalActions, RESERVE_LIMIT, SLOT_COUNT, turnEnergyCapacity, unitAttack, WEAR_THRESHOLD } from './game/aethra/engine.ts'
import type { Action, Match, Side, Target } from './game/aethra/engine.ts'
import { chooseAction } from './game/aethra/ai.ts'
import { AethraCardArt } from './AethraCardArt.tsx'
import { AethraSigil } from './AethraSigil.tsx'
import AethraResult from './AethraResult.tsx'
import { PreviewMotion, useHandCardDrag } from './PreviewMotion.tsx'
import { AethraCombatMotion, AethraDrawMotion, COMBAT_DURATION, IMPACT_AT, REDUCED_DURATION, SPELL_REVEAL } from './AethraMotion.tsx'
import { isReducedMotion } from './motion.ts'
import { useAttackDrag } from './useAttackDrag.ts'
import OpponentFeed from './OpponentFeed.tsx'
import { opponentEvent, opponentReadingTime, type OpponentEvent } from './aethra-opponent-feedback.ts'
import './aethra-game.css'

type Difficulty = 'easy' | 'normal' | 'hard'
type Props = { initialMatch: Match; initialHistory?: OpponentEvent[]; resumed?: boolean; onExit: () => void
  onSave?: (match: Match, history: OpponentEvent[]) => void; difficulty?: Difficulty
  speed?: 'normal' | 'fast'; autoEnd?: boolean }
type Play = Extract<Action, { kind: 'play' }>
type Preview = { id: string; hand?: number; target?: Target; source: string; context?: string }
type Selection = { kind: 'play'; hand: number; reserveSpent: number; slot?: number } | { kind: 'attack'; slot: number | null }
type PaymentChoice = { hand: number; amounts: number[]; slot?: number; target?: Target }
type ConvergenceChoice = { hand: number; options: Play[] }
type Forecast = { short: string; label: string }
type Draw = { side: Side; index: number }
type Impact = { rect: DOMRect; kind: 'damage' | 'heal' | 'deploy' | 'other'; amount: number; defeated?: boolean; cardId?: string }
type Visual = { kind: 'attack' | 'cast' | 'deploy' | 'end'; source: DOMRect | null; target?: DOMRect; cardId?: string; impacts: Impact[]; lead?: number; tempo?: number }
type Combat = { before: Match; beforeHandIds: number[]; visual: Visual; landed: boolean; foeCue?: { source?: string; target?: string; modifiers: Record<string, string> } }
const sides: Side[] = ['opponent', 'player']
const anchor = (t: Target) => t.side + '-' + (t.slot ?? 'core')
const sameTarget = (a: Target | undefined, b: Target) => a?.side === b.side && a.slot === b.slot
const rectFor = (t: Target) => document.querySelector<HTMLElement>('[data-combat-anchor="' + anchor(t) + '"]')?.getBoundingClientRect() ?? null
const drawDeck = (side: Side) => document.querySelector<HTMLElement>('[data-draw-deck="' + side + '"]')?.getBoundingClientRect() ?? null

// The motor determines every projected outcome. Replace hidden card identities
// with placeholders while retaining deck/hand sizes, including fatigue checks.
function projectedMatch(match: Match, action: Action) {
  const visible: Match = {
    ...match,
    sides: {
      player: { ...match.sides.player, deck: match.sides.player.deck.map(() => 'L06') },
      opponent: { ...match.sides.opponent, deck: match.sides.opponent.deck.map(() => 'L06'),
        hand: match.sides.opponent.hand.map(() => 'L06') },
    },
  }
  return applyAction(visible, action)
}

function paymentForecast(match: Match, action: Play, canExhaust = false) {
  const player = match.sides.player
  const card = getCard(player.hand[action.hand]!)
  const cost = effectiveCost(match, 'player', card.id)
  const reserveSpent = action.reserveSpent ?? 0
  const totalWear = player.wear + cost
  const after = projectedMatch(match, action)
  const effects: string[] = []
  if (!player.resonanceUsed && after.sides.player.resonanceUsed) effects.push('Ressonância ativa')
  if (!player.discountUsed && after.sides.player.discountUsed && match.scenario) {
    const owner = match.scenario.owner
    effects.push(owner === 'player' ? 'Desconto do seu Cenário' : 'Desconto do Cenário inimigo')
    if (owner === 'opponent' && after.sides.opponent.wear < match.sides.opponent.wear) effects.push('Desgaste inimigo −1')
  }
  const rivalDamage = match.sides.opponent.health - after.sides.opponent.health
  if (rivalDamage > 0 && action.target?.slot !== null) effects.push('Herói inimigo −' + rivalDamage + ' PV')
  if (after.sides.player.fatigue > player.fatigue) {
    const fatigueDamage = Math.max(0, player.health - Math.floor(totalWear / WEAR_THRESHOLD) - after.sides.player.health)
    effects.push('Fadiga −' + fatigueDamage + ' PV')
  }
  return {
    payment: 'Ekhon ' + (cost - reserveSpent) + ' · Reserva ' + reserveSpent,
    wear: 'Desgaste ' + player.wear + '/' + WEAR_THRESHOLD + ' → ' + after.sides.player.wear + '/' + WEAR_THRESHOLD +
      (totalWear >= WEAR_THRESHOLD ? ' · −' + Math.floor(totalWear / WEAR_THRESHOLD) + ' PV' : ''),
    convergence: card.convergence ? (after.sides.player.convergenceUsed && !player.convergenceUsed
      ? 'Convergência ativa' : canExhaust ? 'Convergência disponível ao exaurir um aliado' : 'Convergência indisponível') : undefined,
    effects: effects.join(' · '),
  }
}

function healthAt(match: Match, target: Target): number {
  return target.slot === null ? match.sides[target.side].health : match.sides[target.side].board[target.slot]?.health ?? 0
}

function placementEffect(match: Match, action: Play): Forecast | undefined {
  const next = projectedMatch(match, action)
  const reserveGain = next.sides.player.reserve - match.sides.player.reserve
  if (reserveGain > 0) return { short: '+' + reserveGain + ' Reserva', label: 'Receba ' + reserveGain + ' de Reserva.' }
  // Show effects that depend on the selected position. Targeted effects are
  // shown at the next step, when the player can choose their destination.
  if (action.target) return undefined
  for (const side of sides) for (const [index, old] of match.sides[side].board.entries()) {
    const current = next.sides[side].board[index]
    if (!old || !current) continue
    const delta = unitAttack(current) - unitAttack(old)
    if (delta > 0) return { short: 'Aliado +' + delta + ' ATQ', label: 'Aliado da coluna ' + (index + 1) + ' recebe ' + delta + ' de ataque.' }
    if (delta < 0) return { short: 'Inimigo −' + -delta + ' ATQ', label: 'Inimigo da coluna ' + (index + 1) + ' perde ' + -delta + ' de ataque.' }
  }
}

function targetForecast(match: Match, action: Exclude<Action, { kind: 'end' }>): Forecast | undefined {
  if (!action.target) return undefined
  const after = projectedMatch(match, action)
  const target = action.target
  const wearDamage = action.kind === 'play' && target.side === 'player' && target.slot === null
    ? Math.floor((match.sides.player.wear + effectiveCost(match, 'player', match.sides.player.hand[action.hand]!)) / WEAR_THRESHOLD) : 0
  const oldHealth = healthAt(match, target) - wearDamage, newHealth = healthAt(after, target)
  const oldUnit = target.slot === null ? null : match.sides[target.side].board[target.slot]
  const newUnit = target.slot === null ? null : after.sides[target.side].board[target.slot]
  const delta = newHealth - oldHealth
  const details: string[] = []
  const short: string[] = []
  if (delta < 0) { short.push('−' + -delta + ' PV'); details.push('Alvo perde ' + -delta + ' PV') }
  else if (delta > 0 && (oldUnit || target.slot === null)) { short.push('+' + delta + ' PV'); details.push('Alvo recupera ' + delta + ' PV') }
  if (oldUnit && newUnit) {
    const attackDelta = unitAttack(newUnit) - unitAttack(oldUnit)
    if (attackDelta) {
      const value = (attackDelta > 0 ? '+' : '−') + Math.abs(attackDelta)
      short.push(value + ' ATQ'); details.push('Alvo ' + value + ' de ataque')
    }
  }
  if (oldUnit && oldHealth > 0 && newHealth <= 0) { short.push('Alvo cai'); details.push('Alvo derrotado') }
  if (action.kind === 'attack') {
    const attacker = { side: 'player' as const, slot: action.slot }
    const retaliation = healthAt(match, attacker) - healthAt(after, attacker)
    if (retaliation) short.push('Ret. −' + retaliation)
    details.push('Retaliação: ' + retaliation + ' PV')
    if (healthAt(after, attacker) <= 0) { short.push('Atacante cai'); details.push('Seu atacante é derrotado') }
  }
  if (after.finished) {
    const result = after.winner === 'player' ? 'Vitória' : after.winner === 'opponent' ? 'Derrota' : 'Empate'
    short.push(result); details.push('Resultado: ' + result)
  }
  if (!short.length) { short.push('Sem alteração'); details.push('Sem alteração imediata no alvo') }
  return { short: short.join(' · '), label: details.join('. ') }
}

function openingDraws(match: Match): Draw[] {
  if (match.sides.player.turns + match.sides.opponent.turns !== 1 ||
      sides.some(side => match.sides[side].board.some(Boolean))) return []
  return sides.flatMap(side => match.sides[side].hand.map((_, index) => ({ side, index })))
}
function drawn(before: Match, after: Match, action: Action): Draw[] {
  return sides.flatMap(side => {
    const a = before.sides[side], b = after.sides[side]
    if (b.deck.length >= a.deck.length) return []
    const removed = action.kind === 'play' && before.active === side ? 1 : 0
    const count = Math.max(0, b.hand.length - a.hand.length + removed)
    return Array.from({ length: count }, (_, i) => ({ side, index: b.hand.length - count + i }))
  })
}
function Deck({ side }: { side: Side }) {
  return <div className="deck-stack" data-draw-deck={side} role="img" aria-label={side === 'player' ? 'Seu baralho' : 'Baralho da IA'}>
    <span className="mark"><span /></span>
  </div>
}
function Stats({ attack, health }: { attack: number; health: number }) {
  return <span className="stats"><span title="Ataque">✦ {attack}</span><span title="Vida">♥ {health}</span></span>
}
function HandCard({ id, cost, hand, offset, playable, selected, drawing, instance, canDrag, onTap, onDrop, onDragChange }: {
  id: string; cost: number; hand: number; offset: number; playable: boolean; selected: boolean; drawing: boolean
  instance: number; canDrag: boolean; onTap: () => void; onDrop: (x: number, y: number) => boolean; onDragChange: (active: boolean) => void
}) {
  const card = getCard(id)
  const drag = useHandCardDrag({ enabled: canDrag && !drawing, protectActivePointer: true, onTap, onDrop, onDragChange })
  const fan = {
    '--card-tilt': offset * 2.2 + 'deg', '--card-drop': Math.abs(offset) * 3 + 'px',
    '--mobile-card-tilt': offset * 3 + 'deg', '--mobile-card-drop': Math.abs(offset) * 4 + 'px',
  } as CSSProperties
  return <button type="button" data-draw-hand={'player-' + hand} data-hand-instance={instance}
    data-draw-pending={drawing || undefined} className={'hand-card ag-hand-card ' + (playable ? 'playable' : 'blocked') + (selected ? ' preview-open' : '')}
    style={fan} {...drag} aria-label={card.name + ', custo ' + cost + '. ' + cardText(card)}>
    <span className="cost">{cost}</span>
    <span className="hand-art ag-art"><AethraCardArt card={card} /></span>
    <span className="hand-copy"><strong>{card.name}</strong>
      {card.attack !== undefined && card.health !== undefined && <Stats attack={card.attack} health={card.health} />}
    </span>
  </button>
}
function CardPreview({ preview, playable, cost, reason, payment, targetSummary, onConfirm, onClose, onDrop, targets, onDragChange }: {
  preview: Preview; playable: boolean; cost?: number; reason?: string; onConfirm: (keyboard: boolean) => void; onClose: () => void
  payment?: ReturnType<typeof paymentForecast>; targetSummary?: string; onDrop: (x: number, y: number) => boolean; targets: string[]
  onDragChange: (active: boolean) => void
}) {
  const card = getCard(preview.id)
  const label = [card.name, preview.context, cardText(card), payment?.payment, payment?.wear, payment?.convergence, payment?.effects, targetSummary, reason].filter(Boolean).join('. ')
  return <PreviewMotion sourceSelector={preview.source} label={label} showClose
    playable={playable} onConfirm={onConfirm} onClose={onClose} onDrop={onDrop} targetSelectors={targets}
    dropAnyDirection={playable} protectActivePointer onDragChange={onDragChange}>
    {cost !== undefined && <span className="cost">{cost}</span>}
    <span className="preview-art ag-art"><AethraCardArt card={card} /></span>
    <span className="preview-copy">
      <span className="card-type">{({ hero: 'Herói', unit: 'Lacaio', spell: 'Feitiço', weapon: 'Arma', scenario: 'Cenário' })[card.kind]} · {card.timbre}</span>
      <strong>{card.name}</strong>
      {preview.context && <span className="card-type">{preview.context}</span>}
      <span className="card-desc">{cardText(card)}</span>
      {card.attack !== undefined && card.health !== undefined && <Stats attack={card.attack} health={card.health} />}
      {card.durability !== undefined && <span>◇ {card.durability}</span>}
      {payment && <span className="ag-preview-forecast">
        <span>{payment.payment}</span><span>{payment.wear}</span>
        {payment.convergence && <span className={payment.convergence === 'Convergência ativa' ? 'ag-convergence-active' : ''}>{payment.convergence}</span>}
        {payment.effects && <span>{payment.effects}</span>}
        {targetSummary && <span>{targetSummary}</span>}
      </span>}
      {reason && <span className="preview-status">{reason}</span>}
    </span>
  </PreviewMotion>
}
function Core({ side, match, target, forecast, blocked, canAttack, onClick, onRead, cue }: {
  side: Side; match: Match; target: boolean; forecast?: Forecast; blocked?: number; canAttack: boolean; onClick: (keyboard: boolean) => void; onRead: () => void
  cue?: string
}) {
  const p = match.sides[side], card = getCard(p.hero)
  const equipment = p.weapon ? getCard(p.weapon.card) : null
  return <div className="core-center ag-core-wrap">
    <button type="button" className={'core ' + side + (target ? ' target' : '') + (cue ? ' ' + cue : '')} data-combat-anchor={side + '-core'}
      aria-label={card.name + ', ' + p.health + ' de vida' + (equipment && p.weapon ? `, ${equipment.name}, durabilidade ${p.weapon.durability}` : '') + (target ? ', alvo válido' : '') +
        (blocked ? ', protegido na coluna ' + blocked : '') + (forecast ? '. ' + forecast.label : '')}
      onClick={event => onClick(event.detail === 0)}>
      <span className="core-art ag-art"><AethraCardArt card={card} /></span>
      {equipment && p.weapon && <span className="ag-equipped-art" aria-hidden="true" title={equipment.name}>
        <AethraCardArt card={equipment} /><small>{p.weapon.durability}</small>
      </span>}
      <span className="core-life"><span>♥</span> {p.health}</span>
      <span className="core-info visually-hidden">{card.name}</span>
    </button>
    {forecast && <span className="ag-target-forecast ag-core-forecast" aria-hidden="true">{forecast.short}</span>}
    {blocked && <span className="ag-target-forecast ag-core-forecast ag-column-blocked" aria-hidden="true">Coluna {blocked} bloqueada</span>}
    {canAttack && <button className="ag-core-action" type="button" onClick={event => onClick(event.detail === 0)} aria-label="Atacar com a arma">⚔</button>}
    {(target || canAttack) && <button type="button" className="ag-read-core" aria-label={'Ler ' + card.name} onClick={onRead}>i</button>}
  </div>
}

export default function AethraGame({ initialMatch, initialHistory = [], resumed = false, onExit, onSave, difficulty = 'normal', speed = 'normal', autoEnd = false }: Props) {
  const [match, setMatch] = useState(initialMatch)
  const [inspectingResult, setInspectingResult] = useState(false)
  const resultButton = useRef<HTMLButtonElement>(null)
  useEffect(() => { if (inspectingResult) resultButton.current?.focus({ preventScroll: true }) }, [inspectingResult])
  const [preview, setPreview] = useState<Preview | null>(null)
  const [selection, setSelection] = useState<Selection | null>(null)
  const [draggingHand, setDraggingHand] = useState<number | null>(null)
  const [paymentChoice, setPaymentChoice] = useState<PaymentChoice | null>(null)
  const [convergenceChoice, setConvergenceChoice] = useState<ConvergenceChoice | null>(null)
  const [combat, setCombat] = useState<Combat | null>(null)
  const [draw, setDraw] = useState<Draw[]>(() => resumed ? [] : openingDraws(initialMatch))
  const [opponentHistory, setOpponentHistory] = useState<OpponentEvent[]>(() => initialHistory.slice(-8))
  const [aiPaused, setAiPaused] = useState(false)
  const [ids, setIds] = useState(() => initialMatch.sides.player.hand.map((_, i) => i))
  const identity = useRef({ ids: initialMatch.sides.player.hand.map((_, i) => i), next: initialMatch.sides.player.hand.length })
  const displayHandIds = combat && !combat.landed ? combat.beforeHandIds : ids
  const handRef = useRef<HTMLDivElement>(null)
  const [handScroll, setHandScroll] = useState({ previous: false, next: false })
  const updateHandScroll = useCallback(() => {
    const hand = handRef.current
    if (!hand) return
    const previous = hand.scrollLeft > 2
    const next = hand.scrollWidth - hand.clientWidth - hand.scrollLeft > 2
    setHandScroll(old => old.previous === previous && old.next === next ? old : { previous, next })
  }, [])
  useLayoutEffect(() => {
    updateHandScroll()
    window.addEventListener('resize', updateHandScroll)
    return () => window.removeEventListener('resize', updateHandScroll)
  }, [updateHandScroll, displayHandIds.length])
  function moveHand(direction: -1 | 1) {
    const hand = handRef.current
    const card = hand?.querySelector<HTMLElement>('.hand-card')
    if (!hand || !card) return
    const next = card.nextElementSibling as HTMLElement | null
    const step = next ? Math.max(1, next.offsetLeft - card.offsetLeft) : card.offsetWidth
    hand.scrollBy({ left: direction * step, behavior: isReducedMotion() ? 'instant' : 'smooth' })
  }
  const positions = useRef<{ id: number; rect: DOMRect }[] | null>(null)
  const timers = useRef<number[]>([])
  const busy = useRef(false)
  const opponentActionTurn = useRef(0)
  const opponentReadyAt = useRef(resumed && initialMatch.active === 'opponent' && initialHistory.length > 0 &&
    initialHistory.at(-1)?.kind !== 'turn'
    ? performance.now() + opponentReadingTime(initialHistory.at(-1)!, speed) : 0)
  const paymentDialog = useRef<HTMLDialogElement>(null)
  const convergenceDialog = useRef<HTMLDialogElement>(null)
  const focusTarget = useRef(false)
  const save = useRef(onSave)
  save.current = onSave
  const display = combat && !combat.landed ? combat.before : match
  const human = match.active === 'player' && !match.finished && !combat && !draw.length
  const actions = human ? legalActions(match) : []
  const attackDrag = useAttackDrag({
    enabled: human && !busy.current && !preview && !paymentChoice && !convergenceChoice && draggingHand === null,
    onStart: slot => { focusTarget.current = false; setSelection({ kind: 'attack', slot }) },
    onDrop: dropAttack,
    onCancel: cancelAttack,
  })
  const endReady = human && actions.length === 1 && actions[0]?.kind === 'end'
  const finishDraw = useCallback(() => setDraw([]), [])
  useEffect(() => () => { timers.current.forEach(window.clearTimeout); timers.current = [] }, [])
  useEffect(() => { save.current?.(match, opponentHistory) }, [match, opponentHistory])

  useLayoutEffect(() => {
    if (combat || !positions.current) return
    const previous = positions.current
    positions.current = null
    if (isReducedMotion()) return
    const animations: Animation[] = []
    for (const { id, rect } of previous) {
      const el = handRef.current?.querySelector<HTMLElement>('[data-hand-instance="' + id + '"]')
      if (!el) continue
      const to = el.getBoundingClientRect(), dx = rect.left + rect.width / 2 - to.left - to.width / 2
      const dy = rect.top + rect.height / 2 - to.top - to.height / 2
      if (Math.hypot(dx, dy) < 1) continue
      const final = getComputedStyle(el).transform
      animations.push(el.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px) ' + (final === 'none' ? '' : final) },
        { transform: final }], { duration: 480, easing: 'cubic-bezier(.22,.7,.22,1)' }))
    }
    return () => animations.forEach(a => a.cancel())
  }, [ids, combat])

  function perform(action: Action) {
    if (busy.current || combat || draw.length) return
    const after = applyAction(match, action)
    if (after === match) return
    busy.current = true
    const before = match, side = before.active
    const subsequent = side === 'opponent' && opponentActionTurn.current === before.sides.opponent.turns
    if (side === 'opponent') opponentActionTurn.current = before.sides.opponent.turns
    const event = opponentEvent(before, after, action)
    if (event) {
      setOpponentHistory(history => [...history, event].slice(-8))
      // Read time runs from the action start and overlaps its animation.
      if (side === 'opponent' && action.kind !== 'end') {
        opponentReadyAt.current = performance.now() + opponentReadingTime(event, speed)
      }
    }
    if (action.kind === 'end') opponentReadyAt.current = 0
    positions.current = Array.from(handRef.current?.querySelectorAll<HTMLElement>('[data-hand-instance]') ?? [])
      .map(el => ({ id: Number(el.dataset.handInstance), rect: el.getBoundingClientRect() }))
    const beforeHandIds = identity.current.ids
    const nextIds = [...beforeHandIds]
    if (action.kind === 'play' && side === 'player') nextIds.splice(action.hand, 1)
    while (nextIds.length < after.sides.player.hand.length) nextIds.push(identity.current.next++)
    identity.current.ids = nextIds
    setIds(nextIds)
    const newDraws = drawn(before, after, action)
    const impacts: Impact[] = []
    for (const owner of sides) {
      const old = before.sides[owner], next = after.sides[owner]
      const heroRect = rectFor({ side: owner, slot: null })
      if (heroRect && old.health !== next.health && (action.kind === 'attack' || action.kind === 'play')) {
        impacts.push({ rect: heroRect, kind: next.health < old.health ? 'damage' : 'heal', amount: Math.abs(next.health - old.health), defeated: next.health <= 0 })
      }
      for (let slot = 0; slot < SLOT_COUNT; slot++) {
        const a = old.board[slot], b = next.board[slot], rect = rectFor({ side: owner, slot })
        if (!rect) continue
        if (!a && b) impacts.push({ rect, kind: 'deploy', amount: 0, cardId: b.card })
        else if (a && (!b || b.health !== a.health)) impacts.push({ rect, kind: !b || b.health < a.health ? 'damage' : 'heal',
          amount: Math.abs((b?.health ?? 0) - a.health), defeated: !b, cardId: a.card })
      }
    }
    const cardId = action.kind === 'play' ? before.sides[side].hand[action.hand] :
      action.kind === 'attack' ? action.slot === null ? before.sides[side].weapon?.card : before.sides[side].board[action.slot]?.card : undefined
    const source = action.kind === 'attack' ? rectFor({ side, slot: action.slot }) :
      action.kind === 'play' ? (side === 'player'
        ? document.querySelector<HTMLElement>('.card-preview, .hand-drag-ghost')?.getBoundingClientRect() ??
          handRef.current?.querySelectorAll<HTMLElement>('.hand-card')[action.hand]?.getBoundingClientRect() ?? null
        : drawDeck(side)) : null
    const kind = action.kind === 'play' ? (cardId && getCard(cardId).kind === 'unit' ? 'deploy' : 'cast') : action.kind
    const destination = action.kind !== 'end' && action.target ? rectFor(action.target) : null
    if (destination) {
      const targetIndex = destination ? impacts.findIndex(i => i.rect.left === destination.left && i.rect.top === destination.top) : -1
      if (targetIndex > 0) impacts.unshift(impacts.splice(targetIndex, 1)[0]!)
    }
    const tempo = speed === 'fast' ? .45 : subsequent ? .65 : .85
    const lead = action.kind === 'play' && action.target && kind === 'cast' && !isReducedMotion() ? Math.round(SPELL_REVEAL * tempo) : 0
    setPreview(current => {
      if (!current || side === 'player' || after.finished || after.active === 'player') return null
      if (current.hand !== undefined && after.sides.player.hand[current.hand] !== current.id) return null
      if (current.target && current.target.slot !== null &&
        after.sides[current.target.side].board[current.target.slot]?.card !== current.id) return null
      return current
    })
    setSelection(null); setPaymentChoice(null); setConvergenceChoice(null); setDraggingHand(null)
    setMatch(after); setDraw(newDraws)
    if (kind !== 'end' && (cardId || impacts.length)) {
      const reduced = isReducedMotion()
      const modifiers: Record<string, string> = {}
      if (side === 'opponent') for (const owner of sides) {
        for (let slot = 0; slot < SLOT_COUNT; slot++) {
          const old = before.sides[owner].board[slot], next = after.sides[owner].board[slot]
          if (!old || !next || old.card !== next.card) continue
          const delta = unitAttack(next) - unitAttack(old)
          if (delta) modifiers[anchor({ side: owner, slot })] = (delta > 0 ? '+' : '−') + Math.abs(delta) + ' ATQ'
        }
      }
      const foeCue = side === 'opponent' ? {
        source: action.kind === 'attack' ? anchor({ side, slot: action.slot }) : undefined,
        target: action.kind !== 'end' && action.target ? anchor(action.target) : action.kind === 'play' && action.slot !== undefined
          ? anchor({ side, slot: action.slot }) : undefined,
        modifiers,
      } : undefined
      setCombat({ before, beforeHandIds, visual: { kind, source, target: destination ?? undefined, cardId, impacts, lead, tempo }, landed: reduced, foeCue })
      if (!reduced) timers.current.push(window.setTimeout(() => setCombat(c => c && { ...c, landed: true }), Math.round(IMPACT_AT * tempo) + lead))
      timers.current.push(window.setTimeout(() => { setCombat(null); busy.current = false; timers.current = [] },
        reduced ? (side === 'opponent' ? 550 : REDUCED_DURATION) : Math.round(COMBAT_DURATION * tempo) + lead))
    } else busy.current = false
  }
  useEffect(() => {
    if (match.finished || match.active !== 'opponent' || combat || draw.length || aiPaused) return
    const subsequent = opponentActionTurn.current === match.sides.opponent.turns
    const initialDelay = subsequent ? 80 : speed === 'fast' ? 240 : 500
    const delay = Math.max(initialDelay, opponentReadyAt.current - performance.now())
    const timer = window.setTimeout(() => perform(chooseAction(match, difficulty)), delay)
    return () => window.clearTimeout(timer)
  }, [match, difficulty, combat, draw.length, speed, aiPaused])

  useEffect(() => {
    if (!autoEnd || !endReady || preview || selection || paymentChoice || convergenceChoice || draggingHand !== null) return
    const timer = window.setTimeout(() => perform({ kind: 'end' }), 650)
    return () => window.clearTimeout(timer)
  }, [autoEnd, endReady, match, preview, selection, paymentChoice, convergenceChoice, draggingHand])

  function playOptions(hand: number): Play[] {
    return actions.filter((a): a is Play => a.kind === 'play' && a.hand === hand)
  }
  function resolvePlay(options: Play[]) {
    const first = options[0]
    if (!first) return
    if (options.length === 1) { perform(first); return }
    setSelection(null)
    setConvergenceChoice({ hand: first.hand, options })
  }
  function selectPlay(hand: number, reserveSpent?: number, slot?: number, target?: Target, keyboard = false) {
    if (!human) return
    const options = playOptions(hand).filter(a => (slot === undefined || a.slot === slot) && (!target || sameTarget(a.target, target)))
    const amounts = [...new Set(options.map(a => a.reserveSpent ?? 0))].sort((a, b) => b - a)
    if (!amounts.length) return
    if (reserveSpent === undefined && amounts.length > 1) {
      setPreview(null); setSelection(null); setPaymentChoice({ hand, amounts, slot, target }); return
    }
    const pay = reserveSpent ?? amounts[0]!
    const paid = options.filter(a => (a.reserveSpent ?? 0) === pay)
    const slots = [...new Set(paid.map(a => a.slot))]
    if (!slots.length) return
    setPreview(null); setPaymentChoice(null)
    if (slots.length > 1) {
      focusTarget.current = keyboard
      setSelection({ kind: 'play', hand, reserveSpent: pay })
      return
    }
    const chosenSlot = slots[0]
    const firstTarget = paid[0]?.target
    if (paid.every(a => firstTarget ? sameTarget(a.target, firstTarget) : !a.target)) {
      resolvePlay(paid)
      return
    }
    focusTarget.current = keyboard
    setSelection({ kind: 'play', hand, reserveSpent: pay, slot: chosenSlot })
  }
  const pending = selection ? actions.filter(a => selection.kind === 'attack'
    ? a.kind === 'attack' && a.slot === selection.slot
    : a.kind === 'play' && a.hand === selection.hand && (a.reserveSpent ?? 0) === selection.reserveSpent &&
      (selection.slot === undefined || a.slot === selection.slot)) : []
  const isPlacement = selection?.kind === 'play' && selection.slot === undefined && pending.some(a => a.kind === 'play' && a.slot !== undefined)
  const placementOptions = (target: Target) => target.side === 'player' && target.slot !== null &&
    (isPlacement ? pending : dragOptions).some(a => a.kind === 'play' && a.slot === target.slot)
  const actionsForTarget = (target: Target) => isPlacement ? [] :
    pending.filter(a => a.kind !== 'end' && sameTarget(a.target, target))
  const dragOptions = draggingHand === null ? [] : playOptions(draggingHand)
  const preferred = (options: Play[]) => options.reduce<Play | undefined>((best, next) =>
    !best || (best.exhaustSlot !== undefined && next.exhaustSlot === undefined) ||
      ((best.exhaustSlot === undefined) === (next.exhaustSlot === undefined) &&
        (next.reserveSpent ?? 0) > (best.reserveSpent ?? 0)) ? next : best, undefined)
  const dragPreferred = preferred(dragOptions)
  const targetForDrag = (target: Target) => preferred(dragOptions.filter(a => a.slot === undefined && sameTarget(a.target, target)))
  function forecastFor(target: Target): Forecast | undefined {
    if (placementOptions(target)) {
      const open = canAttackHero(match, 'player', target.slot)
      const option = (isPlacement ? pending : dragOptions).find((a): a is Play => a.kind === 'play' && a.slot === target.slot)
      const effect = option ? placementEffect(match, option) : undefined
      const column = open ? 'Coluna livre' : 'Coluna bloqueada'
      return { short: [column, effect?.short].filter(Boolean).join(' · '), label: 'Posição válida para o Lacaio. ' +
        (open ? 'Sem Lacaio adversário à frente.' : 'Um Lacaio adversário bloqueia o ataque ao Herói nesta coluna.') +
        (effect ? ' ' + effect.label : '') }
    }
    const action = actionsForTarget(target)[0] ?? targetForDrag(target)
    if (action && action.kind !== 'end') return targetForecast(match, action)
    return undefined
  }
  function cancelChoice() {
    const dialogChoice = paymentChoice ?? convergenceChoice
    const source = dialogChoice ? '[data-draw-hand="player-' + dialogChoice.hand + '"]' :
      selection?.kind === 'play' ? '[data-draw-hand="player-' + selection.hand + '"]' :
        selection?.kind === 'attack' ? '[data-combat-anchor="' + anchor({ side: 'player', slot: selection.slot }) + '"]' : null
    setPaymentChoice(null); setConvergenceChoice(null); setSelection(null)
    if (source) window.requestAnimationFrame(() => document.querySelector<HTMLElement>(source)?.focus({ preventScroll: true }))
  }
  useLayoutEffect(() => {
    const dialog = paymentDialog.current
    if (!paymentChoice || !dialog) return
    dialog.showModal()
    return () => { if (dialog.open) dialog.close() }
  }, [paymentChoice])
  useLayoutEffect(() => {
    const dialog = convergenceDialog.current
    if (!convergenceChoice || !dialog) return
    dialog.showModal()
    return () => { if (dialog.open) dialog.close() }
  }, [convergenceChoice])
  useEffect(() => {
    if (!selection || !focusTarget.current) return
    focusTarget.current = false
    const option = pending.find(a => a.kind !== 'end' && (isPlacement || a.target))
    if (!option || option.kind === 'end') return
    const target = isPlacement && option.kind === 'play' && option.slot !== undefined ? { side: 'player' as const, slot: option.slot } : option.target
    if (target) document.querySelector<HTMLElement>('[data-combat-anchor="' + anchor(target) + '"]')?.focus({ preventScroll: true })
  }, [selection])
  useEffect(() => {
    if (!selection || preview || paymentChoice || convergenceChoice) return
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') { event.preventDefault(); cancelChoice() }
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [selection, preview, paymentChoice, convergenceChoice])
  function chooseTarget(target: Target, keyboard: boolean) {
    if (isPlacement && selection?.kind === 'play' && target.slot !== null && placementOptions(target)) {
      selectPlay(selection.hand, selection.reserveSpent, target.slot, undefined, keyboard)
      return true
    }
    const options = actionsForTarget(target)
    const action = options[0]
    if (!action) return false
    if (action.kind === 'play') resolvePlay(options.filter((option): option is Play => option.kind === 'play'))
    else perform(action)
    return true
  }
  function cancelAttack(slot: number) {
    setSelection(current => current?.kind === 'attack' && current.slot === slot ? null : current)
  }
  function dropAttack(slot: number, x: number, y: number) {
    if (!human || busy.current || preview || paymentChoice || convergenceChoice) { cancelAttack(slot); return }
    const hit = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-combat-anchor]')
    const action = actions.find(a => a.kind === 'attack' && a.slot === slot &&
      hit?.dataset.combatAnchor === anchor(a.target))
    if (action) perform(action)
    else cancelAttack(slot)
  }
  function dropCard(hand: number, x: number, y: number) {
    if (!human) return false
    const contains = (r: DOMRect | null | undefined) => Boolean(r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom)
    const hit = document.elementFromPoint(x, y)
    if (!preview && hit?.closest('.ag-opponent-tools, .ag-scenario, .ag-selection-forecast')) return false
    const options = playOptions(hand)
    const slot = Array.from({ length: SLOT_COUNT }, (_, i) => i).find(i => contains(rectFor({ side: 'player', slot: i })))
    if (slot !== undefined && options.some(a => a.slot === slot)) { selectPlay(hand, undefined, slot); return true }
    // A targeted spell must preserve its exact destination through the payment
    // choice, even if another legal target occurs earlier in motor ordering.
    const direct = options.find(a => a.slot === undefined && a.target && contains(rectFor(a.target))) ??
      options.find(a => a.slot === undefined && !a.target &&
        contains(document.querySelector('.aethra-game .battlefield')?.getBoundingClientRect()))
    if (!direct) return false
    selectPlay(hand, undefined, undefined, direct.target); return true
  }
  function read(id: string, source: string, hand?: number, target?: Target) { setPreview({ id, source, hand, target }) }
  function blockedReason(hand: number) {
    if (!human) return 'Aguarde seu turno.'
    const id = match.sides.player.hand[hand]!, p = match.sides.player, card = getCard(id)
    const cost = effectiveCost(match, 'player', id)
    if (cost > p.energy + (card.kind === 'spell' ? p.reserve : 0)) return 'Ekhon insuficiente.'
    if (p.health <= Math.floor((p.wear + cost) / WEAR_THRESHOLD)) return 'Desgaste impede este pagamento.'
    if (card.kind === 'unit' && p.board.every(Boolean)) return 'Campo cheio.'
    return 'Sem alvo válido.'
  }
  function hero(side: Side) {
    const target = { side, slot: null }, p = display.sides[side]
    const canAttack = side === 'player' && actions.some(a => a.kind === 'attack' && a.slot === null)
    const forecast = forecastFor(target)
    const blocked = side === 'opponent' && selection?.kind === 'attack' && selection.slot !== null &&
      !canAttackHero(match, 'player', selection.slot) ? selection.slot + 1 : undefined
    const cue = combat?.foeCue?.target === anchor(target) ? 'ag-foe-target' :
      combat?.foeCue?.source === anchor(target) ? 'ag-foe-source' : undefined
    return <Core side={side} match={display} target={Boolean(forecast)} forecast={forecast} blocked={blocked} canAttack={canAttack} cue={cue}
      onClick={keyboard => {
        if (chooseTarget(target, keyboard)) return
        if (canAttack) {
          focusTarget.current = keyboard
          setSelection({ kind: 'attack', slot: null })
        } else read(p.hero, '[data-combat-anchor="' + side + '-core"]', undefined, target)
      }}
      onRead={() => read(p.hero, '[data-combat-anchor="' + side + '-core"]', undefined, target)} />
  }
  function board(side: Side) {
    return <div className="slots" aria-label={side === 'player' ? 'Seu campo' : 'Campo adversário'}>
      {display.sides[side].board.map((unit, slot) => {
        const target = { side, slot }, card = unit ? getCard(unit.card) : null
        const ready = side === 'player' && actions.some(a => a.kind === 'attack' && a.slot === slot)
        const forecast = forecastFor(target)
        const valid = Boolean(forecast), selected = side === 'player' && selection?.kind === 'attack' && selection.slot === slot
        const cue = combat?.foeCue?.target === anchor(target) ? ' ag-foe-target' :
          combat?.foeCue?.source === anchor(target) ? ' ag-foe-source' : ''
        const modifier = combat?.foeCue?.modifiers[anchor(target)]
        return <div key={slot} className="ag-slot-container">
          <button type="button" className={'slot ag-slot-main ' + side + (unit ? ' occupied' : '') +
            (ready ? ' ready' : '') + (valid ? ' target' : '') + (selected ? ' selected' : '') +
            (unit && !unit.ready ? ' spent' : '') + cue}
            data-combat-anchor={anchor(target)} aria-label={(card ? card.name + ', posição ' + (slot + 1) : 'Posição ' + (slot + 1)) +
              (valid ? ', alvo válido. ' + forecast?.label : '')}
            aria-pressed={ready ? selected : undefined}
            aria-disabled={!unit && !valid} tabIndex={unit || valid ? 0 : -1}
            {...attackDrag.bind(slot, ready)}
            onClick={event => {
              if (attackDrag.suppressClick(event)) return
              if (chooseTarget(target, event.detail === 0)) return
              if (ready) { focusTarget.current = event.detail === 0; setSelection(selected ? null : { kind: 'attack', slot }); return }
              if (unit) read(unit.card, '[data-combat-anchor="' + anchor(target) + '"]', undefined, target)
            }}>
            {unit && card ? <>
              <span className="unit-art ag-art"><AethraCardArt card={card} /></span>
              {ready && <span className="ready-mark" />}
              <span className="unit-caption"><Stats attack={unitAttack(unit)} health={unit.health} /></span>
            </> : <span className="slot-cross" aria-hidden="true">{valid ? '＋ ' : ''}{slot + 1}</span>}
          </button>
          {forecast && <span className="ag-target-forecast" aria-hidden="true">{forecast.short}</span>}
          {modifier && <span className="ag-foe-modifier" aria-hidden="true">{modifier}</span>}
          {unit && ready && <button className="ag-slot-read" type="button" aria-label={'Ler ' + card?.name}
            onClick={() => read(unit.card, '[data-combat-anchor="' + anchor(target) + '"]', undefined, target)}>i</button>}
        </div>
      })}
    </div>
  }
  const previewOptions = preview?.hand === undefined ? [] : playOptions(preview.hand)
  const previewPreferred = preferred(previewOptions)
  const previewTargets = [...new Set(previewOptions.flatMap(a => a.slot !== undefined
    ? ['[data-combat-anchor="' + anchor({ side: 'player', slot: a.slot }) + '"]']
    : a.target ? ['[data-combat-anchor="' + anchor(a.target) + '"]'] : []))]
  const singleTarget = previewPreferred?.target && previewOptions.every(a => sameTarget(a.target, previewPreferred.target!)) &&
    (previewPreferred.slot === undefined || previewOptions.every(a => a.slot === previewPreferred.slot))
  const targetSummary = singleTarget && previewPreferred ? targetForecast(match, previewPreferred)?.label : undefined
  const selectionPlay = pending.find((a): a is Play => a.kind === 'play')
  const selectionPayment = selectionPlay ? paymentForecast(match, selectionPlay, pending.some(a => a.kind === 'play' && a.exhaustSlot !== undefined)) :
    dragPreferred ? paymentForecast(match, dragPreferred, dragOptions.some(a => a.exhaustSlot !== undefined)) : undefined
  const paymentOptions = paymentChoice ? playOptions(paymentChoice.hand).filter(a =>
    (paymentChoice.slot === undefined || a.slot === paymentChoice.slot) &&
    (!paymentChoice.target || sameTarget(a.target, paymentChoice.target))) : []
  const choicePreferred = preferred(paymentOptions)
  const choiceForecast = choicePreferred ? paymentForecast(match, choicePreferred, paymentOptions.some(a => a.exhaustSlot !== undefined)) : undefined
  const choiceTarget = paymentChoice?.target
  const choiceTargetId = choiceTarget ? choiceTarget.slot === null ? match.sides[choiceTarget.side].hero :
    match.sides[choiceTarget.side].board[choiceTarget.slot]?.card : undefined
  const player = display.sides.player
  const energyCapacity = turnEnergyCapacity(display, 'player')
  const counterflow = energyCapacity > player.capacity
  const scenario = display.scenario ? getCard(display.scenario.card) : null
  const reserveAfter = human ? Math.min(RESERVE_LIMIT, match.sides.player.reserve + match.sides.player.energy) : player.reserve
  const stored = reserveAfter - player.reserve
  const attackAim = attackDrag.aim
  const aimHit = attackAim && document.elementFromPoint(attackAim.x, attackAim.y)?.closest<HTMLElement>('[data-combat-anchor]')
  const hoveredAttack = attackAim && actions.find(a => a.kind === 'attack' && a.slot === attackAim.slot &&
    aimHit?.dataset.combatAnchor === anchor(a.target))
  const attackTarget = hoveredAttack && hoveredAttack.kind === 'attack' ? rectFor(hoveredAttack.target) : null
  const aimX = attackTarget ? attackTarget.left + attackTarget.width / 2 : attackAim?.x
  const aimY = attackTarget ? attackTarget.top + attackTarget.height / 2 : attackAim?.y
  return <div className="aethra-game" onContextMenu={event => {
    const pointer = event.nativeEvent
    if (('pointerType' in pointer && pointer.pointerType === 'touch') ||
      window.matchMedia('(any-pointer: coarse)').matches) event.preventDefault()
  }}>
    {attackAim && <svg className={'ag-attack-guide' + (attackTarget ? ' valid' : '')} aria-hidden="true">
      <line x1={attackAim.origin.x} y1={attackAim.origin.y} x2={aimX} y2={aimY} />
      <circle cx={aimX} cy={aimY} r="16" />
    </svg>}
    <header className="topbar"><div className="top-inner">
      <div className="brand"><AethraSigil timbre="Luminoso" /><span>AETHRA<span>CARD GAME</span></span></div>
      {!display.finished && <nav aria-label="Jogo"><button type="button" className="quiet" onClick={onExit}>← Lobby</button></nav>}
    </div></header>
    <main className="layout in-match aethra-match">
      <div className="game-layout">
        <section className="arena-panel" aria-label="Campo de batalha">
          <div className="arena-top" inert={display.finished && !inspectingResult}>
            <div className="opponent-hand" aria-label={display.sides.opponent.hand.length + ' cartas na mão da IA'}>
              {display.sides.opponent.hand.map((_, index) => <span key={index} className="card-back" aria-hidden="true"
                data-draw-hand={'opponent-' + index} data-draw-pending={(!combat && draw.some(d => d.side === 'opponent' && d.index === index)) || undefined}>
                <span className="mark"><span /></span>
              </span>)}
            </div>
            {hero('opponent')}<Deck side="opponent" />
          </div>
          <div className="battlefield">
            <OpponentFeed history={opponentHistory} active={match.active === 'opponent' && !match.finished} cueVisible={Boolean(combat?.foeCue)}
              paused={aiPaused} onPause={() => setAiPaused(paused => !paused)} />
            {sides.map(side => <div key={side} className={'field-row ' + side} aria-busy={Boolean(combat)} inert={display.finished && !inspectingResult}>
              {side === 'player' && <div className="midline"><span className="mark"><span /></span>
                {scenario && <button type="button" className="ag-scenario" aria-haspopup="dialog"
                  onClick={() => setPreview({ id: scenario.id, source: '.aethra-game .ag-scenario',
                    context: display.scenario?.owner === 'player' ? 'Seu Cenário' : 'Cenário da IA' })}>
                  <span className="ag-scenario-art" aria-hidden="true"><AethraCardArt card={scenario} /></span>{scenario.name}
                </button>}
              </div>}
              {board(side)}
            </div>)}
            {display.finished && !inspectingResult && <AethraResult winner={display.winner} onExit={onExit} onInspect={() => setInspectingResult(true)} />}
          </div>
        </section>
        {!display.finished && <section className="hand-panel" aria-label="Sua mão" aria-busy={Boolean(draw.length)}>
          <div className="ag-hand-toolbar">
            {selection || dragPreferred ? <div className="ag-selection">
              <span className="ag-selection-label" role="status">{isPlacement ? 'Escolha uma posição para o Lacaio' : selection ? 'Escolha o alvo destacado' : 'Solte no alvo destacado'}</span>
              {selectionPayment && <details className="ag-selection-details">
                <summary>Detalhes</summary>
                <span className="ag-selection-forecast">{selectionPayment.payment} · {selectionPayment.wear}
                  {selectionPayment.convergence ? ' · ' + selectionPayment.convergence : ''}
                  {selectionPayment.effects ? ' · ' + selectionPayment.effects : ''}</span>
              </details>}
              {selection && <button type="button" onClick={cancelChoice}>Cancelar</button>}
            </div> : <div className="ag-hand-navigation" aria-label="Navegação da mão">
              <span>Mão · {player.hand.length} cartas</span>
              {player.hand.length > 2 && (handScroll.previous || handScroll.next) && <div>
                <button type="button" aria-label="Cartas anteriores" disabled={!handScroll.previous} onClick={() => moveHand(-1)}>←</button>
                <button type="button" aria-label="Próximas cartas" disabled={!handScroll.next} onClick={() => moveHand(1)}>→</button>
              </div>}
            </div>}
          </div>
          <div className="hand-cards" ref={handRef} onScroll={updateHandScroll} style={{ '--hand-count': player.hand.length } as CSSProperties}>
            {player.hand.map((id, hand) => {
              const instance = displayHandIds[hand]!
              const playable = playOptions(hand).length > 0
              return <HandCard key={instance} id={id} cost={effectiveCost(display, 'player', id)} hand={hand}
                offset={hand - (player.hand.length - 1) / 2} playable={playable} instance={instance}
                selected={preview?.hand === hand} drawing={!combat && draw.some(d => d.side === 'player' && d.index === hand)}
                canDrag={human && playable} onTap={() => read(id, '[data-draw-hand="player-' + hand + '"]', hand)}
                onDragChange={active => { if (active) setSelection(null); setDraggingHand(active ? hand : null) }}
                onDrop={(x, y) => dropCard(hand, x, y)} />
            })}
          </div>
        </section>}
        <div className="arena-bottom" inert={display.finished && !inspectingResult}>
          <div className="energy ag-energy" role="img" aria-label={'Ekhon ' + player.energy + ' de ' + energyCapacity +
            (counterflow ? ', Contrafluxo ativo (+1 Ekhon)' : '') +
            ', reserva ' + player.reserve + ', desgaste ' + player.wear + ' de ' + WEAR_THRESHOLD}>
            <span className="energy-label" title={counterflow ? 'Contrafluxo: +1 Ekhon neste turno' : undefined}>{player.energy}<small>/{energyCapacity}</small></span>
            <span className="pips" aria-hidden="true">{Array.from({ length: energyCapacity }, (_, i) => <span key={i} className={i < player.energy ? 'charged' : 'spent'} />)}</span>
            <span className="ag-extra" title="Reserva e Desgaste">◇ {player.reserve}/{RESERVE_LIMIT} · {player.wear}/{WEAR_THRESHOLD}</span>
          </div>
          {hero('player')}
          <div className="player-actions"><div className="turn-panel"><div className="turn-buttons">
            {display.finished ? inspectingResult && <button ref={resultButton} type="button" className="primary" onClick={() => setInspectingResult(false)}>Ver resultado</button> :
              <button type="button" className={'primary' + (endReady ? ' ag-end-ready' : '')} disabled={!human} onClick={() => perform({ kind: 'end' })}
                aria-label={match.active === 'player' ? 'Encerrar turno' : 'Turno da IA'}>
                {match.active === 'player' ? endReady && autoEnd ? 'Encerrando…' : 'Encerrar →' : 'IA ···'}
              </button>}
            {human && <span className="ag-reserve-forecast" role="status">
              Reserva após: {reserveAfter}/{RESERVE_LIMIT}{stored > 0 ? ' (+' + stored + ')' : ''}
            </span>}
          </div></div><Deck side="player" /></div>
        </div>
      </div>
      {draw.length > 0 && !combat && <AethraDrawMotion cards={draw} hand={player.hand} onComplete={finishDraw} speed={speed} />}
    </main>
    {combat && <AethraCombatMotion visual={combat.visual} landed={combat.landed} />}
    {preview && <CardPreview preview={preview} playable={preview.hand !== undefined && previewOptions.length > 0}
      cost={preview.hand === undefined ? undefined : effectiveCost(match, 'player', preview.id)}
      reason={preview.hand !== undefined && !previewOptions.length ? blockedReason(preview.hand) : undefined}
      payment={previewPreferred ? paymentForecast(match, previewPreferred, previewOptions.some(a => a.exhaustSlot !== undefined)) : undefined} targetSummary={targetSummary}
      onConfirm={keyboard => preview.hand !== undefined && selectPlay(preview.hand, undefined, undefined, undefined, keyboard)}
      onClose={() => { setPreview(null); setDraggingHand(null) }} onDrop={(x, y) => preview.hand !== undefined && dropCard(preview.hand, x, y)}
      targets={previewTargets} onDragChange={active => { if (active) setSelection(null); setDraggingHand(active ? preview.hand ?? null : null) }} />}
    {paymentChoice && <dialog ref={paymentDialog} className="ag-payment" aria-label="Usar Reserva"
      onCancel={event => { event.preventDefault(); cancelChoice() }}>
      <strong>Pagamento do Feitiço</strong>
      {choiceForecast && <span className="ag-payment-forecast">
        {choiceTargetId && <span>Alvo: {getCard(choiceTargetId).name}{choicePreferred && ' · ' + (targetForecast(match, choicePreferred)?.short ?? '')}</span>}
        <span>{choiceForecast.wear}</span>
        {choiceForecast.convergence && <span>{choiceForecast.convergence}</span>}
        {choiceForecast.effects && <span>{choiceForecast.effects}</span>}
      </span>}
      {paymentChoice.amounts.map((n, index) => {
        const cost = effectiveCost(match, 'player', match.sides.player.hand[paymentChoice.hand]!)
        return <button type="button" key={n} autoFocus={index === 0}
          onClick={event => selectPlay(paymentChoice.hand, n, paymentChoice.slot, paymentChoice.target, event.detail === 0)}>
          Ekhon {cost - n} · Reserva {n}{index === 0 && <small> Recomendado</small>}</button>
      })}
      <button type="button" onClick={cancelChoice}>Cancelar</button>
    </dialog>}
    {convergenceChoice && <dialog ref={convergenceDialog} className="ag-payment" aria-label="Escolher Convergência"
      onCancel={event => { event.preventDefault(); cancelChoice() }}>
      <strong>Convergência</strong>
      <span className="ag-payment-forecast">Você pode exaurir um Lacaio aliado de outro Timbre. Ele perde o ataque deste turno.</span>
      {convergenceChoice.options.map(option => {
        const exhausted = option.exhaustSlot === undefined ? null : match.sides.player.board[option.exhaustSlot]
        const forecast = paymentForecast(match, option)
        return <button type="button" key={option.exhaustSlot ?? 'base'} autoFocus={option.exhaustSlot === undefined}
          onClick={() => perform(option)}>
          {exhausted && option.exhaustSlot !== undefined ? 'Exaurir ' + getCard(exhausted.card).name + ' · posição ' + (option.exhaustSlot + 1) : 'Jogar sem exaurir'}
          <small>{[targetForecast(match, option)?.short, forecast.effects].filter(Boolean).join(' · ') || forecast.convergence}</small>
        </button>
      })}
      <button type="button" onClick={cancelChoice}>Cancelar</button>
    </dialog>}
  </div>
}
