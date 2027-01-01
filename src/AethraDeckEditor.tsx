import { useEffect, useRef, useState } from 'react'
import { AethraCardArt } from './AethraCardArt.tsx'
import AethraCollectionCard from './AethraCollectionCard.tsx'
import { CARDS, HEROES, getCard, type Card, type Timbre } from './game/aethra/cards.ts'
import { defaultDeck, DECK_SIZE, MAX_COPIES, monoDeck } from './game/aethra/decks.ts'
import './aethra-deck-editor.css'

export type Profile = { hero: string; secondary: Timbre | null; deck: string[]; reducedMotion: boolean; speed: 'normal' | 'fast'; autoEnd: boolean }
const TIMBRES: Timbre[] = ['Térmico', 'Cinético', 'Elétrico', 'Vibracional', 'Luminoso']
const KIND_NAMES = { unit: 'Lacaio', spell: 'Feitiço', weapon: 'Arma', scenario: 'Cenário', hero: 'Herói' }
type KindFilter = 'all' | 'unit' | 'spell' | 'weapon' | 'scenario'
type Sort = 'cost-asc' | 'cost-desc' | 'name'
const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').trim()
const count = (deck: string[], id: string) => deck.filter(c => c === id).length
const listFor = (hero: string, secondary: Timbre | null) => secondary ? defaultDeck(hero, secondary) : monoDeck(hero)

function CardDetails({ card, onClose, onAdd, onRemove, count: copies, reason, returnFocusTo }: {
  card: Card; onClose: () => void; onAdd: () => void; onRemove: () => void; count: number; reason: string | null; returnFocusTo: HTMLElement | null
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current
    const previous = returnFocusTo
    el?.showModal()
    return () => {
      if (el?.open) el.close()
      queueMicrotask(() => { if (!el?.open && previous?.isConnected) previous.focus() })
    }
  }, [returnFocusTo])
  return <dialog ref={dialog} className="ad-details" onCancel={e => { e.preventDefault(); onClose() }} onClick={e => { if (e.target === e.currentTarget) onClose() }}
    aria-labelledby="ad-detail-title">
    <div className="ad-detail-content">
      <div className="ad-detail-art"><AethraCardArt card={card} /></div>
      <div className="ad-detail-copy"><span>{KIND_NAMES[card.kind]} · {card.timbre} · Custo {card.cost}</span>
        <h3 id="ad-detail-title">{card.name}</h3><p>{card.text}</p>
        {card.convergence && <p>Convergência · {card.convergence}</p>}
        {card.attack !== undefined && card.health !== undefined && <p>{card.attack} de ataque · {card.health} de vida</p>}
        {card.durability !== undefined && <p>{card.durability} de durabilidade</p>}
        <p>{copies} no deck</p>{reason && <p className="ad-reason">{reason}</p>}
        <div className="ad-detail-actions"><button className="as-primary" disabled={Boolean(reason)} onClick={onAdd}>Adicionar</button>
          <button className="as-quiet" disabled={!copies} onClick={onRemove}>Remover</button>
          <button className="as-quiet" onClick={onClose}>Fechar detalhes</button></div>
      </div>
    </div>
  </dialog>
}

function DiscardDialog({ onCancel, onDiscard, returnFocusTo }: { onCancel: () => void; onDiscard: () => void; returnFocusTo: HTMLElement | null }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current
    const previous = returnFocusTo
    el?.showModal()
    return () => {
      if (el?.open) el.close()
      queueMicrotask(() => { if (!el?.open && previous?.isConnected) previous.focus() })
    }
  }, [returnFocusTo])
  return <dialog ref={dialog} className="ad-details ad-discard" aria-labelledby="ad-discard-title"
    onCancel={e => { e.preventDefault(); onCancel() }}>
    <h3 id="ad-discard-title">Descartar alterações?</h3>
    <p>As alterações deste deck ainda não foram salvas.</p>
    <div className="ad-detail-actions"><button className="as-quiet" autoFocus onClick={onCancel}>Continuar editando</button>
      <button className="as-primary" onClick={onDiscard}>Descartar e voltar</button></div>
  </dialog>
}

export function DeckEditor({ profile, onSave, onBack, validate }: {
  profile: Profile; onSave: (p: Profile) => void; onBack: () => void; validate: (p: Profile) => string | null
}) {
  const [draft, setDraft] = useState<Profile>(() => ({ ...profile, deck: [...profile.deck] }))
  const [tab, setTab] = useState<'collection' | 'deck'>('collection')
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState<KindFilter>('all')
  const [timbre, setTimbre] = useState<Timbre | 'all'>('all')
  const [sort, setSort] = useState<Sort>('cost-asc')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [discardOpen, setDiscardOpen] = useState(false)
  const [detail, setDetail] = useState<string | null>(null)
  const detailTrigger = useRef<HTMLButtonElement>(null)
  const backButton = useRef<HTMLButtonElement>(null)
  const [notice, setNotice] = useState('')
  const [undo, setUndo] = useState<Profile | null>(null)
  const primary = getCard(draft.hero).timbre
  const error = validate(draft)
  const dirty = draft.hero !== profile.hero || draft.secondary !== profile.secondary ||
    [...draft.deck].sort().join(',') !== [...profile.deck].sort().join(',')
  const catalog = Object.values(CARDS).filter(c => c.kind !== 'hero' &&
    (kind === 'all' || c.kind === kind) && (timbre === 'all' || c.timbre === timbre) &&
    normalize(c.name).includes(normalize(query)))
    .sort((a, b) => (sort === 'cost-asc' ? a.cost - b.cost : sort === 'cost-desc' ? b.cost - a.cost : 0) || a.name.localeCompare(b.name, 'pt-BR'))

  function replaceDeck(deck: string[], message: string) {
    setUndo({ ...draft, deck: [...draft.deck] }); setDraft(p => ({ ...p, deck })); setNotice(message)
  }
  function changeHero(hero: string) {
    if (hero === draft.hero) return
    const secondary = TIMBRES.find(t => t !== getCard(hero).timbre) ?? null
    setDraft(p => ({ ...p, hero, secondary, deck: listFor(hero, secondary) }))
    setUndo({ ...draft, deck: [...draft.deck] }); setNotice('Herói alterado. O deck inicial foi aplicado.')
  }
  function changeSecondary(secondary: Timbre | null) {
    if (secondary === draft.secondary) return
    setDraft(p => ({ ...p, secondary, deck: listFor(p.hero, secondary) }))
    setUndo({ ...draft, deck: [...draft.deck] }); setNotice('Timbre alterado. O deck inicial foi aplicado.')
  }
  function addReason(card: Card): string | null {
    if (card.timbre !== 'Neutro' && card.timbre !== primary && card.timbre !== draft.secondary) return 'Carta incompatível com os Timbres escolhidos.'
    if (count(draft.deck, card.id) >= MAX_COPIES) return `Limite de ${MAX_COPIES} cópias atingido.`
    if (draft.deck.length >= DECK_SIZE) return 'Deck cheio. Remova uma carta antes de adicionar.'
    return null
  }
  function add(card: Card) {
    const reason = addReason(card)
    if (reason) { setNotice(reason); return }
    replaceDeck([...draft.deck, card.id], `${card.name} adicionada ao deck.`)
  }
  function remove(card: Card) {
    const deck = [...draft.deck]; const index = deck.indexOf(card.id)
    if (index < 0) return
    deck.splice(index, 1); replaceDeck(deck, `${card.name} removida do deck.`)
  }
  function deckStrip() {
    return <section className="ad-strip" aria-label="Cartas do deck atual">
      <div className="ad-strip-head"><h3>Deck atual</h3><strong>{draft.deck.length}/{DECK_SIZE}</strong></div>
      <p>Toque para remover<span className="ad-scroll-hint"> · deslize para ver</span>.</p>
      <div className="ad-mini-grid" data-testid="current-deck-grid">
        {draft.deck.map((id, i) => <AethraCollectionCard key={`${id}-${i}`} card={getCard(id)} compact selected={false}
          label={`Remover ${getCard(id).name}`} onClick={() => remove(getCard(id))} />)}
        {Array.from({ length: DECK_SIZE - draft.deck.length }, (_, i) => <span className="ad-empty-slot" aria-hidden="true" key={`empty-${i}`}>+</span>)}
      </div>
    </section>
  }
  return <section className="as-editor ad-editor">
    <div className="as-section-head"><button ref={backButton} className="as-quiet" onClick={() => dirty ? setDiscardOpen(true) : onBack()}>← Voltar</button><h2>Acervo e deck</h2></div>
    <details className="ad-hero-settings">
      <summary>Herói e Timbres · <strong>{getCard(draft.hero).name}</strong></summary>
      <div className="ad-hero-settings-body"><div><h3>Herói</h3><div className="as-heroes">
        {HEROES.map(h => <button key={h.id} className={draft.hero === h.id ? 'selected' : ''} title={h.name} aria-pressed={draft.hero === h.id}
          onClick={() => changeHero(h.id)}><span className="as-hero-portrait"><AethraCardArt card={h} /></span><span>{h.timbre}</span></button>)}
      </div></div><label className="as-select">Timbre secundário
        <select value={draft.secondary ?? ''} onChange={e => changeSecondary((e.target.value || null) as Timbre | null)}>
          <option value="">Nenhum</option>{TIMBRES.filter(t => t !== primary).map(t => <option key={t}>{t}</option>)}
        </select></label></div>
      <p className="as-hint">Alterar o Herói ou Timbre restaura o deck inicial. Um deck de um só Timbre pode ativar Ressonância.</p>
    </details>
    <div className="ad-tabs" role="tablist" aria-label="Visão do editor" onKeyDown={e => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return
      e.preventDefault()
      const next = e.key === 'Home' ? 'collection' : e.key === 'End' ? 'deck' : tab === 'collection' ? 'deck' : 'collection'
      setTab(next); e.currentTarget.querySelector<HTMLButtonElement>(`[data-tab="${next}"]`)?.focus()
    }}>
      {(['collection', 'deck'] as const).map(id => <button key={id} type="button" role="tab" data-tab={id} id={`ad-tab-${id}`}
        aria-controls="ad-panel" aria-selected={tab === id} tabIndex={tab === id ? 0 : -1} onClick={() => setTab(id)}>
        {id === 'collection' ? 'Coleção' : `Deck atual (${draft.deck.length}/${DECK_SIZE})`}</button>)}
    </div>
    <div id="ad-panel" role="tabpanel" aria-labelledby={`ad-tab-${tab}`}>
      {tab === 'collection' ? <>{deckStrip()}
        <div className="ad-filters"><label className="ad-search"><span>Buscar</span><input type="search" placeholder="Buscar carta" aria-label="Buscar carta" value={query} onChange={e => setQuery(e.target.value)} /></label>
          <button type="button" className="ad-filter-toggle" aria-label="Filtros" aria-expanded={filtersOpen} aria-controls="ad-filter-fields" onClick={() => setFiltersOpen(v => !v)}>Filtros{(kind !== 'all' || timbre !== 'all' || sort !== 'cost-asc') && <span aria-hidden="true"> •</span>}</button>
          <div id="ad-filter-fields" className={'ad-filter-fields' + (filtersOpen ? ' is-open' : '')}>
          <label>Tipo<select aria-label="Filtrar por tipo" value={kind} onChange={e => setKind(e.target.value as KindFilter)}>
            <option value="all">Todos</option><option value="unit">Lacaio</option><option value="spell">Feitiço</option><option value="weapon">Arma</option><option value="scenario">Cenário</option>
          </select></label>
          <label>Timbre<select aria-label="Filtrar por timbre" value={timbre} onChange={e => setTimbre(e.target.value as Timbre | 'all')}>
            <option value="all">Todos</option>{[...TIMBRES, 'Neutro' as Timbre].map(t => <option key={t}>{t}</option>)}
          </select></label>
          <label>Ordenar<select aria-label="Ordenar por" value={sort} onChange={e => setSort(e.target.value as Sort)}>
            <option value="cost-asc">Menor custo</option><option value="cost-desc">Maior custo</option><option value="name">Nome</option>
          </select></label>
          </div>
        </div>
        <p className="ad-grid-hint">Toque para adicionar.</p>
        <div className="ad-card-grid" data-testid="deck-card-grid">
          {catalog.map(card => <div className="ad-card-item" key={card.id}>
            <AethraCollectionCard card={card} count={count(draft.deck, card.id)}
              unavailable={card.timbre !== 'Neutro' && card.timbre !== primary && card.timbre !== draft.secondary}
              label={`Adicionar ${card.name}`} onClick={() => add(card)} />
            <button className="ad-info" aria-label={`Detalhes de ${card.name}`} onClick={event => { detailTrigger.current = event.currentTarget; setDetail(card.id) }}>Detalhes</button>
          </div>)}
        </div>{!catalog.length && <p>Nenhuma carta encontrada.</p>}
      </> : <section className="ad-expanded"><h3>Cartas do deck</h3><p>Toque em uma carta para removê-la.</p>
        <div className="ad-card-grid" data-testid="current-deck-grid">{draft.deck.map((id, i) => <div className="ad-card-item" key={`${id}-${i}`}>
          <AethraCollectionCard card={getCard(id)} selected={false} label={`Remover ${getCard(id).name}`} onClick={() => remove(getCard(id))} />
          <button className="ad-info" aria-label={`Detalhes de ${getCard(id).name}`} onClick={event => { detailTrigger.current = event.currentTarget; setDetail(id) }}>Detalhes</button>
        </div>)}</div>{!draft.deck.length && <p>Deck vazio. Adicione cartas pela Coleção.</p>}
      </section>}
    </div>
    <div className="as-editor-actions ad-actions">
      <div className="ad-feedback"><span role="status" aria-live="polite">{notice}</span>
        {undo && <button className="as-quiet" onClick={() => { setDraft(undo); setUndo(null); setNotice('Alteração desfeita.') }}>Desfazer</button>}
      </div>
      <strong>{draft.deck.length}/{DECK_SIZE} cartas</strong>
      {error && <span role="status">{error}</span>}
      <button className="as-quiet" onClick={() => replaceDeck([], 'Deck limpo.')}>Limpar</button>
      <button className="as-quiet" onClick={() => replaceDeck(listFor(draft.hero, draft.secondary), 'Deck padrão restaurado.')}>Padrão</button>
      <button className="as-primary" disabled={Boolean(error)} onClick={() => onSave(draft)}>Salvar deck</button>
    </div>
    {detail && <CardDetails returnFocusTo={detailTrigger.current} card={getCard(detail)} count={count(draft.deck, detail)} reason={addReason(getCard(detail))}
      onClose={() => setDetail(null)} onAdd={() => add(getCard(detail))} onRemove={() => remove(getCard(detail))} />}
    {discardOpen && <DiscardDialog returnFocusTo={backButton.current} onCancel={() => setDiscardOpen(false)} onDiscard={onBack} />}
  </section>
}
