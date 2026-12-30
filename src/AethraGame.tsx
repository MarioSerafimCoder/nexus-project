import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import {
  applyAction, cardText, effectiveCost, getCard, legalActions, RESERVE_LIMIT,
  SLOT_COUNT, unitAttack, WEAR_THRESHOLD,
} from './game/aethra/engine.ts'
import type { Action, Match, Side, Target } from './game/aethra/engine.ts'
import { chooseAction } from './game/aethra/ai.ts'
import { AethraSigil } from './AethraSigil.tsx'
import { AethraCardArt } from './AethraCardArt.tsx'
import './aethra-game.css'

type Difficulty = 'easy' | 'normal' | 'hard'
type Props = {
  initialMatch: Match
  onExit: () => void
  onSave?: (match: Match) => void
  difficulty?: Difficulty
}
type Play = Extract<Action, { kind: 'play' }>
type Selection = { kind: 'play'; hand: number; reserveSpent: number; slot?: number }
  | { kind: 'attack'; slot: number | null }
type Preview = { id: string; hand?: number }

const sameTarget = (a: Target | undefined, b: Target) => a?.side === b.side && a.slot === b.slot

function Sigil({ timbre }: { timbre: string }) {
  return <AethraSigil timbre={timbre} className="ag-sigil" />
}

function CardFace({ id, cost, convergenceState }: { id: string; cost?: number; convergenceState?: string }) {
  const card = getCard(id)
  return <>
    <span className="ag-card-top"><Sigil timbre={card.timbre} /><span>{card.timbre}</span>
      {cost !== undefined && <b className="ag-cost" aria-label={'Custo ' + cost}>{cost}</b>}
    </span>
    <span className="ag-art"><AethraCardArt card={card} /></span>
    <span className="ag-card-body">
      <small>{{ hero: 'Herói', unit: 'Lacaio', spell: 'Feitiço', weapon: 'Arma', scenario: 'Cenário' }[card.kind]}</small>
      <strong>{card.name}</strong>
      <span className="ag-card-text">{cardText(card)}</span>
      {convergenceState && <small className="ag-convergence">{convergenceState}</small>}
      <span className="ag-stats">
        {card.attack !== undefined && <span>✦ {card.attack}</span>}
        {card.health !== undefined && <span>♥ {card.health}</span>}
        {card.durability !== undefined && <span>◇ {card.durability}</span>}
      </span>
    </span>
  </>
}

export default function AethraGame({ initialMatch, onExit, onSave, difficulty = 'normal' }: Props) {
  const [match, setMatch] = useState(initialMatch)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [selection, setSelection] = useState<Selection | null>(null)
  const [payment, setPayment] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  const face = useRef<HTMLButtonElement>(null)
  const deck = useRef<HTMLDivElement>(null)
  const handArea = useRef<HTMLElement>(null)
  const previousHand = useRef<string[]>([])
  const source = useRef<HTMLElement | null>(null)
  const drag = useRef<number | null>(null)
  const suppress = useRef(false)
  const save = useRef(onSave)
  save.current = onSave
  const actions = legalActions(match)
  const human = match.active === 'player' && !match.finished
  const player = match.sides.player

  useLayoutEffect(() => {
    const remaining = [...previousHand.current]
    const origin = deck.current?.getBoundingClientRect()
    const buttons = handArea.current?.querySelectorAll<HTMLButtonElement>('.ag-hand-card')
    const motions: Animation[] = []
    if (origin && buttons && !window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
        document.documentElement.dataset.reducedMotion !== 'true') {
      player.hand.forEach((id, index) => {
        const oldIndex = remaining.indexOf(id)
        if (oldIndex >= 0) { remaining.splice(oldIndex, 1); return }
        const button = buttons[index]
        if (!button) return
        const destination = button.getBoundingClientRect()
        const x = origin.left + origin.width / 2 - destination.left - destination.width / 2
        const y = origin.top + origin.height / 2 - destination.top - destination.height / 2
        const motion = button.animate([
          { transform: 'translate(' + x + 'px,' + y + 'px) scale(.55)', opacity: .25 },
          { transform: 'translateY(-3px) scale(1)', opacity: 1, offset: .82 },
          { transform: 'none', opacity: 1 },
        ], { duration: 520, delay: Math.min(index * 45, 180), easing: 'cubic-bezier(.22,.68,.24,1)', fill: 'backwards' })
        motions.push(motion)
        void motion.finished.catch(() => {})
      })
    }
    previousHand.current = [...player.hand]
    return () => { for (const motion of motions) motion.cancel() }
  }, [player.hand])

  useEffect(() => { save.current?.(match) }, [match])
  useEffect(() => {
    if (match.finished || match.active === 'player') return
    const timer = window.setTimeout(() => {
      setMatch(current => applyAction(current, chooseAction(current, difficulty)))
    }, 650)
    return () => window.clearTimeout(timer)
  }, [match, difficulty])

  useLayoutEffect(() => {
    const modal = dialog.current
    if (!preview || !modal) return
    modal.showModal()
    const button = face.current
    const origin = source.current?.getBoundingClientRect()
    if (button && origin && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const dest = button.getBoundingClientRect()
      const x = origin.left + origin.width / 2 - dest.left - dest.width / 2
      const y = origin.top + origin.height / 2 - dest.top - dest.height / 2
      const motion = button.animate([
        { transform: 'translate(' + x + 'px,' + y + 'px) scale(' + origin.width / dest.width + ')', opacity: .75 },
        { transform: 'none', opacity: 1 },
      ], { duration: 420, easing: 'cubic-bezier(.22,.68,.24,1)' })
      void motion.finished.catch(() => {})
      return () => { motion.cancel(); modal.close() }
    }
    return () => { modal.close() }
  }, [preview])

  function closePreview() {
    setPreview(null)
    window.setTimeout(() => source.current?.focus({ preventScroll: true }), 0)
  }
  function openPreview(id: string, element: HTMLElement, hand?: number) {
    source.current = element
    const options = hand === undefined ? [] : playOptions(hand)
    setPayment(options.length ? Math.min(...options.map(a => a.reserveSpent ?? 0)) : 0)
    suppress.current = false
    setPreview({ id, hand })
  }
  function commit(action: Action) {
    if (!human) return
    const next = applyAction(match, action)
    if (next === match) return
    setPreview(null)
    setSelection(null)
    setMatch(next)
  }
  function playOptions(hand: number): Play[] {
    return actions.filter((a): a is Play => a.kind === 'play' && a.hand === hand)
  }
  function selectPlay() {
    if (preview?.hand === undefined || !human) return
    const options = playOptions(preview.hand).filter(a => (a.reserveSpent ?? 0) === payment)
    if (!options.length) return
    // Lacaios entram na primeira posição livre. Efeitos com alvos ainda
    // aguardam a escolha do jogador antes de confirmar a ação.
    const slot = options[0]?.slot
    const placement = slot === undefined ? options : options.filter(a => a.slot === slot)
    if (placement.length === 1) { commit(placement[0]!); return }
    setSelection({ kind: 'play', hand: preview.hand, reserveSpent: payment, ...(slot === undefined ? {} : { slot }) })
    closePreview()
  }
  function candidates(): Action[] {
    if (!selection) return []
    return actions.filter(a => selection.kind === 'attack'
      ? a.kind === 'attack' && a.slot === selection.slot
      : a.kind === 'play' && a.hand === selection.hand &&
        (a.reserveSpent ?? 0) === selection.reserveSpent &&
        (selection.slot === undefined || a.slot === selection.slot))
  }
  const pending = candidates()
  function chooseSlot(slot: number) {
    if (selection?.kind !== 'play') return
    const options = pending.filter(a => a.kind === 'play' && a.slot === slot)
    if (!options.length) return
    if (options.length === 1) commit(options[0]!)
    else setSelection({ ...selection, slot })
  }
  function chooseTarget(target: Target) {
    const option = pending.find(a => (a.kind === 'play' || a.kind === 'attack') && sameTarget(a.target, target))
    if (option) { commit(option); return true }
    return false
  }
  function isTarget(target: Target) {
    return pending.some(a => (a.kind === 'play' || a.kind === 'attack') && sameTarget(a.target, target))
  }
  function chooseAttack(slot: number | null) {
    if (!human) return
    if (actions.some(a => a.kind === 'attack' && a.slot === slot)) setSelection({ kind: 'attack', slot })
  }
  function swipeStart(e: ReactPointerEvent<HTMLButtonElement>) {
    drag.current = e.clientY
    suppress.current = false
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function swipeEnd(e: ReactPointerEvent<HTMLButtonElement>) {
    if (drag.current !== null && e.clientY - drag.current > 65) {
      suppress.current = true
      closePreview()
    }
    drag.current = null
  }
  const previewOptions = preview?.hand === undefined ? [] : playOptions(preview.hand)
  const payments = [...new Set(previewOptions.map(a => a.reserveSpent ?? 0))].sort((a, b) => a - b)
  const scenario = match.scenario ? getCard(match.scenario.card) : null
  const previewCard = preview ? getCard(preview.id) : null
  const hasOtherTimbre = previewCard && (player.playedTimbres.some(t => t !== 'Neutro' && t !== previewCard.timbre) ||
    player.board.some(u => u && getCard(u.card).timbre !== 'Neutro' && getCard(u.card).timbre !== previewCard.timbre))
  const convergenceState = preview?.hand !== undefined && previewCard?.convergence
    ? player.convergenceUsed ? 'Convergência já usada' : hasOtherTimbre ? 'Convergência disponível' : 'Convergência exige outro Timbre'
    : undefined
  function unavailableReason() {
    if (!human) return 'Aguarde seu turno.'
    if (!preview || !previewCard) return ''
    const cost = effectiveCost(match, 'player', preview.id)
    const available = player.energy + (previewCard.kind === 'spell' ? player.reserve : 0)
    if (cost > available) return 'Ekhon insuficiente.'
    if (player.health <= Math.floor((player.wear + cost) / WEAR_THRESHOLD)) return 'Desgaste impede este pagamento.'
    if (previewCard.kind === 'unit' && player.board.every(Boolean)) return 'Campo cheio.'
    return 'Sem alvo válido.'
  }

  function hero(side: Side) {
    const p = match.sides[side]
    const card = getCard(p.hero)
    const target: Target = { side, slot: null }
    const canAttack = side === 'player' && human && actions.some(a => a.kind === 'attack' && a.slot === null)
    return <div className={'ag-hero ' + side}>
      <button type="button" className={'ag-hero-face' + (isTarget(target) ? ' ag-target' : '')}
        onClick={() => { if (!chooseTarget(target) && canAttack) chooseAttack(null) }}>
        <Sigil timbre={card.timbre} /><span><strong>{card.name}</strong><small>{card.timbre}</small></span>
        <b>♥ {p.health}</b>
      </button>
      {canAttack && <button className="ag-hero-attack" type="button" onClick={() => chooseAttack(null)}>Atacar</button>}
      {p.weapon && <span className="ag-weapon">✦ {getCard(p.weapon.card).attack} · ◇ {p.weapon.durability}</span>}
      {side === 'player' && <div ref={deck} className="ag-deck" role="img" aria-label={'Seu baralho, ' + p.deck.length + ' cartas'}>
        <Sigil timbre="Neutro" /><small>{p.deck.length}</small>
      </div>}
    </div>
  }
  function board(side: Side) {
    return <div className="ag-board" aria-label={side === 'player' ? 'Seu campo' : 'Campo adversário'}>
      {Array.from({ length: SLOT_COUNT }, (_, slot) => {
        const unit = match.sides[side].board[slot]
        const target: Target = { side, slot }
        const deploy = side === 'player' && pending.some(a => a.kind === 'play' && a.slot === slot)
        const ready = side === 'player' && human && actions.some(a => a.kind === 'attack' && a.slot === slot)
        const card = unit ? getCard(unit.card) : null
        return <div key={slot} className={'ag-slot' + (isTarget(target) || deploy ? ' ag-target' : '') +
          (ready ? ' ag-ready' : '') + (selection?.kind === 'attack' && selection.slot === slot && side === 'player' ? ' ag-selected' : '')}>
          <button type="button" className="ag-slot-main" disabled={!unit && !deploy}
            aria-label={unit ? getCard(unit.card).name + ', posição ' + (slot + 1) : 'Posição ' + (slot + 1)}
            onClick={e => {
              if (chooseTarget(target)) return
              if (deploy) { chooseSlot(slot); return }
              if (ready) { chooseAttack(slot); return }
              if (unit) openPreview(unit.card, e.currentTarget)
            }}>
            {unit && card ? <><AethraCardArt card={card} /><span>✦ {unitAttack(unit)} <b>♥ {unit.health}</b></span></> : <span>{deploy ? '↓' : '·'}</span>}
          </button>
          {unit && <button type="button" className="ag-info" aria-label={'Ler ' + card?.name}
            onClick={e => openPreview(unit.card, e.currentTarget)}>i</button>}
        </div>
      })}
    </div>
  }

  return <main className="aethra-game">
    <header className="ag-header"><button type="button" onClick={onExit}>← Lobby</button>
      <strong>Aethra</strong><span>Turno {match.turn}</span></header>
    <section className="ag-arena">
      {hero('opponent')}{board('opponent')}
      <div className="ag-divider"><span>◇</span></div>
      {board('player')}{hero('player')}
      <div className="ag-scenario"><span>◇</span> {scenario ? scenario.name : 'Sem cenário'}
        {match.scenario && <small> · {match.scenario.owner === 'player' ? 'seu' : 'adversário'} · expira no turno próprio {match.scenario.expiresOn}</small>}
        {scenario && <details><summary>Ver efeito</summary><p>{cardText(scenario)}</p></details>}
      </div>
    </section>
    <div className="ag-resources">
      <span><Sigil timbre="Neutro" /> <b>{player.energy}/{player.capacity}</b><small>Ekhon</small></span>
      <span><b>◇ {player.reserve}/{RESERVE_LIMIT}</b><small>Reserva</small></span>
      <span><b>{player.wear}/{WEAR_THRESHOLD}</b><small>Desgaste</small></span>
      <button type="button" disabled={!human} onClick={() => commit({ kind: 'end' })}>Encerrar →</button>
    </div>
    {selection && <div className="ag-choice" role="status">
      {selection.kind === 'attack' ? 'Escolha o alvo do ataque' : 'Escolha uma posição ou alvo destacado'}
      <button type="button" onClick={() => setSelection(null)}>Cancelar</button>
    </div>}
    <section ref={handArea} className="ag-hand" aria-label="Cartas na mão">
      {player.hand.map((id, hand) => {
        const card = getCard(id)
        const playable = human && playOptions(hand).length > 0
        return <button key={id + '-' + hand} type="button" className={'ag-hand-card' + (playable ? ' ag-ready' : '')}
          onClick={e => openPreview(id, e.currentTarget, hand)}>
          <span className="ag-mini-cost">{effectiveCost(match, 'player', id)}</span>
          <span className="ag-hand-art"><AethraCardArt card={card} /></span><strong>{card.name}</strong>
        </button>
      })}
    </section>
    {match.finished && <div className="ag-result" role="status">
      <h2>{match.winner === null ? 'Empate' : match.winner === 'player' ? 'Vitória' : 'Derrota'}</h2>
      <button type="button" onClick={onExit}>Voltar ao lobby</button>
    </div>}
    {preview && <dialog ref={dialog} className="ag-dialog" onCancel={e => { e.preventDefault(); closePreview() }}
      onClick={e => { if (e.target === e.currentTarget) closePreview() }}>
      <div className="ag-preview-wrap">
        <button ref={face} type="button" className="ag-preview-card"
          onPointerDown={swipeStart} onPointerUp={swipeEnd} onPointerCancel={() => { drag.current = null }}
          onClick={() => {
            if (suppress.current) { suppress.current = false; return }
            if (preview.hand !== undefined && payments.length && human) selectPlay()
            else closePreview()
          }}>
          <CardFace id={preview.id} cost={preview.hand === undefined ? undefined : effectiveCost(match, 'player', preview.id)}
            convergenceState={convergenceState} />
        </button>
        {payments.length > 0 && human && preview.hand !== undefined && <>
          <div className="ag-pay">
            <label>Reserva <select value={payment} onChange={e => setPayment(Number(e.target.value))}>
              {payments.map(n => <option key={n} value={n}>{n}</option>)}
            </select></label>
            <span>Ekhon {effectiveCost(match, 'player', preview.id) - payment}</span>
            <span>Perda por desgaste {Math.floor((player.wear + effectiveCost(match, 'player', preview.id)) / WEAR_THRESHOLD)} PV</span>
          </div>
          <button type="button" className="ag-confirm" onClick={selectPlay}>Jogar carta</button>
        </>}
        {preview.hand !== undefined && !payments.length && <span className="ag-unavailable">{unavailableReason()}</span>}
        <button type="button" className="ag-close" onClick={closePreview}>Voltar</button>
      </div>
    </dialog>}
  </main>
}
