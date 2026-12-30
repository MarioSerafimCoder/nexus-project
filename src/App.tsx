import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { chooseAction } from './game/ai.ts'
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

function Core({ side, match, target, onClick }: {
  side: Side; match: Match; target: boolean; onClick: () => void
}) {
  const pilot = match.sides[side]
  return (
    <button type="button" className={`core ${side}${target ? ' target' : ''}`} onClick={onClick}
      aria-disabled={!target} aria-label={`${side === 'player' ? 'Seu núcleo' : 'Núcleo da IA'}, ${pilot.health} de vida`}>
      <Art index={pilots[side].art} className="core-art" />
      <span className="core-info">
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

function FieldSlot({ unit, side, slot, selected, available, onClick }: {
  unit: Unit | null; side: Side; slot: number; selected: boolean; available: boolean; onClick: () => void
}) {
  const card = unit ? unitCard(unit) : null
  const ready = side === 'player' && unit?.ready
  const name = card && unit
    ? `${card.name}, ${card.attack} de ataque, ${unit.health} de vida${card.guard ? ', guarda' : ''}${ready ? ', pronto para atacar' : ''}`
    : `Posição ${slot + 1} vazia ${side === 'player' ? 'no seu campo' : 'no campo da IA'}`
  return (
    <button type="button" className={`slot ${side}${card ? ' occupied' : ''}${selected ? ' selected' : ''}${available ? ' target' : ''}`}
      aria-label={name} aria-disabled={!available && !selected} onClick={onClick}>
      {card && unit ? <>
        <Art index={card.art} className="unit-art" />
        {card.guard && <span title="Guarda" className="guard-mark" aria-hidden="true">⬟</span>}
        {ready && available && <span title="Pronta para atacar" className="ready-mark" aria-hidden="true" />}
        <span className="unit-caption"><strong>{card.name}</strong><Stats attack={card.attack} health={unit.health} /></span>
      </> : <span aria-hidden="true" className="slot-cross">+</span>}
    </button>
  )
}

function HandCard({ card, playable, selected, onClick }: {
  card: Card; playable: boolean; selected: boolean; onClick: () => void
}) {
  return (
    <button type="button" className={`hand-card${playable ? ' playable' : ''}${selected ? ' selected' : ''}`}
      aria-pressed={selected} onClick={onClick}
      aria-label={`${card.name}, custo ${card.cost}. ${cardText(card)}`}>
      <span className="cost" title="Custo de energia">{card.cost}</span>
      <Art index={card.art} className="hand-art" />
      <span className="hand-copy">
        <span className="card-type">{card.kind === 'unit' ? 'Unidade' : 'Tática'}</span>
        <strong>{card.name}</strong>
        <span className="card-desc">{card.kind === 'unit' && !card.guard ? 'Ataca no próximo turno.' : cardText(card)}</span>
        {card.kind === 'unit' && <Stats attack={card.attack} health={card.health} />}
      </span>
    </button>
  )
}

function Energy({ energy, capacity }: { energy: number; capacity: number }) {
  return <div className="energy" aria-label={`Energia ${energy} de ${capacity}`}>
    <span className="energy-label">Energia <strong>{energy}<small>/{capacity}</small></strong></span>
    <span className="pips" aria-hidden="true">{Array.from({ length: 7 }, (_, index) => (
      <span key={index} className={index < energy ? 'charged' : index < capacity ? 'spent' : ''} />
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
  const [match, setMatch] = useState(loadMatch)
  const [selection, setSelection] = useState<Selection | null>(null)
  const [modal, setModal] = useState<Modal>(null)
  const turnHeading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (!match) return
    try { localStorage.setItem(SAVE, JSON.stringify(match)) } catch { /* A partida segue na memória. */ }
  }, [match])

  useEffect(() => {
    if (!match || match.active !== 'opponent' || match.winner) return
    const action = chooseAction(match)
    const timer = window.setTimeout(() => {
      setMatch((current) => current === match ? applyAction(match, action) : current)
    }, action.kind === 'end' ? 520 : 330)
    return () => window.clearTimeout(timer)
  }, [match])

  useEffect(() => {
    if (match?.winner) turnHeading.current?.focus()
  }, [match?.winner])

  const canPlay = Boolean(match && !match.winner && match.active === 'player')
  const actions = match && canPlay ? legalActions(match) : []
  const chosen = actions.filter((action) => {
    if (!selection) return false
    return 'hand' in selection
      ? 'hand' in action && action.hand === selection.hand
      : action.kind === 'attack' && action.slot === selection.slot
  })
  const selectedId = selection && 'hand' in selection ? match?.sides.player.hand[selection.hand] : undefined
  const selectedCard = selectedId ? getCard(selectedId) : null
  const immediate = chosen.find((action) => action.kind === 'cast' && action.target === null)
  const status = match?.winner ? (match.winner === 'player' ? 'Vitória!' : 'Derrota') : canPlay ? 'Seu turno' : 'Turno da IA'

  function start() {
    setModal(null)
    setSelection(null)
    setMatch(createMatch())
  }

  function perform(action: Action) {
    setMatch((current) => current?.active === 'player' ? applyAction(current, action) : current)
    setSelection(null)
  }

  function targetAction(target: Target) {
    return chosen.find((action) =>
      (action.kind === 'attack' || action.kind === 'cast') && sameTarget(action.target, target),
    )
  }

  function tapTarget(target: Target) {
    const action = targetAction(target)
    if (action) perform(action)
  }

  function hint() {
    if (match?.winner || !canPlay) return null
    if (immediate) return 'Confirme para comprar cartas.'
    if (selectedCard && !chosen.length) {
      if (selectedCard.cost > (match?.sides.player.energy ?? 0)) return 'Energia insuficiente para esta carta.'
      return selectedCard.kind === 'unit' ? 'Todas as suas posições estão ocupadas.' : 'Sem alvos válidos para esta tática.'
    }
    if (selectedCard?.kind === 'unit') return 'Escolha uma posição livre no seu campo.'
    if (selectedCard || selection) return 'Escolha um dos alvos destacados.'
    return 'Selecione uma carta ou uma unidade pronta para atacar.'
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
      <main className="layout">
        <div className="page-title">
          <h1>Arena tática</h1>
          <span className="match-mode"><span /> Partida solo</span>
        </div>
        {!match ? <Lobby onStart={start} /> : (
          <div className="game-layout">
            <section className="arena-panel" aria-label="Campo de batalha">
              <div className="arena-top">
                <Core side="opponent" match={match} target={Boolean(targetAction({ side: 'opponent', slot: null }))} onClick={() => tapTarget({ side: 'opponent', slot: null })} />
                <div className="opponent-cards">
                  <span title="Cartas na mão da IA">▤ {match.sides.opponent.hand.length} na mão</span>
                  <span title="Cartas no baralho da IA">▥ {match.sides.opponent.deck.length} no baralho</span>
                </div>
              </div>
              <div className="battlefield">
                {(['opponent', 'player'] as const).map((side) => (
                  <div key={side} className={`field-row ${side}`}>
                    {side === 'player' && <div className="midline"><Mark /></div>}
                    <div className="slots">
                      {match.sides[side].board.map((unit, slot) => {
                        const target = { side, slot }
                        const legalTarget = targetAction(target)
                        const deploy = side === 'player' ? chosen.find((action) => action.kind === 'deploy' && action.slot === slot) : undefined
                        const current = side === 'player' && selection !== null && 'slot' in selection && selection.slot === slot
                        const attacker = side === 'player' && canPlay && unit?.ready
                        return <FieldSlot key={slot} unit={unit} side={side} slot={slot} selected={current}
                          available={Boolean(legalTarget || deploy || attacker)}
                          onClick={() => {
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
                <Core side="player" match={match} target={Boolean(targetAction({ side: 'player', slot: null }))} onClick={() => tapTarget({ side: 'player', slot: null })} />
                <Energy energy={match.sides.player.energy} capacity={match.sides.player.capacity} />
              </div>
            </section>

            <section className="turn-panel" aria-label="Controles do turno">
              <div className="turn-heading">
                <div>
                  <span className="eyebrow">Turno {String(match.turn).padStart(2, '0')}</span>
                  <h2 tabIndex={-1} ref={turnHeading} aria-live="polite">{status}</h2>
                </div>
                <span className={`turn-dot${canPlay ? ' active' : ''}`} aria-hidden="true" />
              </div>
              <p className="turn-hint" aria-live="polite">{hint() ?? (match.winner
                ? (match.winner === 'player' ? 'O núcleo da Forja Rubra foi destruído.' : 'Seu núcleo foi destruído.')
                : 'A Forja Rubra está jogando.')}</p>
              {selectedCard && <p className="selected-info"><strong>{selectedCard.name}</strong> · {cardText(selectedCard)}</p>}
              <div className="turn-buttons">
                {match.winner ? <button type="button" className="primary" onClick={start}>Jogar novamente <span aria-hidden="true">↻</span></button> :
                  <>
                    {immediate && <button type="button" className="primary" onClick={() => perform(immediate)}>Jogar tática <span aria-hidden="true">→</span></button>}
                    <button type="button" className={immediate ? 'secondary' : 'primary'} disabled={!canPlay} onClick={() => perform({ kind: 'end' })}>Encerrar turno <span aria-hidden="true">→</span></button>
                  </>}
              </div>
            </section>

            <section className="hand-panel" aria-label="Sua mão">
              <div className="section-heading"><h2>Sua mão <span>{match.sides.player.hand.length}</span></h2>
                <span>▥ {match.sides.player.deck.length} no baralho</span></div>
              <div className="hand-cards">
                {match.sides.player.hand.length === 0 && <p className="empty-hand">Você está sem cartas na mão.</p>}
                {match.sides.player.hand.map((id, hand) => {
                  const selected = Boolean(selection && 'hand' in selection && selection.hand === hand)
                  return <HandCard key={`${hand}-${id}`} card={getCard(id)}
                    playable={actions.some((action) => 'hand' in action && action.hand === hand)}
                    selected={selected} onClick={() => setSelection(selected ? null : { hand })} />
                })}
              </div>
            </section>

            <section className="history-panel" aria-label="Registro da partida">
              <div className="section-heading"><h2>Registro da partida</h2></div>
              <ol>{match.log.map((message, index) => <li key={`${index}-${message}`}>{message}</li>)}</ol>
            </section>
          </div>
        )}
      </main>
      {modal && <Dialog onClose={() => setModal(null)}>
        <div className="dialog-heading"><h2 id="dialog-title">{modal === 'rules' ? 'Como jogar' : 'Reiniciar a partida?'}</h2>
          <button className="quiet" aria-label="Fechar" onClick={() => setModal(null)}>×</button></div>
        {modal === 'rules' ? <>
          <ol className="rules-list">
            <li>Reduza o núcleo adversário de {CORE_HEALTH} a zero para vencer.</li>
            <li>A cada novo turno, compre uma carta e reponha a energia. Sua capacidade sobe em 1, até 7.</li>
            <li>Selecione uma unidade na mão e toque numa posição livre. Para jogar uma tática, escolha o alvo ou confirme a ação.</li>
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
