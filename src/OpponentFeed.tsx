import type { OpponentEvent } from './aethra-opponent-feedback.ts'
import { getCard } from './game/aethra/engine.ts'
import './aethra-opponent-feed.css'

function HistoryIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 12a9 9 0 1 0 2.6-6.4L3 8m0-5v5h5M12 7v5l3 2" />
  </svg>
}

function PauseIcon({ paused }: { paused: boolean }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
    {paused ? <path d="M8 5v14l11-7z" /> : <><path d="M7 5h4v14H7z" /><path d="M14 5h4v14h-4z" /></>}
  </svg>
}

function EventText({ event }: { event: OpponentEvent }) {
  return <>
    <strong>{event.title}</strong>
    <span>{event.detail}</span>
    {event.effects.length > 0 && <span className="ag-opponent-effects">{event.effects.join(' · ')}</span>}
  </>
}

export default function OpponentFeed({ history, active, paused, onPause, cueVisible }: {
  history: OpponentEvent[]; active: boolean; paused: boolean; onPause: () => void; cueVisible: boolean
}) {
  const latest = history.at(-1)
  if (!active && !latest) return null
  return <section className="ag-opponent-feed" aria-label="Ações da IA">
    <div className={'ag-opponent-current' + (cueVisible && latest?.kind === 'play' && latest.cardId ? ' is-visible' : '')}
      role="status" aria-live="polite" aria-atomic="true">
      {latest?.kind === 'play' && latest.cardId && cueVisible && <strong aria-hidden="true">{getCard(latest.cardId).name}</strong>}
      {latest && <span className="visually-hidden">{latest.title}. {latest.detail}. {latest.effects.join('. ')}</span>}
    </div>
    <div className="ag-opponent-tools">
      {active && <button type="button" className="ag-opponent-tool" onClick={onPause}
        aria-label={paused ? 'Retomar IA' : 'Pausar IA'} title={paused ? 'Retomar IA' : 'Pausar IA'}><PauseIcon paused={paused} /></button>}
      {history.length > 0 && <details className="ag-opponent-history">
        <summary className="ag-opponent-tool" aria-label="Histórico da IA" title="Histórico da IA"><HistoryIcon /><span className="visually-hidden">Histórico da IA</span></summary>
        <ol>{[...history].reverse().map((event, index) => <li key={index + '-' + event.turn + '-' + event.title}>
          <small>Rodada {event.turn}</small><EventText event={event} />
          {event.rule && <details><summary>Regra da carta</summary><p>{event.rule}</p></details>}
        </li>)}</ol>
      </details>}
    </div>
  </section>
}
