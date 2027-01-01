import { useState } from 'react'
import { getCard } from './game/aethra/engine.ts'
import type { OpponentEvent } from './aethra-opponent-feedback.ts'
import { AethraCardArt } from './AethraCardArt.tsx'
import './aethra-opponent-feed.css'

function EventText({ event }: { event: OpponentEvent }) {
  return <>
    <strong>{event.title}</strong>
    <span>{event.detail}</span>
    {event.effects.length > 0 && <span className="ag-opponent-effects">{event.effects.join(' · ')}</span>}
  </>
}

export default function OpponentFeed({ history, active, paused, onPause }: {
  history: OpponentEvent[]; active: boolean; paused: boolean; onPause: () => void
}) {
  const [expanded, setExpanded] = useState(false)
  const latest = history.at(-1)
  const current = [...history].reverse().find(event => event.kind !== 'turn') ?? latest
  const transition = latest?.kind === 'turn' && latest !== current ? latest : undefined
  const cardKind = current?.cardId ? getCard(current.cardId).kind : undefined
  const showRule = current?.kind === 'play' && (cardKind === 'weapon' || cardKind === 'scenario')
  if (!active && !latest) return null
  return <section className="ag-opponent-feed" aria-label="Ações da IA">
    <div className="ag-opponent-heading">
      <span>{active ? paused ? 'IA pausada' : 'Turno da IA' : 'Última ação da IA'}</span>
      {active && <button type="button" onClick={onPause}>{paused ? 'Retomar IA' : 'Pausar IA'}</button>}
    </div>
    <div className="ag-opponent-current" role="status" aria-live="polite" aria-atomic="true">
      {current ? <>
        {current.cardId && <span className="ag-opponent-art" aria-hidden="true"><AethraCardArt card={getCard(current.cardId)} /></span>}
        <div><EventText event={current} /></div>
      </> : <div><strong>A IA está preparando a jogada.</strong></div>}
    </div>
    {current?.rule && (showRule ? <div className="ag-opponent-rule-inline">Regra da carta · {current.rule}</div> :
      <details className="ag-opponent-rule"><summary>Efeito da carta</summary><p>{current.rule}</p></details>)}
    {transition && <div className="ag-opponent-transition"><strong>{transition.title}</strong> · {transition.detail}
      {transition.effects.length > 0 && <span> {transition.effects.join(' · ')}</span>}</div>}
    {history.length > 0 && <details className="ag-opponent-history" open={expanded} onToggle={event => setExpanded(event.currentTarget.open)}>
      <summary>Histórico da IA</summary>
      <ol>{[...history].reverse().map((event, index) => <li key={index + '-' + event.turn + '-' + event.title}>
        <small>Rodada {event.turn}</small><EventText event={event} />
      </li>)}</ol>
    </details>}
  </section>
}
