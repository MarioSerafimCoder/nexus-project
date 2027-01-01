import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent, ReactNode } from 'react'
import { CARDS, cardText, DECKS } from './game/cards.ts'
import { DECK_SIZE, MAX_COPIES, validateDeck } from './game/decks.ts'
import { DEFAULT_LOBBY_SETTINGS } from './lobby-types.ts'
import InstallAppOption from './InstallAppOption.tsx'
import type { Difficulty, LobbySettings } from './lobby-types.ts'
import './lobby.css'

type Props = {
  onAethra?: () => void
  deck: string[]
  settings: LobbySettings
  onSaveDeck: (deck: string[]) => void
  onSettings: (settings: LobbySettings) => void
  onPlay: (difficulty: Difficulty) => void
  onResume?: () => void
}

type Screen = 'home' | 'difficulty' | 'deck' | 'options'
type IconName = 'play' | 'deck' | 'options' | 'back' | 'resume' | 'search' | 'check'
const DRAFT_SAVE = 'nexus-deck-draft-v1'

const icons: Record<IconName, ReactNode> = {
  play: <><path d="m8 5 12 7-12 7z" /><path d="M4 5v14" /></>,
  deck: <><rect x="8" y="5" width="12" height="16" rx="2" /><path d="M5 17 3 7a2 2 0 0 1 2-2l9-2M14 9l3 4-3 4-3-4z" /></>,
  options: <><path d="M4 7h16M4 17h16" /><circle cx="9" cy="7" r="2.5" /><circle cx="15" cy="17" r="2.5" /></>,
  back: <><path d="m14 5-7 7 7 7M7 12h13" /></>,
  resume: <><path d="M4 12a8 8 0 1 1 2 5M4 6v6h6" /><path d="m11 8 5 4-5 4z" /></>,
  search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15 15 5 5" /></>,
  check: <path d="m4 12 5 5L20 6" />,
}

function Icon({ name }: { name: IconName }) {
  return <svg className="pl-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icons[name]}</svg>
}

function Art({ index, className = '' }: { index: number; className?: string }) {
  const position = { '--pl-art-x': (index % 3) * 50 + '%', '--pl-art-y': Math.floor(index / 3) * 100 + '%' } as CSSProperties
  return <span className={'pl-art ' + className} style={position} aria-hidden="true" />
}

const levels: { id: Difficulty; name: string; description: string; signal: number }[] = [
  { id: 'easy', name: 'Fácil', description: 'Para conhecer as cartas e praticar as jogadas.', signal: 1 },
  { id: 'normal', name: 'Normal', description: 'Um duelo com decisões e trocas equilibradas.', signal: 2 },
  { id: 'hard', name: 'Difícil', description: 'Um adversário que procura jogadas mais eficientes.', signal: 3 },
]

function normalize(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

function countCards(deck: string[]) {
  const counts: Record<string, number> = {}
  for (const id of deck) counts[id] = (counts[id] ?? 0) + 1
  return counts
}

function readDraft(deck: string[]): string[] | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(DRAFT_SAVE) ?? 'null') as { base?: string[]; draft?: string[] } | null
    if (!saved || !Array.isArray(saved.base) || !Array.isArray(saved.draft)) return null
    if ([...saved.base].sort().join('|') !== [...deck].sort().join('|')) return null
    if (saved.draft.length > DECK_SIZE || saved.draft.some((id) => !Object.hasOwn(CARDS, id))) return null
    if (Object.values(countCards(saved.draft)).some((count) => count > MAX_COPIES)) return null
    return [...saved.draft]
  } catch { return null }
}

function clearDraft() {
  try { sessionStorage.removeItem(DRAFT_SAVE) } catch { /* O editor continua disponível nesta tela. */ }
}

export function PlayerLobby({ deck, settings, onSaveDeck, onSettings, onPlay, onResume, onAethra }: Props) {
  const [screen, setScreen] = useState<Screen>('home')
  const [level, setLevel] = useState<Difficulty>('normal')
  const recoveredDraft = useRef<string[] | null>(null)
  const initializedDraft = useRef(false)
  if (!initializedDraft.current) {
    recoveredDraft.current = readDraft(deck)
    initializedDraft.current = true
  }
  const [draft, setDraft] = useState<string[]>(() => recoveredDraft.current ?? [...deck])
  const [search, setSearch] = useState('')
  const [cost, setCost] = useState<number | null>(null)
  const [discard, setDiscard] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const previousScreen = useRef<Screen>('home')
  const hero = useRef<HTMLDivElement>(null)
  const heroFrame = useRef<number | null>(null)
  const heroPoint = useRef<{ x: number; y: number } | null>(null)
  const heroCanTrack = useRef(false)

  const resetHeroPointer = useCallback(() => {
    if (heroFrame.current !== null) window.cancelAnimationFrame(heroFrame.current)
    heroFrame.current = null
    heroPoint.current = null
    hero.current?.style.removeProperty('--pl-pointer-x')
    hero.current?.style.removeProperty('--pl-pointer-y')
  }, [])

  useEffect(() => {
    if (screen !== 'home') return
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)')
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => {
      heroCanTrack.current = finePointer.matches && !reduced.matches &&
        document.documentElement.dataset.reducedMotion !== 'true'
      if (!heroCanTrack.current) resetHeroPointer()
    }
    update()
    finePointer.addEventListener('change', update)
    reduced.addEventListener('change', update)
    return () => {
      finePointer.removeEventListener('change', update)
      reduced.removeEventListener('change', update)
      heroCanTrack.current = false
      resetHeroPointer()
    }
  }, [screen, resetHeroPointer])

  function moveHeroPointer(event: PointerEvent<HTMLDivElement>) {
    if (!heroCanTrack.current || event.pointerType !== 'mouse') return
    heroPoint.current = { x: event.clientX, y: event.clientY }
    if (heroFrame.current !== null) return
    heroFrame.current = window.requestAnimationFrame(() => {
      heroFrame.current = null
      const element = hero.current
      const point = heroPoint.current
      if (!element || !point || !heroCanTrack.current || document.documentElement.dataset.reducedMotion === 'true') return
      const rect = element.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      const x = Math.max(-1, Math.min(1, (point.x - rect.left) / rect.width * 2 - 1))
      const y = Math.max(-1, Math.min(1, (point.y - rect.top) / rect.height * 2 - 1))
      element.style.setProperty('--pl-pointer-x', `${(-x * 5).toFixed(2)}px`)
      element.style.setProperty('--pl-pointer-y', `${(-y * 4).toFixed(2)}px`)
    })
  }

  useEffect(() => {
    if (previousScreen.current !== screen) {
      previousScreen.current = screen
      heading.current?.focus({ preventScroll: true })
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
  }, [screen])

  const counts = countCards(draft)
  const error = validateDeck(draft)
  const dirty = [...draft].sort().join('|') !== [...deck].sort().join('|')
  useEffect(() => {
    if (screen !== 'deck') return
    if (!dirty) { recoveredDraft.current = null; clearDraft(); return }
    recoveredDraft.current = [...draft]
    try { sessionStorage.setItem(DRAFT_SAVE, JSON.stringify({ base: deck, draft })) } catch { /* Armazenamento indisponível. */ }
  }, [screen, draft, deck, dirty])
  const catalog = Object.entries(CARDS).sort((a, b) => a[1].cost - b[1].cost || a[1].name.localeCompare(b[1].name, 'pt-BR'))
  const costs = [...new Set(catalog.map(([, card]) => card.cost))]
  const query = normalize(search.trim())
  const visible = catalog.filter(([, card]) => (cost === null || card.cost === cost) &&
    (!query || normalize(card.name + ' ' + cardText(card)).includes(query)))

  function openDeck() {
    setDraft([...(recoveredDraft.current ?? deck)])
    setSearch('')
    setCost(null)
    setDiscard(false)
    setScreen('deck')
  }

  function back() {
    if (screen === 'deck' && dirty) setDiscard(true)
    else { setDiscard(false); setScreen('home') }
  }

  function add(id: string) {
    setDraft((current) => current.length < DECK_SIZE && (countCards(current)[id] ?? 0) < MAX_COPIES ? [...current, id] : current)
  }

  function remove(id: string) {
    setDraft((current) => {
      const index = current.indexOf(id)
      return index < 0 ? current : current.filter((_, position) => position !== index)
    })
  }

  function saveDeck() {
    if (validateDeck(draft)) return
    recoveredDraft.current = null
    clearDraft()
    onSaveDeck([...draft])
    setDiscard(false)
    setScreen('home')
  }

  return <section className={'player-lobby pl-screen-' + screen} aria-label="Lobby do jogador">
    {screen === 'home' ? <>
      <div className="pl-hero" ref={hero} onPointerMove={moveHeroPointer} onPointerLeave={resetHeroPointer}>
        <Art index={0} className="pl-hero-art" />
        <div className="pl-hero-grid" aria-hidden="true" />
        <div className="pl-hero-copy">
          <span className="pl-kicker"><span /> NEXUS PROJECT</span>
          <h2 ref={heading} tabIndex={-1}>Central de comando</h2>
        </div>
        <span className="pl-hero-corner" aria-hidden="true">NX / 01</span>
      </div>
      <div className="pl-home-actions">
        <button type="button" className="pl-action pl-action-primary" onClick={() => setScreen('difficulty')}>
          <span className="pl-action-icon"><Icon name="play" /></span>
          <span><strong>Jogar partida</strong><small>Escolher dificuldade</small></span>
          <span className="pl-arrow" aria-hidden="true">›</span>
        </button>
        <button type="button" className="pl-action" onClick={openDeck}>
          <span className="pl-action-icon"><Icon name="deck" /></span>
          <span><strong>Deck</strong><small>{recoveredDraft.current ? 'Continuar edição' : 'Montar com o acervo'}</small></span>
          <span className="pl-arrow" aria-hidden="true">›</span>
        </button>
        <button type="button" className="pl-action" onClick={() => setScreen('options')}>
          <span className="pl-action-icon"><Icon name="options" /></span>
          <span><strong>Opções</strong><small>Preferências de jogo</small></span>
          <span className="pl-arrow" aria-hidden="true">›</span>
        </button>
      </div>
      {onResume && <button type="button" className="pl-resume" onClick={onResume}><Icon name="resume" /> Continuar partida</button>}
      {onAethra && <button type="button" className="pl-resume" onClick={onAethra}>Abrir Aethra Card Game <span aria-hidden="true">→</span></button>}
    </> : <>
      <div className="pl-subhead">
        <button type="button" className="pl-back" onClick={back} aria-label="Voltar ao lobby"><Icon name="back" /></button>
        <h2 ref={heading} tabIndex={-1}>{screen === 'difficulty' ? 'Jogar partida' : screen === 'deck' ? 'Acervo e deck' : 'Opções'}</h2>
      </div>
      {screen === 'difficulty' && <div className="pl-level-panel">
        <h3>Selecione a dificuldade</h3>
        <div className="pl-levels" role="radiogroup" aria-label="Dificuldade">
          {levels.map((item) => <button key={item.id} type="button" role="radio" aria-checked={level === item.id}
            className={'pl-level' + (level === item.id ? ' pl-active' : '')} onClick={() => setLevel(item.id)}>
            <span className="pl-signal" aria-hidden="true">{[1, 2, 3].map((bar) => <i key={bar} className={bar <= item.signal ? 'lit' : ''} />)}</span>
            <span><strong>{item.name}</strong><small>{item.description}</small></span>
            <span className="pl-radio" aria-hidden="true" />
          </button>)}
        </div>
        <button type="button" className="pl-main-button" onClick={() => onPlay(level)}>Iniciar partida <span aria-hidden="true">→</span></button>
      </div>}
      {screen === 'options' && <div className="pl-options-panel">
        <label className="pl-option"><span><strong>Reduzir animações</strong><small>Limita os movimentos durante a partida.</small></span>
          <input type="checkbox" checked={settings.reducedMotion} onChange={(event) => onSettings({ ...settings, reducedMotion: event.target.checked })} />
        </label>
        <label className="pl-option"><span><strong>Confirmar reinício</strong><small>Pede confirmação ao usar Reiniciar.</small></span>
          <input type="checkbox" checked={settings.confirmRestart} onChange={(event) => onSettings({ ...settings, confirmRestart: event.target.checked })} />
        </label>
        <InstallAppOption />
        <button type="button" className="pl-outline" onClick={() => onSettings({ ...DEFAULT_LOBBY_SETTINGS })}>Restaurar padrões</button>
      </div>}
      {screen === 'deck' && <>
        {discard && <div className="pl-discard" role="alert">
          <strong>Descartar alterações no deck?</strong>
          <div><button type="button" className="pl-outline" onClick={() => setDiscard(false)}>Continuar editando</button>
            <button type="button" className="pl-outline" onClick={() => {
              recoveredDraft.current = null; clearDraft(); setDiscard(false); setDraft([...deck]); setScreen('home')
            }}>Descartar</button></div>
        </div>}
        <div className="pl-deck-layout">
          <div className="pl-catalog">
            <label className="pl-search"><Icon name="search" /><input type="search" placeholder="Buscar carta" value={search}
              onChange={(event) => setSearch(event.target.value)} aria-label="Buscar carta" /></label>
            <div className="pl-filters" aria-label="Filtrar por custo">
              {[null, ...costs].map((value) => <button key={value ?? 'all'} type="button" aria-pressed={cost === value}
                onClick={() => setCost(value)}>{value === null ? 'Todos' : value}</button>)}
            </div>
            <div className="pl-card-grid">
              {visible.map(([id, card]) => <article key={id} className={'pl-card' + (counts[id] ? ' pl-card-in-deck' : '')}>
                <div className="pl-card-image"><Art index={card.art} /><span className="pl-cost">{card.cost}</span></div>
                <div className="pl-card-body">
                  <h3>{card.name}</h3>
                  <p>{cardText(card)}</p>
                  {card.kind === 'unit' && <div className="pl-stats"><span>✦ {card.attack}</span><span>♥ {card.health}</span></div>}
                  <div className="pl-stepper">
                    <button type="button" disabled={!counts[id]} aria-label={'Remover ' + card.name} onClick={() => remove(id)}>−</button>
                    <span aria-label={(counts[id] ?? 0) + ' cópias'}>{counts[id] ?? 0}</span>
                    <button type="button" disabled={draft.length >= DECK_SIZE || (counts[id] ?? 0) >= MAX_COPIES}
                      aria-label={'Adicionar ' + card.name} onClick={() => add(id)}>+</button>
                  </div>
                </div>
              </article>)}
            </div>
            {!visible.length && <p className="pl-empty">Nenhuma carta encontrada.</p>}
          </div>
          <aside className="pl-deck-summary" aria-label="Deck em edição">
            <div className="pl-summary-head"><h3>Seu deck</h3><strong>{draft.length}/{DECK_SIZE}</strong></div>
            <div className="pl-progress" aria-hidden="true"><span style={{ width: Math.min(100, draft.length / DECK_SIZE * 100) + '%' }} /></div>
            {draft.length === DECK_SIZE && <p className="pl-deck-hint">Remova uma carta para adicionar outra.</p>}
            <details className="pl-summary-list">
              <summary>Cartas selecionadas</summary>
              {catalog.filter(([id]) => counts[id]).map(([id, card]) => <div key={id} className="pl-summary-row">
                <span>{counts[id]} × {card.name}</span><button type="button" onClick={() => remove(id)} aria-label={'Remover uma cópia de ' + card.name}>−</button>
              </div>)}
            </details>
            {error && <p className="pl-deck-error" role="status">{error}</p>}
            <button type="button" className="pl-main-button" disabled={Boolean(error)} onClick={saveDeck}><Icon name="check" /> Salvar deck</button>
            <div className="pl-summary-actions">
              <button type="button" className="pl-outline" onClick={() => setDraft([])}>Limpar</button>
              <button type="button" className="pl-outline" onClick={() => setDraft([...DECKS.player])}>Padrão</button>
            </div>
          </aside>
        </div>
      </>}
    </>}
  </section>
}
