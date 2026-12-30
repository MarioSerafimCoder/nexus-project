import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { COMBAT_DURATION, CombatFx, IMPACT_AT, REDUCED_DURATION } from './CombatFx.tsx'
import type { CombatVisual } from './CombatFx.tsx'
import { DrawMotion } from './DrawMotion.tsx'
import { chooseAction } from './game/ai.ts'
import { combatFeedback } from './game/combat-feedback.ts'
import { drawnCards, openingDraws } from './game/draw-feedback.ts'
import type { Draw } from './game/draw-feedback.ts'
import { cardText, getCard } from './game/cards.ts'
import type { Card, Side } from './game/cards.ts'
import { applyAction, CORE_HEALTH, createMatch, legalActions, sameTarget, SLOT_COUNT, unitCard } from './game/engine.ts'
import type { Action, Match, Target, Unit } from './game/engine.ts'

const SAVE = 'nexus-match-v1'
const pilots = {
  player: { name: 'Vanguarda Prisma', pilot: 'Você', art: 1 },
  opponent: { name: 'Forja Rubra', pilot: 'Adversário · IA', art: 4 },
}

type Selection = { hand: number } | { slot: number }
type Modal = 'rules' | 'restart' | null
type Combat = { before: Match; visual: CombatVisual; landed: boolean; announcement: string }

function anchor(target: Target): string {
  return `${target.side}-${target.slot ?? 'core'}`
}

function loadMatch(): Match | null {
  try {
    const raw = localStorage.getItem(SAVE)
    if (!raw) return null
    const match = JSON.parse(raw) as Match
    for (const side of ['player', 'opponent'] as const) {
      const pilot = match.sides[side]
      if (pilot.board.length !== SLOT_COUNT || !Number.isFinite(pilot.health)) return null
      for (const id of [...pilot.deck, ...pilot.hand]) getCard(id)
      for (const unit of pilot.board) if (unit) unitCard(unit)
    }
    if (!['player', 'opponent'].includes(match.active) || !Array.isArray(match.log)) return null
    return match
  } catch {
    return null
  }
}

function Art({ index, className = '' }: { index: number; className?: string }) {
  const position = { '--art-x': `${index % 3 * 50}%`, '--art-y': `${Math.floor(index / 3) * 100}%` } as CSSProperties
  return <span className={`art ${className}`} style={position} aria-hidden="true" />
}

function Mark() {
  return <span className="mark" aria-hidden="true"><span /></span>
}

function Deck({ side }: { side: Side }) {
  return <div className="deck-stack" data-draw-deck={side} role="img" aria-label={side === 'player' ? 'Seu baralho' : 'Baralho da IA'}>
    <Mark />
  </div>
}

function Core({ side, match, target, onClick }: {
  side: Side; match: Match; target: boolean; onClick: () => void
}) {
  const pilot = match.sides[side]
  return (
    <button type="button" className={`core ${side}${target ? ' target' : ''}`} onClick={onClick}
      data-combat-anchor={anchor({ side, slot: null })}
      aria-disabled={!target} tabIndex={target ? 0 : -1} aria-label={`${pilots[side].name}, ${side === 'player' ? 'seu núcleo' : 'núcleo da IA'}, ${pilot.health} de vida${target ? ', alvo válido' : ''}`}>
      <Art index={pilots[side].art} className="core-art" />
      <span className="core-info visually-hidden">
        <span className="pilot-label">{pilots[side].pilot}</span>
        <strong>{pilots[side].name}</strong>
        <span className="health-track"><span style={{ width: `${pilot.health / CORE_HEALTH * 100}%` }} /></span>
      </span>
      <span className="core-life"><span aria-hidden="true">♥</span> {pilot.health}<small>/{CORE_HEALTH}</small></span>
    </button>
  )
}

function Stats({ attack, health }: { attack: number; health: number }) {
  return <span className="stats"><span title="Ataque">✦ {attack}</span><span title="Vida">♥ {health}</span></span>
}

function FieldSlot({ unit, side, slot, selected, target, deployable, ready, selectable, onClick }: {
  unit: Unit | null; side: Side; slot: number; selected: boolean; target: boolean; deployable: boolean; ready: boolean; selectable: boolean; onClick: () => void
}) {
  const card = unit ? unitCard(unit) : null
  const available = target || deployable || selectable || selected
  const name = card && unit
    ? `${card.name}, ${card.attack} de ataque, ${unit.health} de vida${card.guard ? ', guarda' : ''}${ready ? ', pronto para atacar' : ''}${target ? ', alvo válido' : ''}`
    : `Posição ${slot + 1} vazia ${side === 'player' ? 'no seu campo' : 'no campo da IA'}${deployable ? ', disponível para invocação' : ''}`
  return (
    <button type="button" className={`slot ${side}${card ? ' occupied' : ''}${card?.guard ? ' guard' : ''}${selected ? ' selected' : ''}${target ? ' target' : ''}${deployable ? ' deployable' : ''}${ready ? ' ready' : ''}${unit && !unit.ready ? ' spent' : ''}`}
      data-combat-anchor={anchor({ side, slot })}
      aria-label={name} aria-pressed={selectable ? selected : undefined} aria-disabled={!available} tabIndex={available ? 0 : -1} onClick={onClick}>
      {card && unit ? <>
        <Art index={card.art} className="unit-art" />
        {card.guard && <span title="Guarda" className="guard-mark" aria-hidden="true">⬟</span>}
        {ready && <span title="Pronta para atacar" className="ready-mark" aria-hidden="true" />}
        {target && <span className="target-mark" aria-hidden="true">◎</span>}
        <span className="unit-caption"><Stats attack={card.attack} health={unit.health} /></span>
      </> : <span aria-hidden="true" className="slot-cross">{deployable ? '↓' : '+'}</span>}
    </button>
  )
}

function HandCard({ card, playable, selected, previewOpen, reason, offset, index, drawing, onClick }: {
  card: Card; playable: boolean; selected: boolean; previewOpen: boolean; reason: string | null; offset: number; index: number; drawing: boolean; onClick: () => void
}) {
  const pointer = useRef<{ x: number; y: number } | null>(null)
  const moved = useRef(false)
  const [pressed, setPressed] = useState(false)
  const fan = { '--card-offset': offset, '--card-tilt': `${offset * 2.2}deg`, '--card-drop': `${Math.abs(offset) * 3}px` } as CSSProperties
  return (
    <button type="button" data-draw-hand={`player-${index}`} data-draw-pending={drawing || undefined}
      className={`hand-card ${playable ? 'playable' : 'blocked'}${selected ? ' selected' : ''}${previewOpen ? ' preview-open' : ''}${pressed ? ' pressed' : ''}`}
      aria-pressed={selected} style={fan}
      onPointerDown={(event) => { if (event.isPrimary && event.button === 0) { pointer.current = { x: event.clientX, y: event.clientY }; moved.current = false; setPressed(true) } }}
      onPointerMove={(event) => { const start = pointer.current; if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) { moved.current = true; setPressed(false) } }}
      onPointerUp={() => { pointer.current = null; setPressed(false) }}
      onPointerCancel={() => { pointer.current = null; moved.current = true; setPressed(false) }}
      onPointerLeave={(event) => {
        if (event.pointerType !== 'mouse') return
        const start = pointer.current
        if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) moved.current = true
        setPressed(false)
      }}
      onClick={(event) => { if (event.detail === 0 || !moved.current) onClick(); moved.current = false }}
      aria-label={`${card.name}, custo ${card.cost}. ${cardText(card)} ${reason ?? 'Jogável.'}`}>
      <span className="cost" title="Custo de energia">{card.cost}</span>
      {playable && <span className="playable-card-mark" aria-hidden="true">✓</span>}
      <Art index={card.art} className="hand-art" />
      <span className="hand-copy">
        <strong>{card.name}</strong>
        {card.kind === 'unit' && <Stats attack={card.attack} health={card.health} />}
      </span>
    </button>
  )
}

function CardPreview({ card, reason, needsTarget, onConfirm, onClose }: {
  card: Card; reason: string | null; needsTarget: boolean; onConfirm: (keyboard: boolean) => void; onClose: () => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const gesture = useRef<{ x: number; y: number; id: number } | null>(null)
  const suppressClick = useRef(false)
  const [drag, setDrag] = useState(0)
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  return (
    <dialog ref={dialogRef} className="card-preview-layer" aria-label={`Carta ampliada: ${card.name}`}
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <button type="button" className={`card-preview ${reason ? 'blocked' : 'playable'}${dragging ? ' dragging' : ''}`}
        style={{ '--preview-drag': `${drag}px` } as CSSProperties}
        aria-label={`${card.name}, custo ${card.cost}.${card.kind === 'unit' ? ` ${card.attack} ataque e ${card.health} vida.` : ''} ${cardText(card)} ${reason ?? (needsTarget ? 'Confirme para escolher um alvo.' : 'Toque para jogar.')} Deslize para baixo ou pressione Esc para retornar à mão.`}
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return
          gesture.current = { x: event.clientX, y: event.clientY, id: event.pointerId }
          suppressClick.current = false
          event.currentTarget.setPointerCapture(event.pointerId)
        }}
        onPointerMove={(event) => {
          const start = gesture.current
          if (!start || start.id !== event.pointerId) return
          const dx = event.clientX - start.x
          const dy = event.clientY - start.y
          if (Math.hypot(dx, dy) > 12) { suppressClick.current = true; setDragging(true) }
          setDrag(Math.max(0, dy))
        }}
        onPointerUp={(event) => {
          const start = gesture.current
          gesture.current = null
          setDragging(false)
          setDrag(0)
          if (!start || start.id !== event.pointerId) return
          const dx = event.clientX - start.x
          const dy = event.clientY - start.y
          if (Math.hypot(dx, dy) > 12) suppressClick.current = true
          if (dy > 68 && dy > Math.abs(dx)) onClose()
        }}
        onPointerCancel={() => { gesture.current = null; suppressClick.current = true; setDragging(false); setDrag(0) }}
        onClick={(event) => {
          if (event.detail === 0 || !suppressClick.current) onConfirm(event.detail === 0)
          suppressClick.current = false
        }}>
        <span className="cost" title="Custo de energia">{card.cost}</span>
        <Art index={card.art} className="preview-art" />
        <span className="preview-copy">
          <span className="card-type">{card.kind === 'unit' ? 'Unidade' : 'Tática'}</span>
          <strong>{card.name}</strong>
          <span className="card-desc">{cardText(card)}</span>
          {card.kind === 'unit' && <Stats attack={card.attack} health={card.health} />}
          {reason && <span className="preview-status">{reason}</span>}
          <span className="preview-handle" aria-hidden="true">⌄</span>
        </span>
      </button>
    </dialog>
  )
}

function Energy({ energy, capacity }: { energy: number; capacity: number }) {
  return <div className="energy" role="img" aria-label={`Energia ${energy} de ${capacity}`}>
    <span className="energy-label" aria-hidden="true">{energy}<small>/{capacity}</small></span>
    <span className="pips" aria-hidden="true">{Array.from({ length: capacity }, (_, index) => (
      <span key={index} className={index < energy ? 'charged' : 'spent'} />
    ))}</span>
  </div>
}

function Lobby({ onStart }: { onStart: () => void }) {
  return (
    <section className="lobby" aria-label="Nova partida">
      <div className="duel-art">
        <Art index={0} className="duel-player" />
        <Art index={4} className="duel-opponent" />
        <div className="duel-meet"><Mark /></div>
        <div className="duel-name"><span>Você</span><strong>Vanguarda Prisma</strong></div>
        <div className="duel-name hostile"><span>Adversário · IA</span><strong>Forja Rubra</strong></div>
      </div>
      <div className="lobby-footer">
        <div><h2>Duelo de núcleos</h2><p>Mobilize suas unidades e reduza o núcleo inimigo a zero.</p></div>
        <button type="button" className="primary" onClick={onStart}>Iniciar partida <span aria-hidden="true">→</span></button>
      </div>
    </section>
  )
}

function Dialog({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])
  return <dialog ref={ref} onCancel={onClose} aria-labelledby="dialog-title">
    {children}
  </dialog>
}

export function App() {
  const [committedMatch, setMatch] = useState(loadMatch)
  const currentMatch = useRef(committedMatch)
  const [combat, setCombat] = useState<Combat | null>(null)
  const [draw, setDraw] = useState<Draw[] | null>(null)
  const finishDraw = useCallback(() => setDraw(null), [])
  const timers = useRef<number[]>([])
  const match = combat && !combat.landed ? combat.before : committedMatch
  const [selection, setSelection] = useState<Selection | null>(null)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [modal, setModal] = useState<Modal>(null)
  const turnHeading = useRef<HTMLHeadingElement>(null)
  const handRef = useRef<HTMLDivElement>(null)
  const handPositions = useRef<{ index: number; rect: DOMRect }[] | null>(null)
  const focusTarget = useRef(false)

  const stopCombat = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer))
    timers.current = []
  }, [])

  useEffect(() => stopCombat, [stopCombat])

  const resolveAction = useCallback((before: Match, action: Action) => {
    if (timers.current.length || currentMatch.current !== before) return
    const after = applyAction(before, action)
    if (after === before) return
    const newCards = drawnCards(before, after, action)
    if (newCards.some((card) => card.side === 'player')) {
      const removed = action.kind === 'cast' ? action.hand : -1
      handPositions.current = Array.from(handRef.current?.querySelectorAll<HTMLElement>('.hand-card') ?? [])
        .flatMap((card, index) => index === removed ? [] : [{ index: index > removed && removed >= 0 ? index - 1 : index, rect: card.getBoundingClientRect() }])
    }
    if (newCards.length) setDraw(newCards)
    const feedback = combatFeedback(before, after, action)
    if (feedback) {
      const rectFor = (target: Target) => document.querySelector(`[data-combat-anchor="${anchor(target)}"]`)?.getBoundingClientRect()
      const impacts = feedback.impacts.flatMap((impact) => {
        const rect = rectFor(impact.target)
        return rect ? [{ impact, rect }] : []
      })
      if (impacts.length) {
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        const delay = reduced ? 0 : IMPACT_AT
        const sourceCard = 'hand' in action && before.active === 'player'
          ? (document.querySelector('.card-preview') ?? handRef.current?.children[action.hand])?.getBoundingClientRect()
          : null
        const source = feedback.source ? rectFor(feedback.source) : sourceCard ?? rectFor({ side: before.active, slot: null })
        const visual = { kind: feedback.kind, source: source ?? null, impacts, delay }
        const announcement = impacts.map(({ impact }) => {
          const unit = impact.target.slot === null ? null : before.sides[impact.target.side].board[impact.target.slot]
          const name = impact.target.slot === null ? `Núcleo ${impact.target.side === 'player' ? 'do jogador' : 'da IA'}` : unit ? getCard(unit.card).name : 'Unidade'
          if (impact.kind === 'deploy') return 'Unidade entrou em campo.'
          return `${name}: ${impact.amount} de ${impact.kind === 'heal' ? 'cura' : 'dano'}.${impact.defeated ? ' Destruído.' : ''}`
        }).join(' ')
        setCombat({ before, visual, landed: reduced, announcement })
        if (!reduced) timers.current.push(window.setTimeout(() => setCombat((effect) => effect && { ...effect, landed: true }), delay))
        timers.current.push(window.setTimeout(() => {
          stopCombat()
          setCombat(null)
        }, reduced ? REDUCED_DURATION : COMBAT_DURATION))
      }
    }
    currentMatch.current = after
    setMatch(after)
  }, [stopCombat])

  useLayoutEffect(() => {
    if (match !== committedMatch || !handPositions.current) return
    const positions = handPositions.current
    handPositions.current = null
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const animations: Animation[] = []
    for (const { index, rect } of positions) {
      const card = handRef.current?.querySelector<HTMLElement>(`[data-draw-hand="player-${index}"]`)
      if (!card) continue
      const next = card.getBoundingClientRect()
      const dx = rect.left + rect.width / 2 - next.left - next.width / 2
      const dy = rect.top + rect.height / 2 - next.top - next.height / 2
      if (Math.hypot(dx, dy) < 1) continue
      const transform = getComputedStyle(card).transform
      const finalTransform = transform === 'none' ? '' : transform
      animations.push(card.animate([
        { transform: `translate(${dx}px, ${dy}px) ${finalTransform}` },
        { transform: finalTransform || 'none' },
      ], { duration: 250, easing: 'cubic-bezier(.2,.75,.25,1)' }))
    }
    return () => animations.forEach((animation) => animation.cancel())
  }, [match, committedMatch])

  useEffect(() => {
    if (!focusTarget.current) return
    focusTarget.current = false
    document.querySelector<HTMLButtonElement>('.slot.deployable, .slot.target, .core.target')?.focus({ preventScroll: true })
  }, [selection, previewOpen])

  useEffect(() => {
    if (!selection || modal || previewOpen) return
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') setSelection(null)
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [selection, modal, previewOpen])

  useEffect(() => {
    if (!committedMatch) return
    try { localStorage.setItem(SAVE, JSON.stringify(committedMatch)) } catch { /* A partida segue na memória. */ }
  }, [committedMatch])

  useEffect(() => {
    if (!committedMatch || committedMatch.active !== 'opponent' || committedMatch.winner || combat || draw || modal === 'restart') return
    const action = chooseAction(committedMatch)
    const timer = window.setTimeout(() => resolveAction(committedMatch, action), action.kind === 'end' ? 300 : 175)
    return () => window.clearTimeout(timer)
  }, [committedMatch, combat, draw, modal, resolveAction])

  useEffect(() => {
    if (match?.winner) turnHeading.current?.focus()
  }, [match?.winner])

  const canPlay = Boolean(match && !match.winner && match.active === 'player' && !combat && !draw)
  const actions = match && !match.winner && match.active === 'player' && !combat ? legalActions(match) : []
  const chosen = actions.filter((action) => {
    if (!selection) return false
    return 'hand' in selection
      ? 'hand' in action && action.hand === selection.hand
      : action.kind === 'attack' && action.slot === selection.slot
  })
  const selectedId = selection && 'hand' in selection ? match?.sides.player.hand[selection.hand] : undefined
  const selectedCard = selectedId ? getCard(selectedId) : null
  const needsTarget = chosen.length > 1 && chosen.every((action) => action.kind === 'cast')
  const status = match?.winner ? (match.winner === 'player' ? 'Vitória!' : 'Derrota') : match?.active === 'player' ? 'Seu turno' : 'Turno da IA'

  function start() {
    stopCombat()
    handPositions.current = null
    setCombat(null)
    setModal(null)
    setSelection(null)
    setPreviewOpen(false)
    const next = createMatch()
    currentMatch.current = next
    setMatch(next)
    setDraw(openingDraws(next))
  }

  function perform(action: Action) {
    if (!match || !canPlay) return
    resolveAction(match, action)
    setSelection(null)
    setPreviewOpen(false)
  }

  function targetAction(target: Target) {
    return chosen.find((action) =>
      (action.kind === 'attack' || action.kind === 'cast') && sameTarget(action.target, target),
    )
  }

  function tapTarget(target: Target) {
    if (draw) return
    const action = targetAction(target)
    if (action) perform(action)
  }

  function tapHand(hand: number) {
    if (combat || draw) return
    setSelection({ hand })
    setPreviewOpen(true)
  }

  function closePreview() {
    setPreviewOpen(false)
    setSelection(null)
  }

  function confirmPreview(keyboard: boolean) {
    const deploy = chosen.find((action) => action.kind === 'deploy')
    const cast = chosen.length === 1 && chosen[0]?.kind === 'cast' ? chosen[0] : null
    const action = deploy ?? cast
    if (action) perform(action)
    else if (!chosen.length) closePreview()
    else {
      focusTarget.current = keyboard
      setPreviewOpen(false)
    }
  }

  function blockedReason(card: Card, playable: boolean): string | null {
    if (match?.winner) return 'Partida encerrada.'
    if (!canPlay) return 'Aguarde o seu turno.'
    if (playable) return null
    if (card.cost > (match?.sides.player.energy ?? 0)) return 'Energia insuficiente.'
    if (card.kind === 'unit') return 'Seu campo está cheio.'
    if (card.effect.kind === 'draw') return 'Baralho vazio.'
    return 'Sem alvos válidos.'
  }

  return (
    <>
      <header className="topbar">
        <div className="top-inner">
          <div className="brand"><Mark /><span>NEXUS<span>PROJECT</span></span></div>
          <nav aria-label="Jogo">
            <button className="quiet" onClick={() => setModal('rules')}><span className="help-icon" aria-hidden="true">?</span> Regras</button>
            {match && <button className="quiet" onClick={() => match.winner ? start() : setModal('restart')}><span aria-hidden="true">↻</span> Reiniciar</button>}
          </nav>
        </div>
      </header>
      <main className={`layout${match ? ' in-match' : ''}`}>
        <div className="page-title">
          <h1>Arena tática</h1>
          <span className="match-mode"><span /> Partida solo</span>
        </div>
        {!match ? <Lobby onStart={start} /> : (
          <div className="game-layout" aria-busy={Boolean(combat || draw)}>
            <section className="arena-panel" aria-label="Campo de batalha">
              <div className="arena-top">
                <div className="opponent-hand" aria-label={`${match.sides.opponent.hand.length} cartas na mão da IA`}>
                  {match.sides.opponent.hand.map((_, index) => <span key={index} className="card-back" aria-hidden="true"
                    data-draw-hand={`opponent-${index}`} data-draw-pending={Boolean(draw?.some((card) => card.side === 'opponent' && card.index === index) && match === committedMatch) || undefined}><Mark /></span>)}
                </div>
                <div className="core-center"><Core side="opponent" match={match} target={Boolean(targetAction({ side: 'opponent', slot: null }))} onClick={() => tapTarget({ side: 'opponent', slot: null })} /></div>
                <Deck side="opponent" />
              </div>
              <div className="battlefield">
                {match.winner && <div className="match-result" role="status"><h2 tabIndex={-1} ref={turnHeading}>{status}</h2></div>}
                {(['opponent', 'player'] as const).map((side) => (
                  <div key={side} className={`field-row ${side}`}>
                    {side === 'player' && <div className="midline"><Mark /></div>}
                    <div className="slots">
                      {match.sides[side].board.map((unit, slot) => {
                        const target = { side, slot }
                        const legalTarget = targetAction(target)
                        const deploy = side === 'player' ? chosen.find((action) => action.kind === 'deploy' && action.slot === slot) : undefined
                        const current = side === 'player' && selection !== null && 'slot' in selection && selection.slot === slot
                        const attacker = side === 'player' && actions.some((action) => action.kind === 'attack' && action.slot === slot)
                        const ready = side === 'player' ? attacker : Boolean(!match.winner && match.active === side && unit?.ready)
                        return <FieldSlot key={slot} unit={unit} side={side} slot={slot} selected={current}
                          target={Boolean(legalTarget)} deployable={Boolean(deploy)} ready={ready} selectable={attacker}
                          onClick={() => {
                            if (draw) return
                            const action = legalTarget ?? deploy
                            if (action) perform(action)
                            else if (attacker) setSelection(current ? null : { slot })
                          }} />
                      })}
                    </div>
                  </div>
                ))}
              </div>
              <div className="arena-bottom">
                <Energy energy={match.sides.player.energy} capacity={match.sides.player.capacity} />
                <div className="core-center"><Core side="player" match={match} target={Boolean(targetAction({ side: 'player', slot: null }))} onClick={() => tapTarget({ side: 'player', slot: null })} /></div>
                <div className="player-actions">
                <section className="turn-panel" aria-label="Controles do turno">
                  {!match.winner && <div className="turn-heading visually-hidden">
                    <div>
                      <span className="eyebrow">Turno {String(match.turn).padStart(2, '0')}</span>
                      <h2 tabIndex={-1} ref={turnHeading} aria-live="polite">{status}</h2>
                    </div>
                    <span className={`turn-dot${canPlay ? ' active' : ''}`} aria-hidden="true" />
                  </div>}
                  <div className="turn-buttons">
                    {match.winner ? <button type="button" className="primary" onClick={start}>Jogar novamente <span aria-hidden="true">↻</span></button> :
                    <button type="button" className="primary" aria-label={match.active === 'player' ? 'Encerrar turno' : 'Turno da IA'} disabled={!canPlay} onClick={() => perform({ kind: 'end' })}>
                      {match.active === 'player' ? <>Encerrar <span aria-hidden="true">→</span></> : <>IA <span aria-hidden="true">···</span></>}
                    </button>
                    }
                  </div>
                </section>
                <Deck side="player" />
                </div>
              </div>
            </section>

            <section className="hand-panel" aria-label="Sua mão">
              <h2 className="visually-hidden">Sua mão</h2>
              <div className="hand-cards" ref={handRef} style={{ '--hand-count': match.sides.player.hand.length } as CSSProperties}>
                {match.sides.player.hand.length === 0 && <p className="empty-hand">Você está sem cartas na mão.</p>}
                {match.sides.player.hand.map((id, hand) => {
                  const selected = Boolean(selection && 'hand' in selection && selection.hand === hand)
                  const card = getCard(id)
                  const playable = actions.some((action) => 'hand' in action && action.hand === hand)
                  return <HandCard key={`${hand}-${id}`} card={card} offset={hand - (match.sides.player.hand.length - 1) / 2}
                    index={hand} drawing={Boolean(draw?.some((card) => card.side === 'player' && card.index === hand) && match === committedMatch)}
                    playable={playable} reason={blockedReason(card, playable)} previewOpen={previewOpen && selected}
                    selected={selected} onClick={() => tapHand(hand)} />
                })}
              </div>
            </section>

          </div>
        )}
        {draw && !combat && <DrawMotion cards={draw} onComplete={finishDraw} />}
      </main>
      {combat && <CombatFx visual={combat.visual} landed={combat.landed} />}
      <span className="combat-announcement" role="status">{combat?.landed ? combat.announcement : ''}</span>
      {previewOpen && selectedCard && <CardPreview card={selectedCard} reason={blockedReason(selectedCard, chosen.length > 0)}
        needsTarget={needsTarget} onConfirm={confirmPreview} onClose={closePreview} />}
      {modal && <Dialog onClose={() => setModal(null)}>
        <div className="dialog-heading"><h2 id="dialog-title">{modal === 'rules' ? 'Como jogar' : 'Reiniciar a partida?'}</h2>
          <button className="quiet" aria-label="Fechar" onClick={() => setModal(null)}>×</button></div>
        {modal === 'rules' ? <>
          <ol className="rules-list">
            <li>Reduza o núcleo adversário de {CORE_HEALTH} a zero para vencer.</li>
            <li>A cada novo turno, compre uma carta e reponha a energia. Sua capacidade sobe em 1, até 7.</li>
            <li>Toque numa carta para ampliá-la e toque nela novamente para jogar. Deslize a carta ampliada para baixo para devolvê-la à mão. Táticas com vários alvos pedem que você escolha um destino.</li>
            <li>Unidades atacam uma vez por turno a partir do turno seguinte. Em combate, ambas causam dano. Atacantes precisam mirar uma Guarda inimiga quando houver uma em campo.</li>
            <li>Se o baralho acabar, cada tentativa de compra causa dano crescente ao seu núcleo.</li>
          </ol>
          <button className="primary" onClick={() => setModal(null)}>Entendi <span aria-hidden="true">→</span></button>
        </> : <>
          <p>A partida atual será substituída por uma nova.</p>
          <div className="dialog-actions"><button className="secondary" onClick={() => setModal(null)}>Cancelar</button><button className="primary" onClick={start}>Reiniciar</button></div>
        </>}
      </Dialog>}
    </>
  )
}
