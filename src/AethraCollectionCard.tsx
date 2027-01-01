import type { CSSProperties } from 'react'
import { AethraCardArt } from './AethraCardArt.tsx'
import { cardFrameVisual } from './aethra-visuals.ts'
import type { Card } from './game/aethra/cards.ts'
import './aethra-collection-card.css'

type Props = {
  card: Card
  count?: number
  onClick: () => void
  disabled?: boolean
  compact?: boolean
  selected?: boolean
  unavailable?: boolean
  label?: string
}

const kinds: Record<Card['kind'], string> = {
  hero: 'Herói', unit: 'Lacaio', spell: 'Feitiço', weapon: 'Arma', scenario: 'Cenário',
}

export default function AethraCollectionCard({ card, count = 0, onClick, disabled = false, compact = false, selected, unavailable = false, label }: Props) {
  const visual = cardFrameVisual(card)
  const [x, y] = visual.costAnchor ?? [14, 12]
  const style = {
    '--collection-frame': visual.frame ? `url("${visual.frame.src}")` : 'none',
    '--collection-accent': visual.accent,
    '--collection-cost-x': `${x}%`,
    '--collection-cost-y': `${y}%`,
  } as CSSProperties
  const active = selected ?? count > 0
  const stats = card.attack !== undefined && card.health !== undefined
    ? `${card.attack} de ataque, ${card.health} de vida`
    : card.durability !== undefined ? `${card.durability} de durabilidade` : ''
  const accessible = label ?? [card.name, kinds[card.kind], card.timbre, `custo ${card.cost}`, stats,
    count ? `${count} no deck` : '', unavailable ? 'Timbre incompatível' : '', card.text, card.convergence].filter(Boolean).join(', ')

  return <button type="button" className={'ag-collection-card' + (compact ? ' compact' : '') + (active ? ' selected' : '') + (unavailable ? ' unavailable' : '')}
    data-card-id={card.id} data-has-frame={Boolean(visual.frame)} style={style} disabled={disabled} onClick={onClick}
    aria-label={accessible} aria-description={[`Custo ${card.cost}`, stats, `${count} no deck`, unavailable ? 'Indisponível para adicionar. Consulte os detalhes.' : ''].filter(Boolean).join('. ')}
    aria-pressed={selected} title={card.text}>
    <span className="ag-collection-art"><AethraCardArt card={card} loading="lazy" /></span>
    <span className="ag-collection-cost" aria-hidden="true">{card.cost}</span>
    {count > 0 && <span className="ag-collection-count" aria-hidden="true">×{count}</span>}
    {unavailable && <span className="ag-collection-unavailable" aria-hidden="true">⊘</span>}
    <span className="ag-collection-copy" aria-hidden="true">
      <span className="ag-collection-kind">{kinds[card.kind]}</span>
      <strong>{card.name}</strong>
      {card.attack !== undefined && card.health !== undefined && <span className="ag-collection-stats">
        <span title="Ataque">✦ {card.attack}</span><span title="Vida">♥ {card.health}</span>
      </span>}
      {card.durability !== undefined && <span className="ag-collection-stats"><span>◇ {card.durability}</span></span>}
      {!compact && <span className="ag-collection-text">{card.text}{card.convergence ? ` Convergência · ${card.convergence}` : ''}</span>}
    </span>
  </button>
}
