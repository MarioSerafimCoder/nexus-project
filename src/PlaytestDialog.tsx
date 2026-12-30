import { useEffect, useRef } from 'react'
import { playtestCsv } from './playtest.ts'
import type { Condition, Ledger, PlaytestRun } from './playtest.ts'
import type { Side } from './game/cards.ts'
import './playtest.css'

type Props = {
  ledger: Ledger
  hasUnfinishedMatch: boolean
  reviewId?: string
  onStart: () => void
  onClose: () => void
  onRate: (id: string, rating: number) => void
}

const conditionNames: Record<Condition, string> = {
  current: 'Regras atuais',
  'second-card': 'Carta extra para o segundo',
}

function firstName(side: Side) {
  return side === 'player' ? 'Você começa' : 'IA começa'
}

function downloadCsv(ledger: Ledger) {
  const blob = new Blob(['\uFEFF', playtestCsv(ledger)], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'nexus-playtest.csv'
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function Rating({ run, number, onRate }: { run: PlaytestRun; number: number; onRate: Props['onRate'] }) {
  return <div className="playtest-rating">
    <p>Partida {number} · {conditionNames[run.condition]} · {firstName(run.first)}</p>
    <div className="playtest-rating-buttons" role="group" aria-label="Quão justa pareceu esta partida?">
      {[1, 2, 3, 4, 5].map((rating) => <button key={rating} type="button" aria-pressed={run.rating === rating}
        aria-label={`Justiça ${rating} de 5`} onClick={() => onRate(run.id, rating)}>{rating}</button>)}
    </div>
  </div>
}

export function PlaytestDialog({ ledger, hasUnfinishedMatch, reviewId, onStart, onClose, onRate }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
    return () => { if (dialog?.open) dialog.close() }
  }, [])

  const completed = ledger.runs.filter((run) => run.status === 'completed')
  const review = completed.find((run) => run.id === reviewId)
  const number = (id: string) => ledger.runs.findIndex((run) => run.id === id) + 1
  const abandoned = ledger.runs.filter((run) => run.status === 'abandoned').length

  return <dialog ref={ref} className="playtest-dialog" aria-labelledby="playtest-title"
    onCancel={(event) => { event.preventDefault(); onClose() }}>
    <div className="playtest-header">
      <h2 id="playtest-title">Teste de equilíbrio</h2>
      <button type="button" className="playtest-close" aria-label="Fechar teste de equilíbrio" onClick={onClose}>×</button>
    </div>
    {review && <section className="playtest-review">
      <h3>Quão justa pareceu esta partida?</h3>
      <p>Opcional. De 1 (injusta) a 5 (justa).</p>
      <Rating run={review} number={number(review.id)} onRate={onRate} />
    </section>}
    <p>Compare as regras atuais com uma carta extra para quem joga em segundo. A ordem alterna em ciclos de quatro partidas.</p>
    {hasUnfinishedMatch && <p className="playtest-warning">Iniciar o teste substituirá a partida em andamento.</p>}
    <button type="button" className="primary playtest-start" onClick={onStart}>
      {hasUnfinishedMatch ? 'Substituir partida e iniciar teste' : 'Iniciar partida de teste'} <span aria-hidden="true">→</span>
    </button>
    <section aria-labelledby="playtest-results">
      <h3 id="playtest-results">Resultados neste dispositivo</h3>
      <p>{completed.length} concluídas · {abandoned} abandonadas</p>
      <div className="playtest-breakdown">
        {(['current', 'second-card'] as const).flatMap((condition) => (['player', 'opponent'] as const).map((first) => {
          const games = completed.filter((run) => run.condition === condition && run.first === first)
          const wins = games.filter((run) => run.winner === 'player').length
          return <div key={`${condition}-${first}`}>
            <span>{conditionNames[condition]} · {firstName(first)}</span>
            <strong>{wins}/{games.length} vitórias suas</strong>
          </div>
        }))}
      </div>
      {completed.length > 0 && <>
        <h3>Justiça percebida</h3>
        <p>Opcional. Avalie cada partida de 1 (injusta) a 5 (justa).</p>
        <div className="playtest-ratings">
          {[...completed].reverse().filter((run) => run.id !== reviewId).map((run) => <Rating key={run.id} run={run} number={number(run.id)} onRate={onRate} />)}
        </div>
      </>}
      <button type="button" className="secondary playtest-export" disabled={!ledger.runs.length}
        onClick={() => downloadCsv(ledger)}>Exportar CSV</button>
      <p className="playtest-privacy">Os resultados ficam neste navegador. O arquivo só é compartilhado se você decidir enviá-lo.</p>
    </section>
  </dialog>
}
