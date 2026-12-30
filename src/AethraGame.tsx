import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { applyAction, cardText, effectiveCost, getCard, legalActions, RESERVE_LIMIT, SLOT_COUNT, unitAttack, WEAR_THRESHOLD } from './game/aethra/engine.ts'
import type { Action, Match, Side, Target } from './game/aethra/engine.ts'
import { chooseAction } from './game/aethra/ai.ts'
import { AethraCardArt } from './AethraCardArt.tsx'
import { AethraSigil } from './AethraSigil.tsx'
import { PreviewMotion, useHandCardDrag } from './PreviewMotion.tsx'
import { AethraCombatMotion, AethraDrawMotion, COMBAT_DURATION, IMPACT_AT, REDUCED_DURATION, SPELL_REVEAL } from './AethraMotion.tsx'
import { isReducedMotion } from './motion.ts'
import './aethra-game.css'

type Difficulty = 'easy' | 'normal' | 'hard'
type Props = { initialMatch: Match; onExit: () => void; onSave?: (match: Match) => void; difficulty?: Difficulty }
type Play = Extract<Action, { kind: 'play' }>
type Preview = { id: string; hand?: number; source: string }
type Selection = { kind: 'play'; hand: number; reserveSpent: number; slot?: number } | { kind: 'attack'; slot: number | null }
type Draw = { side: Side; index: number }
type Impact = { rect: DOMRect; kind: 'damage' | 'heal' | 'deploy' | 'other'; amount: number; defeated?: boolean; cardId?: string }
type Visual = { kind: 'attack' | 'cast' | 'deploy' | 'end'; source: DOMRect | null; cardId?: string; impacts: Impact[]; lead?: number }
type Combat = { before: Match; visual: Visual; landed: boolean }
const sides: Side[] = ['opponent', 'player']
const anchor = (t: Target) => t.side + '-' + (t.slot ?? 'core')
const sameTarget = (a: Target | undefined, b: Target) => a?.side === b.side && a.slot === b.slot
const rectFor = (t: Target) => document.querySelector<HTMLElement>('[data-combat-anchor="' + anchor(t) + '"]')?.getBoundingClientRect() ?? null
const drawDeck = (side: Side) => document.querySelector<HTMLElement>('[data-draw-deck="' + side + '"]')?.getBoundingClientRect() ?? null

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
function HandCard({ id, cost, hand, offset, playable, selected, drawing, instance, canDrag, onTap, onDrop }: {
  id: string; cost: number; hand: number; offset: number; playable: boolean; selected: boolean; drawing: boolean
  instance: number; canDrag: boolean; onTap: () => void; onDrop: (x: number, y: number) => boolean
}) {
  const card = getCard(id)
  const drag = useHandCardDrag({ enabled: canDrag && !drawing, onTap, onDrop })
  const fan = { '--card-tilt': offset * 2.2 + 'deg', '--card-drop': Math.abs(offset) * 3 + 'px' } as CSSProperties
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
function CardPreview({ preview, playable, cost, reason, onConfirm, onClose, onDrop, targets }: {
  preview: Preview; playable: boolean; cost?: number; reason?: string; onConfirm: () => void; onClose: () => void
  onDrop: (x: number, y: number) => boolean; targets: string[]
}) {
  const card = getCard(preview.id)
  return <PreviewMotion sourceSelector={preview.source} label={card.name + '. ' + cardText(card) + (reason ? ' ' + reason : '')}
    playable={playable} onConfirm={onConfirm} onClose={onClose} onDrop={onDrop} targetSelectors={targets}>
    {cost !== undefined && <span className="cost">{cost}</span>}
    <span className="preview-art ag-art"><AethraCardArt card={card} /></span>
    <span className="preview-copy">
      <span className="card-type">{({ hero: 'Herói', unit: 'Lacaio', spell: 'Feitiço', weapon: 'Arma', scenario: 'Cenário' })[card.kind]} · {card.timbre}</span>
      <strong>{card.name}</strong><span className="card-desc">{cardText(card)}</span>
      {card.attack !== undefined && card.health !== undefined && <Stats attack={card.attack} health={card.health} />}
      {card.durability !== undefined && <span>◇ {card.durability}</span>}
      {reason && <span className="preview-status">{reason}</span>}
    </span>
  </PreviewMotion>
}
function Core({ side, match, target, canAttack, onClick, onRead }: {
  side: Side; match: Match; target: boolean; canAttack: boolean; onClick: () => void; onRead: () => void
}) {
  const p = match.sides[side], card = getCard(p.hero)
  return <div className="core-center ag-core-wrap">
    <button type="button" className={'core ' + side + (target ? ' target' : '')} data-combat-anchor={side + '-core'}
      aria-label={card.name + ', ' + p.health + ' de vida' + (target ? ', alvo válido' : '')}
      onClick={onClick}>
      <span className="core-art ag-art"><AethraCardArt card={card} /></span>
      <span className="core-life"><span>♥</span> {p.health}</span>
      <span className="core-info visually-hidden">{card.name}</span>
    </button>
    {canAttack && <button className="ag-core-action" type="button" onClick={onClick} aria-label="Atacar com a arma">⚔</button>}
    {(target || canAttack) && <button type="button" className="ag-read-core" aria-label={'Ler ' + card.name} onClick={onRead}>i</button>}
  </div>
}

export default function AethraGame({ initialMatch, onExit, onSave, difficulty = 'normal' }: Props) {
  const [match, setMatch] = useState(initialMatch)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [selection, setSelection] = useState<Selection | null>(null)
  const [paymentChoice, setPaymentChoice] = useState<{ hand: number; amounts: number[]; slot?: number } | null>(null)
  const [combat, setCombat] = useState<Combat | null>(null)
  const [draw, setDraw] = useState<Draw[]>(() => openingDraws(initialMatch))
  const [ids, setIds] = useState(() => initialMatch.sides.player.hand.map((_, i) => i))
  const identity = useRef({ ids: initialMatch.sides.player.hand.map((_, i) => i), next: initialMatch.sides.player.hand.length })
  const handRef = useRef<HTMLDivElement>(null)
  const positions = useRef<{ id: number; rect: DOMRect }[] | null>(null)
  const timers = useRef<number[]>([])
  const busy = useRef(false)
  const save = useRef(onSave)
  save.current = onSave
  const display = combat && !combat.landed ? combat.before : match
  const human = match.active === 'player' && !match.finished && !combat && !draw.length
  const actions = human ? legalActions(match) : []
  const finishDraw = useCallback(() => setDraw([]), [])
  useEffect(() => () => { timers.current.forEach(window.clearTimeout); timers.current = [] }, [])
  useEffect(() => { save.current?.(match) }, [match])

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
    positions.current = Array.from(handRef.current?.querySelectorAll<HTMLElement>('[data-hand-instance]') ?? [])
      .map(el => ({ id: Number(el.dataset.handInstance), rect: el.getBoundingClientRect() }))
    const nextIds = [...identity.current.ids]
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
    const lead = action.kind === 'play' && action.target && kind === 'cast' && !isReducedMotion() ? SPELL_REVEAL : 0
    setPreview(null); setSelection(null); setPaymentChoice(null)
    setMatch(after); setDraw(newDraws)
    if (kind !== 'end' && (cardId || impacts.length)) {
      const reduced = isReducedMotion()
      setCombat({ before, visual: { kind, source, cardId, impacts, lead }, landed: reduced })
      if (!reduced) timers.current.push(window.setTimeout(() => setCombat(c => c && { ...c, landed: true }), IMPACT_AT + lead))
      timers.current.push(window.setTimeout(() => { setCombat(null); busy.current = false; timers.current = [] }, reduced ? REDUCED_DURATION : COMBAT_DURATION + lead))
    } else busy.current = false
  }
  useEffect(() => {
    if (match.finished || match.active !== 'opponent' || combat || draw.length || paymentChoice || preview) return
    const timer = window.setTimeout(() => perform(chooseAction(match, difficulty)), 650)
    return () => window.clearTimeout(timer)
  }, [match, difficulty, combat, draw.length, paymentChoice, preview])

  function playOptions(hand: number): Play[] {
    return actions.filter((a): a is Play => a.kind === 'play' && a.hand === hand)
  }
  function selectPlay(hand: number, reserveSpent?: number, slot?: number) {
    if (!human) return
    const options = playOptions(hand)
    const amounts = [...new Set(options.map(a => a.reserveSpent ?? 0))].sort((a, b) => a - b)
    if (!amounts.length) return
    if (reserveSpent === undefined && amounts.length > 1) {
      setPreview(null); setPaymentChoice({ hand, amounts, slot }); return
    }
    const pay = reserveSpent ?? amounts[0]!
    const paid = options.filter(a => (a.reserveSpent ?? 0) === pay)
    const firstSlot = slot ?? paid[0]?.slot
    const placed = paid.filter(a => a.slot === firstSlot)
    if (!placed.length) return
    setPreview(null); setPaymentChoice(null)
    if (placed.length === 1) { perform(placed[0]!); return }
    setSelection({ kind: 'play', hand, reserveSpent: pay, slot: firstSlot })
  }
  const pending = selection ? actions.filter(a => selection.kind === 'attack'
    ? a.kind === 'attack' && a.slot === selection.slot
    : a.kind === 'play' && a.hand === selection.hand && (a.reserveSpent ?? 0) === selection.reserveSpent &&
      (selection.slot === undefined || a.slot === selection.slot)) : []
  const targetAction = (target: Target) => pending.find(a => (a.kind === 'attack' || a.kind === 'play') && sameTarget(a.target, target))
  function chooseTarget(target: Target) {
    const action = targetAction(target)
    if (action) { perform(action); return true }
    return false
  }
  function dropCard(hand: number, x: number, y: number) {
    if (!human) return false
    const contains = (r: DOMRect | null | undefined) => Boolean(r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom)
    const options = playOptions(hand)
    const slot = Array.from({ length: SLOT_COUNT }, (_, i) => i).find(i => contains(rectFor({ side: 'player', slot: i })))
    if (slot !== undefined && options.some(a => a.slot === slot)) { selectPlay(hand, undefined, slot); return true }
    const direct = options.find(a => a.slot === undefined && (a.target
      ? contains(rectFor(a.target)) : contains(document.querySelector('.aethra-game .battlefield')?.getBoundingClientRect())))
    if (!direct) return false
    selectPlay(hand, direct.reserveSpent ?? 0); return true
  }
  function read(id: string, source: string, hand?: number) { setPreview({ id, source, hand }) }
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
    return <Core side={side} match={display} target={Boolean(targetAction(target))} canAttack={canAttack}
      onClick={() => {
        if (chooseTarget(target)) return
        if (canAttack) setSelection({ kind: 'attack', slot: null })
        else read(p.hero, '[data-combat-anchor="' + side + '-core"]')
      }}
      onRead={() => read(p.hero, '[data-combat-anchor="' + side + '-core"]')} />
  }
  function board(side: Side) {
    return <div className="slots" aria-label={side === 'player' ? 'Seu campo' : 'Campo adversário'}>
      {display.sides[side].board.map((unit, slot) => {
        const target = { side, slot }, card = unit ? getCard(unit.card) : null
        const ready = side === 'player' && actions.some(a => a.kind === 'attack' && a.slot === slot)
        const valid = Boolean(targetAction(target)), selected = side === 'player' && selection?.kind === 'attack' && selection.slot === slot
        return <div key={slot} className="ag-slot-container">
          <button type="button" className={'slot ag-slot-main ' + side + (unit ? ' occupied' : '') +
            (ready ? ' ready' : '') + (valid ? ' target' : '') + (selected ? ' selected' : '') +
            (unit && !unit.ready ? ' spent' : '')}
            data-combat-anchor={anchor(target)} aria-label={card ? card.name + ', posição ' + (slot + 1) : 'Posição ' + (slot + 1)}
            aria-disabled={!unit && !valid} tabIndex={unit || valid ? 0 : -1}
            onClick={() => {
              if (chooseTarget(target)) return
              if (ready) { setSelection(selected ? null : { kind: 'attack', slot }); return }
              if (unit) read(unit.card, '[data-combat-anchor="' + anchor(target) + '"]')
            }}>
            {unit && card ? <>
              <span className="unit-art ag-art"><AethraCardArt card={card} /></span>
              {ready && <span className="ready-mark" />}
              <span className="unit-caption"><Stats attack={unitAttack(unit)} health={unit.health} /></span>
            </> : <span className="slot-cross">+</span>}
          </button>
          {unit && ready && <button className="ag-slot-read" type="button" aria-label={'Ler ' + card?.name}
            onClick={() => read(unit.card, '[data-combat-anchor="' + anchor(target) + '"]')}>i</button>}
        </div>
      })}
    </div>
  }
  const previewOptions = preview?.hand === undefined ? [] : playOptions(preview.hand)
  const previewTargets = previewOptions.flatMap(a => a.target ? ['[data-combat-anchor="' + anchor(a.target) + '"]'] : [])
  const player = display.sides.player
  const scenario = display.scenario ? getCard(display.scenario.card) : null
  return <div className="aethra-game">
    <header className="topbar"><div className="top-inner">
      <div className="brand"><AethraSigil timbre="Luminoso" /><span>AETHRA<span>CARD GAME</span></span></div>
      <nav aria-label="Jogo"><button type="button" className="quiet" onClick={onExit}>← Lobby</button></nav>
    </div></header>
    <main className="layout in-match aethra-match">
      <div className="game-layout" aria-busy={Boolean(combat || draw.length)}>
        <section className="arena-panel" aria-label="Campo de batalha">
          <div className="arena-top">
            <div className="opponent-hand" aria-label={display.sides.opponent.hand.length + ' cartas na mão da IA'}>
              {display.sides.opponent.hand.map((_, index) => <span key={index} className="card-back" aria-hidden="true"
                data-draw-hand={'opponent-' + index} data-draw-pending={(!combat && draw.some(d => d.side === 'opponent' && d.index === index)) || undefined}>
                <span className="mark"><span /></span>
              </span>)}
            </div>
            {hero('opponent')}<Deck side="opponent" />
          </div>
          <div className="battlefield">
            {sides.map(side => <div key={side} className={'field-row ' + side}>
              {side === 'player' && <div className="midline"><span className="mark"><span /></span>
                {scenario && <details className="ag-scenario"><summary>{scenario.name}</summary><p>{cardText(scenario)}</p></details>}
              </div>}
              {board(side)}
            </div>)}
            {display.finished && <div className="match-result"><h2 role="status">{display.winner === null ? 'Empate' : display.winner === 'player' ? 'Vitória' : 'Derrota'}</h2></div>}
          </div>
          <div className="arena-bottom">
            <div className="energy ag-energy" role="img" aria-label={'Ekhon ' + player.energy + ' de ' + player.capacity +
              ', reserva ' + player.reserve + ', desgaste ' + player.wear + ' de ' + WEAR_THRESHOLD}>
              <span className="energy-label">{player.energy}<small>/{player.capacity}</small></span>
              <span className="pips" aria-hidden="true">{Array.from({ length: player.capacity }, (_, i) => <span key={i} className={i < player.energy ? 'charged' : 'spent'} />)}</span>
              <span className="ag-extra" title="Reserva e Desgaste">◇ {player.reserve}/{RESERVE_LIMIT} · {player.wear}/{WEAR_THRESHOLD}</span>
            </div>
            {hero('player')}
            <div className="player-actions"><div className="turn-panel"><div className="turn-buttons">
              {display.finished ? <button className="primary" onClick={onExit}>Lobby</button> :
                <button type="button" className="primary" disabled={!human} onClick={() => perform({ kind: 'end' })}
                  aria-label={match.active === 'player' ? 'Encerrar turno' : 'Turno da IA'}>
                  {match.active === 'player' ? 'Encerrar →' : 'IA ···'}
                </button>}
            </div></div><Deck side="player" /></div>
          </div>
        </section>
        <section className="hand-panel" aria-label="Sua mão">
          <div className="hand-cards" ref={handRef} style={{ '--hand-count': player.hand.length } as CSSProperties}>
            {player.hand.map((id, hand) => {
              const playable = playOptions(hand).length > 0
              return <HandCard key={ids[hand]} id={id} cost={effectiveCost(display, 'player', id)} hand={hand}
                offset={hand - (player.hand.length - 1) / 2} playable={playable} instance={ids[hand]!}
                selected={preview?.hand === hand} drawing={!combat && draw.some(d => d.side === 'player' && d.index === hand)}
                canDrag={human} onTap={() => read(id, '[data-draw-hand="player-' + hand + '"]', hand)}
                onDrop={(x, y) => dropCard(hand, x, y)} />
            })}
          </div>
        </section>
      </div>
      {selection && <div className="ag-selection" role="status">Escolha o alvo destacado
        <button type="button" onClick={() => setSelection(null)}>Cancelar</button></div>}
      {draw.length > 0 && !combat && <AethraDrawMotion cards={draw} hand={player.hand} onComplete={finishDraw} />}
    </main>
    {combat && <AethraCombatMotion visual={combat.visual} landed={combat.landed} />}
    {preview && <CardPreview preview={preview} playable={preview.hand !== undefined && previewOptions.length > 0}
      cost={preview.hand === undefined ? undefined : effectiveCost(match, 'player', preview.id)}
      reason={preview.hand !== undefined && !previewOptions.length ? blockedReason(preview.hand) : undefined}
      onConfirm={() => preview.hand !== undefined && selectPlay(preview.hand)}
      onClose={() => setPreview(null)} onDrop={(x, y) => preview.hand !== undefined && dropCard(preview.hand, x, y)}
      targets={previewTargets} />}
    {paymentChoice && <div className="ag-payment" role="dialog" aria-label="Usar Reserva">
      <strong>Reserva para este Feitiço</strong>
      {paymentChoice.amounts.map(n => <button type="button" key={n} onClick={() => selectPlay(paymentChoice.hand, n, paymentChoice.slot)}>{n}</button>)}
      <button type="button" onClick={() => setPaymentChoice(null)}>Cancelar</button>
    </div>}
  </div>
}
