import { useEffect, useId, useRef } from 'react'
import './aethra-result.css'

type Props = {
  winner: 'player' | 'opponent' | null
  onExit: () => void
  onInspect?: () => void
}

export default function AethraResult({ winner, onExit, onInspect }: Props) {
  const title = useRef<HTMLHeadingElement>(null)
  const descriptionId = useId()
  const outcome = winner === 'player' ? 'win' : winner === 'opponent' ? 'loss' : 'draw'
  const heading = winner === 'player' ? 'Vitória' : winner === 'opponent' ? 'Derrota' : 'Empate'
  const description = winner === 'player' ? 'Você venceu o duelo de Timbres.'
    : winner === 'opponent' ? 'A IA venceu o duelo de Timbres.' : 'O duelo terminou sem vencedor.'

  useEffect(() => { title.current?.focus({ preventScroll: true }) }, [])

  return <div className="ag-result-layer" data-outcome={outcome}>
    <section className="ag-result-panel" aria-label="Resultado da partida" aria-describedby={descriptionId}>
      <svg className="ag-result-emblem" viewBox="0 0 64 64" aria-hidden="true">
        <path d="M32 3 56 12v19c0 14-10 24-24 30C18 55 8 45 8 31V12z" />
        <path className="ag-result-emblem-inner" d="M32 9 50 16v15c0 11-7 19-18 25-11-6-18-14-18-25V16z" />
        {outcome === 'win' ? <path className="ag-result-emblem-mark" d="m32 17 4 10 11 1-8 7 3 11-10-6-10 6 3-11-8-7 11-1z" />
          : outcome === 'loss' ? <path className="ag-result-emblem-mark" d="m34 16-12 19h9l-3 13 15-22h-10z" />
            : <path className="ag-result-emblem-mark" d="m32 17 14 15-14 15-14-15zm0 8-7 7 7 7 7-7z" fillRule="evenodd" />}
      </svg>
      <h2 ref={title} tabIndex={-1} role="status">{heading}</h2>
      <p id={descriptionId}>{description}</p>
      <div className="ag-result-actions">
        {onInspect && <button type="button" className="ag-result-inspect" onClick={onInspect}>Ver mesa</button>}
        <button type="button" className="ag-result-exit" onClick={onExit}>Voltar ao lobby</button>
      </div>
    </section>
  </div>
}
