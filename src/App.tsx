import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { COMBAT_DURATION, CombatFx, IMPACT_AT, REDUCED_DURATION, SPELL_REVEAL } from './CombatFx.tsx'
import type { CombatVisual } from './CombatFx.tsx'
import { DrawMotion } from './DrawMotion.tsx'
import { PreviewMotion, useHandCardDrag } from './PreviewMotion.tsx'
import { TargetGuide } from './TargetGuide.tsx'
import { PlayerLobby } from './PlayerLobby.tsx'
import { AethraShell } from './AethraShell.tsx'
import type { Difficulty } from './lobby-types.ts'
import { defaultPlayerDeck, validateDeck } from './game/decks.ts'
import { MATCH_CONFIG_SAVE, PROFILE_SAVE, readMatchConfig, readProfile } from './player-profile.ts'
import { isReducedMotion } from './motion.ts'
import { PlaytestDialog } from './PlaytestDialog.tsx'
import { abandonRun, beginRun, emptyLedger, finishRun, PLAYTEST_SAVE, rateRun, restoreLedger } from './playtest.ts'
import type { Ledger } from './playtest.ts'
import { advanceHandIdentity, createHandIdentity, restoreHandIdentity } from './hand-identity.ts'
import type { HandIdentity } from './hand-identity.ts'
import { chooseAction } from './game/ai.ts'
import { combatFeedback } from './game/combat-feedback.ts'
import { drawnCards, openingDraws } from './game/draw-feedback.ts'
import type { Draw } from './game/draw-feedback.ts'
import { cardText, getCard } from './game/cards.ts'
import type { Card, Side } from './game/cards.ts'
import { applyAction, CORE_HEALTH, createMatch, legalActions, sameTarget, SLOT_COUNT, unitCard } from './game/engine.ts'
import type { Action, Match, Target, Unit } from './game/engine.ts'

const SAVE = 'nexus-match-v1'
const HAND_SAVE = 'nexus-hand-identity-v1'
const PLAYTEST_LINK = 'nexus-playtest-match-v1'
const pilots = {
  player: { name: 'Vanguarda Prisma', pilot: 'Você', art: 1 },
  opponent: { name: 'Forja Rubra', pilot: 'Adversário · IA', art: 4 },
}

type Selection = { hand: number } | { slot: number }
type Modal = 'rules' | 'restart' | 'replace' | 'playtest' | 'review' | null
type Combat = { before: Match; beforeHandIds: number[]; visual: CombatVisual; landed: boolean; announcement: string }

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

function loadHandIdentity(match: Match | null): HandIdentity {
  const cards = match?.sides.player.hand ?? []
  try {
    const saved = localStorage.getItem(HAND_SAVE)
    return restoreHandIdentity(saved ? JSON.parse(saved) as unknown : null, cards)
  } catch {
    return createHandIdentity(cards)
  }
}

function loadLedger(): Ledger {
  try { return restoreLedger(localStorage.getItem(PLAYTEST_SAVE)) } catch { return emptyLedger() }
}

function loadPlaytestLink(): string | null {
  try { return localStorage.getItem(PLAYTEST_LINK) } catch { return null }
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
    ? `${card.name}, ${card.attack} de ataque, ${unit.health} de vida${card.guard ? ', guarda' : ''}${unit.summoning ? ', aguarda o próximo turno' : ''}${ready ? ', pronto para atacar' : ''}${target ? ', alvo válido' : ''}`
    : `Posição ${slot + 1} vazia ${side === 'player' ? 'no seu campo' : 'no campo da IA'}${deployable ? ', disponível para invocação' : ''}`
  return (
    <button type="button" className={`slot ${side}${card ? ' occupied' : ''}${card?.guard ? ' guard' : ''}${selected ? ' selected' : ''}${target ? ' target' : ''}${deployable ? ' deployable' : ''}${ready ? ' ready' : ''}${unit?.summoning ? ' summoning' : ''}${unit && !unit.ready ? ' spent' : ''}`}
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

function HandCard({ card, playable, selected, previewOpen, reason, offset, index, instance, drawing, canDrag, onClick, onDrop }: {
  card: Card; playable: boolean; selected: boolean; previewOpen: boolean; reason: string | null; offset: number; index: number; instance: number; drawing: boolean; canDrag: boolean; onClick: () => void; onDrop: (x: number, y: number) => boolean
}) {
  const drag = useHandCardDrag({ enabled: playable && canDrag && !drawing, onTap: onClick, onDrop })
  const fan = { '--card-offset': offset, '--card-tilt': `${offset * 2.2}deg`, '--card-drop': `${Math.abs(offset) * 3}px` } as CSSProperties
  return (
    <button type="button" data-draw-hand={`player-${index}`} data-hand-instance={instance} data-draw-pending={drawing || undefined}
      className={`hand-card ${playable ? 'playable' : 'blocked'}${selected ? ' selected' : ''}${previewOpen ? ' preview-open' : ''}`}
      aria-pressed={selected} style={fan}
      {...drag}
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

function CardPreview({ card, hand, reason, needsTarget, targetSelectors, onConfirm, onClose, onDrop }: {
  card: Card; hand: number; reason: string | null; needsTarget: boolean; targetSelectors: string[]
  onConfirm: (keyboard: boolean) => void; onClose: () => void; onDrop: (x: number, y: number) => boolean
}) {
  const label = `${card.name}, custo ${card.cost}.${card.kind === 'unit' ? ` ${card.attack} ataque e ${card.health} vida.` : ''} ${cardText(card)} ${reason ?? (needsTarget ? 'Confirme para escolher um alvo.' : 'Toque para jogar.')} Deslize para baixo ou pressione Esc para retornar à mão.`
  return (
    <PreviewMotion sourceSelector={`[data-draw-hand="player-${hand}"]`} label={label} playable={!reason}
      onConfirm={onConfirm} onClose={onClose} onDrop={onDrop} targetSelectors={targetSelectors}>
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
    </PreviewMotion>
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
  const [edition, setEdition] = useState<'aethra' | 'nexus'>(() =>
    new URLSearchParams(window.location.search).get('edition') === 'nexus' ? 'nexus' : 'aethra')
  function changeEdition(next: 'aethra' | 'nexus') {
    const url = new URL(window.location.href)
    if (next === 'nexus') url.searchParams.set('edition', 'nexus')
    else url.searchParams.delete('edition')
    window.history.replaceState(null, '', url)
    setEdition(next)
  }
  return edition === 'aethra'
    ? <AethraShell onNexus={() => changeEdition('nexus')} />
    : <NexusApp onAethra={() => changeEdition('aethra')} />
}

function NexusApp({ onAethra }: { onAethra: () => void }) {
  const [committedMatch, setMatch] = useState(loadMatch)
  const [view, setView] = useState<'lobby' | 'game'>('lobby')
  const [profile, setProfile] = useState(readProfile)
  const [matchConfig, setMatchConfig] = useState(readMatchConfig)
  const [pendingDifficulty, setPendingDifficulty] = useState<Difficulty | null>(null)
  const [ledger, setLedger] = useState(loadLedger)
  const [playtestLink, setPlaytestLink] = useState(loadPlaytestLink)
  const currentMatch = useRef(committedMatch)
  const [handIdentity, setHandIdentity] = useState(() => loadHandIdentity(committedMatch))
  const currentHandIdentity = useRef(handIdentity)
  const [combat, setCombat] = useState<Combat | null>(null)
  const [draw, setDraw] = useState<Draw[] | null>(null)
  const finishDraw = useCallback(() => setDraw(null), [])
  const timers = useRef<number[]>([])
  const match = combat && !combat.landed ? combat.before : committedMatch
  const displayedHandIds = combat && !combat.landed ? combat.beforeHandIds : handIdentity.ids
  const [selection, setSelection] = useState<Selection | null>(null)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [modal, setModal] = useState<Modal>(null)
  const turnHeading = useRef<HTMLHeadingElement>(null)
  const handRef = useRef<HTMLDivElement>(null)
  const handPositions = useRef<{ instance: number; rect: DOMRect }[] | null>(null)
  const focusTarget = useRef(false)
  const hadCombat = useRef(false)

  const stopCombat = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer))
    timers.current = []
  }, [])

  useEffect(() => stopCombat, [stopCombat])

  useLayoutEffect(() => {
    document.documentElement.dataset.reducedMotion = String(profile.settings.reducedMotion)
    return () => { delete document.documentElement.dataset.reducedMotion }
  }, [profile.settings.reducedMotion])

  useEffect(() => {
    try { localStorage.setItem(PROFILE_SAVE, JSON.stringify(profile)) } catch { /* Preferências mantidas nesta sessão. */ }
  }, [profile])

  useEffect(() => {
    try { localStorage.setItem(MATCH_CONFIG_SAVE, JSON.stringify(matchConfig)) } catch { /* Configuração mantida nesta sessão. */ }
  }, [matchConfig])

  useLayoutEffect(() => {
    if (combat) { hadCombat.current = true; return }
    if (!hadCombat.current) return
    hadCombat.current = false
    if (!window.matchMedia('(min-width: 651px)').matches) return
    const battlefield = document.querySelector<HTMLElement>('.battlefield')
    if (!battlefield) return
    // Refresh Chromium's hit-test layer after animated impacts on desktop.
    const previous = battlefield.style.transform
    battlefield.style.transform = 'translateZ(0)'
    let second = 0
    const first = window.requestAnimationFrame(() => {
      second = window.requestAnimationFrame(() => { battlefield.style.transform = previous })
    })
    return () => {
      window.cancelAnimationFrame(first)
      window.cancelAnimationFrame(second)
      battlefield.style.transform = previous
    }
  }, [combat])

  const resolveAction = useCallback((before: Match, action: Action) => {
    if (timers.current.length || currentMatch.current !== before) return
    const after = applyAction(before, action)
    if (after === before) return
    const beforeHandIds = currentHandIdentity.current.ids
    const nextHandIdentity = advanceHandIdentity(currentHandIdentity.current, before, after, action)
    const newCards = drawnCards(before, after, action)
    const playedHandCard = before.active === 'player' && 'hand' in action
    if (playedHandCard || newCards.some((card) => card.side === 'player')) {
      handPositions.current = Array.from(handRef.current?.querySelectorAll<HTMLElement>('.hand-card') ?? [])
        .flatMap((card) => card.dataset.handInstance === undefined ? [] : [{ instance: Number(card.dataset.handInstance), rect: card.getBoundingClientRect() }])
    }
    if (newCards.length) setDraw(newCards)
    const feedback = combatFeedback(before, after, action)
    const playedCard = 'hand' in action && (before.active === 'opponent' || (action.kind === 'cast' && action.target))
      ? before.sides[before.active].hand[action.hand] : undefined
    if (feedback || playedCard) {
      const rectFor = (target: Target) => document.querySelector(`[data-combat-anchor="${anchor(target)}"]`)?.getBoundingClientRect()
      const impacts = (feedback?.impacts ?? []).flatMap((impact) => {
        const rect = rectFor(impact.target)
        return rect ? [{ impact, rect }] : []
      })
      if (impacts.length || playedCard) {
        const reduced = isReducedMotion()
        const lead = !reduced && action.kind === 'cast' && action.target ? SPELL_REVEAL : 0
        const delay = reduced ? 0 : IMPACT_AT + lead
        const sourceCard = 'hand' in action && before.active === 'player'
          ? (document.querySelector('.card-preview, .hand-drag-ghost') ?? handRef.current?.children[action.hand])?.getBoundingClientRect()
          : null
        const spellOrigin = action.kind === 'cast' && action.target
          ? new DOMRect(9 + Math.min(window.innerWidth * .42, 165) * .78, window.innerHeight * .35 - 24, 0, 0)
          : null
        const source = spellOrigin ?? (feedback?.source ? rectFor(feedback.source) : sourceCard ?? rectFor({ side: before.active, slot: null }))
        const sourceUnit = feedback?.source?.slot != null ? before.sides[feedback.source.side].board[feedback.source.slot] : null
        const visual = { kind: feedback?.kind ?? action.kind, source: source ?? null, impacts, delay, lead,
          sourceArt: sourceUnit ? unitCard(sourceUnit).art : undefined, playedCard }
        const announcement = impacts.map(({ impact }) => {
          const unit = impact.target.slot === null ? null : before.sides[impact.target.side].board[impact.target.slot]
          const name = impact.target.slot === null ? `Núcleo ${impact.target.side === 'player' ? 'do jogador' : 'da IA'}` : unit ? getCard(unit.card).name : 'Unidade'
          if (impact.kind === 'deploy') return 'Unidade entrou em campo.'
          return `${name}: ${impact.amount} de ${impact.kind === 'heal' ? 'cura' : 'dano'}.${impact.defeated ? ' Destruído.' : ''}`
        }).join(' ')
        setCombat({ before, beforeHandIds, visual, landed: reduced, announcement: `${playedCard && before.active === 'opponent' ? `IA jogou ${getCard(playedCard).name}. ` : ''}${announcement}` })
        if (!reduced) timers.current.push(window.setTimeout(() => setCombat((effect) => effect && { ...effect, landed: true }), delay))
        timers.current.push(window.setTimeout(() => {
          stopCombat()
          setCombat(null)
        }, reduced ? REDUCED_DURATION : COMBAT_DURATION + lead))
      }
    }
    currentMatch.current = after
    currentHandIdentity.current = nextHandIdentity
    setHandIdentity(nextHandIdentity)
    setMatch(after)
  }, [stopCombat])

  useLayoutEffect(() => {
    if (match !== committedMatch || !handPositions.current) return
    const positions = handPositions.current
    handPositions.current = null
    if (isReducedMotion()) return
    const animations: Animation[] = []
    for (const { instance, rect } of positions) {
      const card = handRef.current?.querySelector<HTMLElement>(`[data-hand-instance="${instance}"]`)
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
      ], { duration: 480, easing: 'cubic-bezier(.22,.7,.22,1)' }))
    }
    return () => animations.forEach((animation) => animation.cancel())
  }, [match, committedMatch, handIdentity])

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
    try {
      localStorage.setItem(SAVE, JSON.stringify(committedMatch))
      localStorage.setItem(HAND_SAVE, JSON.stringify(handIdentity))
    } catch { /* A partida segue na memória. */ }
  }, [committedMatch, handIdentity])

  useEffect(() => {
    try {
      localStorage.setItem(PLAYTEST_SAVE, JSON.stringify(ledger))
      if (playtestLink) localStorage.setItem(PLAYTEST_LINK, playtestLink)
      else localStorage.removeItem(PLAYTEST_LINK)
    } catch { /* Os resultados continuam disponíveis nesta sessão. */ }
  }, [ledger, playtestLink])

  useEffect(() => {
    if (committedMatch?.winner && playtestLink) {
      setLedger((previous) => finishRun(previous, playtestLink, committedMatch, Date.now()))
    }
  }, [committedMatch, playtestLink])

  useEffect(() => {
    if (view !== 'game' || !committedMatch || committedMatch.active !== 'opponent' || committedMatch.winner || combat || draw || modal) return
    const action = chooseAction(committedMatch, matchConfig.difficulty)
    const timer = window.setTimeout(() => resolveAction(committedMatch, action), action.kind === 'end' ? 300 : 175)
    return () => window.clearTimeout(timer)
  }, [view, committedMatch, combat, draw, modal, resolveAction, matchConfig.difficulty])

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
  const spellTargets = chosen.flatMap((action) => action.kind === 'cast' && action.target
    ? [`[data-combat-anchor="${anchor(action.target)}"]`] : [])
  const status = match?.winner ? (match.winner === 'player' ? 'Vitória!' : 'Derrota') : match?.active === 'player' ? 'Seu turno' : 'Turno da IA'

  function start(playtest = false, difficulty: Difficulty = 'normal', deck: string[] = profile.deck) {
    stopCombat()
    handPositions.current = null
    setCombat(null)
    setModal(null)
    setSelection(null)
    setPreviewOpen(false)
    setPendingDifficulty(null)
    setView('game')
    const chosenDeck = playtest ? defaultPlayerDeck() : [...deck]
    setMatchConfig({ difficulty: playtest ? 'normal' : difficulty, deck: chosenDeck })
    let next: Match
    if (playtest) {
      const id = globalThis.crypto?.randomUUID?.() ?? `local-${Date.now()}-${Math.random().toString(36).slice(2)}`
      const started = beginRun(ledger, id, Date.now())
      setLedger(started.ledger)
      setPlaytestLink(id)
      next = createMatch(Math.random, { playerDeck: chosenDeck, first: started.run.first,
        ...(started.run.condition === 'second-card' ? { openingBonus: 'second-card' as const } : {}) })
    } else {
      setLedger((previous) => abandonRun(previous, Date.now()))
      setPlaytestLink(null)
      next = createMatch(Math.random, { playerDeck: chosenDeck })
    }
    const nextHandIdentity = createHandIdentity(next.sides.player.hand, currentHandIdentity.current.next)
    currentHandIdentity.current = nextHandIdentity
    setHandIdentity(nextHandIdentity)
    currentMatch.current = next
    setMatch(next)
    setDraw(openingDraws(next))
  }

  function openLobby() {
    stopCombat()
    setCombat(null)
    setDraw(null)
    setSelection(null)
    setPreviewOpen(false)
    setModal(null)
    setView('lobby')
  }

  function play(difficulty: Difficulty) {
    if (committedMatch && !committedMatch.winner) {
      setPendingDifficulty(difficulty)
      setModal('replace')
    } else start(false, difficulty)
  }

  function restart() {
    if (playtestLink) start(false, 'normal', defaultPlayerDeck())
    else start(false, matchConfig.difficulty, matchConfig.deck)
  }

  function perform(action: Action) {
    if (!match || !canPlay) return
    resolveAction(match, action)
    setSelection(null)
    setPreviewOpen(false)
  }

  function dropCard(hand: number, x: number, y: number): boolean {
    if (!canPlay) return false
    const contains = (element: Element | null) => {
      const rect = element?.getBoundingClientRect()
      return Boolean(rect && x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom)
    }
    const at = (target: Target) => contains(document.querySelector(`[data-combat-anchor="${anchor(target)}"]`))
    const action = actions.find((candidate) => {
      if (!('hand' in candidate) || candidate.hand !== hand) return false
      if (candidate.kind === 'deploy') return at({ side: 'player', slot: candidate.slot })
      if (candidate.kind === 'cast') return candidate.target ? at(candidate.target) : contains(document.querySelector('.battlefield'))
      return false
    })
    if (!action) return false
    perform(action)
    return true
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
            {view === 'game' && <button className="quiet" onClick={openLobby}>Lobby</button>}
            <button className="quiet" onClick={() => setModal('rules')}><span className="help-icon" aria-hidden="true">?</span> Regras</button>
            <button className="quiet" onClick={() => setModal('playtest')}>Testes</button>
            {view === 'game' && match && <button className="quiet" onClick={() => match.winner || !profile.settings.confirmRestart ? restart() : setModal('restart')}><span aria-hidden="true">↻</span> Reiniciar</button>}
          </nav>
        </div>
      </header>
      <main className={`layout${view === 'game' && match ? ' in-match' : ''}${view === 'lobby' ? ' lobby-layout' : ''}`}>
        {view === 'game' && match && <div className="page-title">
          <h1>Arena tática</h1>
          <span className="match-mode"><span /> Partida solo</span>
        </div>}
        {view === 'lobby' || !match ? <PlayerLobby deck={profile.deck} settings={profile.settings}
          onAethra={onAethra}
          onSaveDeck={(deck) => { if (!validateDeck(deck)) setProfile((previous) => ({ ...previous, deck: [...deck] })) }}
          onSettings={(settings) => setProfile((previous) => ({ ...previous, settings }))}
          onPlay={play} onResume={committedMatch && !committedMatch.winner ? () => setView('game') : undefined} /> : (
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
                {match.winner && <div className="match-result"><div className="match-result-content">
                  <h2 role="status" tabIndex={-1} ref={turnHeading}>{status}</h2>
                  {playtestLink && <button type="button" className="secondary" onClick={() => setModal('review')}>Avaliar partida</button>}
                </div></div>}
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
                    {match.winner ? <button type="button" className="primary" onClick={restart}>Jogar novamente <span aria-hidden="true">↻</span></button> :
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
                  return <HandCard key={displayedHandIds[hand]} card={card} offset={hand - (match.sides.player.hand.length - 1) / 2}
                    index={hand} instance={displayedHandIds[hand]!} canDrag={canPlay} drawing={Boolean(draw?.some((card) => card.side === 'player' && card.index === hand) && match === committedMatch)}
                    playable={playable} reason={blockedReason(card, playable)} previewOpen={previewOpen && selected}
                    selected={selected} onClick={() => tapHand(hand)} onDrop={(x, y) => dropCard(hand, x, y)} />
                })}
              </div>
            </section>

          </div>
        )}
        {draw && !combat && match && <DrawMotion cards={draw} hand={match.sides.player.hand} onComplete={finishDraw} />}
      </main>
      {combat && <CombatFx visual={combat.visual} landed={combat.landed} />}
      <span className="combat-announcement" role="status">{combat?.landed ? combat.announcement : ''}</span>
      {previewOpen && selectedCard && selection && 'hand' in selection && <CardPreview card={selectedCard} hand={selection.hand}
        reason={blockedReason(selectedCard, chosen.length > 0)} needsTarget={needsTarget} targetSelectors={spellTargets} onConfirm={confirmPreview}
        onClose={closePreview} onDrop={(x, y) => dropCard(selection.hand, x, y)} />}
      {!previewOpen && needsTarget && selection && 'hand' in selection && <TargetGuide
        sourceSelector={`[data-draw-hand="player-${selection.hand}"]`} targetSelectors={spellTargets} />}
      {(modal === 'playtest' || modal === 'review') && <PlaytestDialog ledger={ledger} reviewId={modal === 'review' ? playtestLink ?? undefined : undefined}
        hasUnfinishedMatch={Boolean(committedMatch && !committedMatch.winner)}
        onStart={() => start(true)} onClose={() => setModal(null)} onRate={(id, rating) => setLedger((previous) => rateRun(previous, id, rating))} />}
      {modal && modal !== 'playtest' && modal !== 'review' && <Dialog onClose={() => setModal(null)}>
        <div className="dialog-heading"><h2 id="dialog-title">{modal === 'rules' ? 'Como jogar' : modal === 'replace' ? 'Iniciar nova partida?' : 'Reiniciar a partida?'}</h2>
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
          <div className="dialog-actions"><button className="secondary" onClick={() => setModal(null)}>Cancelar</button>
            <button className="primary" onClick={() => modal === 'replace' ? start(false, pendingDifficulty ?? 'normal') : restart()}>
              {modal === 'replace' ? 'Iniciar nova partida' : 'Reiniciar'}</button></div>
        </>}
      </Dialog>}
    </>
  )
}
