import { useCallback, useEffect, useState } from 'react'
import AethraGame from './AethraGame.tsx'
import { AethraSigil } from './AethraSigil.tsx'
import { AethraCardArt } from './AethraCardArt.tsx'
import { BRAND_VISUALS, cardVisual } from './aethra-visuals.ts'
import type { CSSProperties } from 'react'
import { CARDS, HEROES, getCard, type Timbre } from './game/aethra/cards.ts'
import { createMatch, restoreMatch, type Match } from './game/aethra/engine.ts'
import { defaultDeck, DECK_SIZE, MAX_COPIES, monoDeck, validateDeck } from './game/aethra/decks.ts'
import type { Difficulty } from './lobby-types.ts'
import './aethra-shell.css'

const PROFILE_KEY = 'aethra-profile-v1'
const MATCH_KEY = 'aethra-match-v1'
const TIMBRES: Timbre[] = ['Térmico', 'Cinético', 'Elétrico', 'Vibracional', 'Luminoso']
type Profile = { hero: string; secondary: Timbre | null; deck: string[]; reducedMotion: boolean; speed: 'normal' | 'fast'; autoEnd: boolean }
type Saved = { match: Match; difficulty: Difficulty }
type Screen = 'home' | 'difficulty' | 'deck' | 'options'
const LEVELS: { id: Difficulty; name: string; detail: string }[] = [
  { id: 'easy', name: 'Fácil', detail: 'Conheça as cartas e as regras.' },
  { id: 'normal', name: 'Normal', detail: 'Dispute o campo com a IA.' },
  { id: 'hard', name: 'Difícil', detail: 'Enfrente uma IA mais exigente.' },
]

function listFor(hero: string, secondary: Timbre | null): string[] {
  return secondary ? defaultDeck(hero, secondary) : monoDeck(hero)
}
function profileError(p: Profile): string | null {
  try {
    const error = validateDeck(p.deck, p.hero, p.secondary ?? undefined)
    if (error) return error
    if (!p.secondary && p.deck.some(id => {
      const t = getCard(id).timbre
      return t !== 'Neutro' && t !== getCard(p.hero).timbre
    })) return 'O deck deve usar apenas o Timbre principal e Neutros.'
    return null
  } catch { return 'Perfil inválido.' }
}
function readProfile(): Profile {
  const fallback: Profile = { hero: 'H01', secondary: 'Cinético', deck: defaultDeck(), reducedMotion: false, speed: 'normal', autoEnd: false }
  try {
    const p = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? 'null') as Profile | null
    if (!p || !HEROES.some(h => h.id === p.hero) ||
        (p.secondary !== null && !TIMBRES.includes(p.secondary)) || profileError(p)) return fallback
    return { ...p, reducedMotion: p.reducedMotion === true, speed: p.speed === 'fast' ? 'fast' : 'normal', autoEnd: p.autoEnd === true }
  } catch { return fallback }
}
function readMatch(): Saved | null {
  try {
    const saved = JSON.parse(localStorage.getItem(MATCH_KEY) ?? 'null') as Saved | null
    if (!saved || !LEVELS.some(l => l.id === saved.difficulty)) return null
    const m = saved.match
    if (!m || typeof m.finished !== 'boolean' || !['player', 'opponent'].includes(m.active)) return null
    for (const side of ['player', 'opponent'] as const) {
      const p = m.sides[side]
      if (!HEROES.some(h => h.id === p.hero) || p.board.length !== 4 || !Array.isArray(p.hand) || !Array.isArray(p.deck)) return null
      for (const id of [...p.hand, ...p.deck, ...p.board.flatMap(u => u ? [u.card] : []), ...(p.weapon ? [p.weapon.card] : [])]) getCard(id)
    }
    return { ...saved, match: restoreMatch(m) }
  } catch { return null }
}
function writeLocal(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* A sessão continua em memória. */ }
}
function count(deck: string[], id: string) { return deck.filter(c => c === id).length }

function DeckEditor({ profile, onSave, onBack }: { profile: Profile; onSave: (p: Profile) => void; onBack: () => void }) {
  const [draft, setDraft] = useState<Profile>(() => ({ ...profile, deck: [...profile.deck] }))
  const [query, setQuery] = useState('')
  const primary = getCard(draft.hero).timbre
  const error = profileError(draft)
  const catalog = Object.values(CARDS).filter(c => c.kind !== 'hero' &&
    (c.timbre === 'Neutro' || c.timbre === primary || c.timbre === draft.secondary) &&
    c.name.toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR').trim()))
    .sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name, 'pt-BR'))
  function changeHero(hero: string) {
    const secondary = TIMBRES.find(t => t !== getCard(hero).timbre) ?? null
    setDraft(p => ({ ...p, hero, secondary, deck: listFor(hero, secondary) }))
  }
  function changeSecondary(secondary: Timbre | null) {
    setDraft(p => ({ ...p, secondary, deck: listFor(p.hero, secondary) }))
  }
  function change(id: string, add: boolean) {
    setDraft(p => {
      const deck = [...p.deck]
      if (add && deck.length < DECK_SIZE && count(deck, id) < MAX_COPIES) deck.push(id)
      if (!add && deck.includes(id)) deck.splice(deck.indexOf(id), 1)
      return { ...p, deck }
    })
  }
  return <section className="as-editor">
    <div className="as-section-head"><button className="as-quiet" onClick={onBack}>← Voltar</button><h2>Acervo e deck</h2></div>
    <div className="as-editor-top">
      <div><h3>Herói</h3><div className="as-heroes">
        {HEROES.map(h => <button key={h.id} className={draft.hero === h.id ? 'selected' : ''} aria-pressed={draft.hero === h.id}
          onClick={() => changeHero(h.id)}><span className="as-hero-portrait"><AethraCardArt card={h} /></span><span>{h.timbre}</span></button>)}
      </div></div>
      <label className="as-select">Timbre secundário
        <select value={draft.secondary ?? ''} onChange={e => changeSecondary((e.target.value || null) as Timbre | null)}>
          <option value="">Nenhum</option>{TIMBRES.filter(t => t !== primary).map(t => <option key={t}>{t}</option>)}
        </select>
      </label>
      <p className="as-hint">Alterar o Herói ou Timbre restaura uma lista inicial para edição. Um baralho de um só Timbre pode ativar Ressonância.</p>
    </div>
    <div className="as-catalog-head"><h3>Cartas disponíveis</h3><input type="search" placeholder="Buscar carta" aria-label="Buscar carta"
      value={query} onChange={e => setQuery(e.target.value)} /></div>
    <div className="as-catalog">
      {catalog.map(c => <article className="as-catalog-card" key={c.id} data-timbre={c.timbre}>
        <div className={'as-card-emblem' + (cardVisual(c.id) ? ' has-art' : '')}>
          {cardVisual(c.id) ? <AethraCardArt card={c} loading="lazy" /> : <AethraSigil timbre={c.timbre} />}
          <span className="as-card-cost">{c.cost}</span>
        </div>
        <div><small>{({ unit: 'Lacaio', spell: 'Feitiço', weapon: 'Arma', scenario: 'Cenário', hero: 'Herói' })[c.kind]} · {c.timbre}</small>
          <h4>{c.name}</h4><p>{c.text}</p>{c.convergence && <p>Convergência · {c.convergence}</p>}</div>
        <div className="as-stepper"><button aria-label={'Remover ' + c.name} disabled={!count(draft.deck, c.id)} onClick={() => change(c.id, false)}>−</button>
          <span>{count(draft.deck, c.id)}</span><button aria-label={'Adicionar ' + c.name} disabled={draft.deck.length >= DECK_SIZE || count(draft.deck, c.id) >= MAX_COPIES}
            onClick={() => change(c.id, true)}>+</button></div>
      </article>)}
    </div>
    {!catalog.length && <p>Nenhuma carta encontrada.</p>}
    <div className="as-editor-actions"><strong>{draft.deck.length}/{DECK_SIZE} cartas</strong>
      {error && <span role="status">{error}</span>}
      <button className="as-quiet" onClick={() => setDraft(p => ({ ...p, deck: [] }))}>Limpar</button>
      <button className="as-quiet" onClick={() => setDraft(p => ({ ...p, deck: listFor(p.hero, p.secondary) }))}>Padrão</button>
      <button className="as-primary" disabled={Boolean(error)} onClick={() => onSave(draft)}>Salvar deck</button>
    </div>
  </section>
}

export function AethraShell({ onNexus }: { onNexus: () => void }) {
  const [logoLoaded, setLogoLoaded] = useState(false)
  const [profile, setProfile] = useState(readProfile)
  const [saved, setSaved] = useState(readMatch)
  const [session, setSession] = useState<(Saved & { id: number }) | null>(null)
  const [screen, setScreen] = useState<Screen>('home')
  const [level, setLevel] = useState<Difficulty>('normal')
  const [confirmNew, setConfirmNew] = useState(false)

  useEffect(() => { writeLocal(PROFILE_KEY, profile) }, [profile])
  useEffect(() => {
    document.documentElement.dataset.reducedMotion = String(profile.reducedMotion)
    return () => { delete document.documentElement.dataset.reducedMotion }
  }, [profile.reducedMotion])
  const save = useCallback((match: Match, difficulty: Difficulty) => {
    const next = { match, difficulty }
    writeLocal(MATCH_KEY, next)
    setSaved(next)
  }, [])
  const onSave = useCallback((match: Match) => {
    if (session) save(match, session.difficulty)
  }, [save, session])
  function start() {
    const opponents = HEROES.filter(h => h.id !== profile.hero)
    const opponent = opponents[Math.floor(Math.random() * opponents.length)]!.id
    const match = createMatch(Math.random, { playerHero: profile.hero, playerDeck: profile.deck,
      opponentHero: opponent, opponentDeck: defaultDeck(opponent) })
    save(match, level)
    setSession({ match, difficulty: level, id: Date.now() })
    setConfirmNew(false)
  }
  function requestStart() {
    if (saved && !saved.match.finished) setConfirmNew(true)
    else start()
  }
  function lobby() { setSession(null); setScreen('home'); setConfirmNew(false) }
  return <div className="aethra-shell" style={{ '--aethra-arena': `url("${BRAND_VISUALS.arena.src}")`,
    '--aethra-back': `url("${BRAND_VISUALS.cardBack.src}")`, '--aethra-logo': `url("${BRAND_VISUALS.logo.src}")` } as CSSProperties}>
    {!session && <header className="as-header"><button className={'as-brand' + (logoLoaded ? ' has-logo' : '')} onClick={lobby} aria-label="Aethra, voltar ao lobby">
      <img className="as-brand-logo" src={BRAND_VISUALS.logo.src} alt="" aria-hidden="true" draggable={false}
        hidden={!logoLoaded} onLoad={() => setLogoLoaded(true)} onError={() => setLogoLoaded(false)} />
      <AethraSigil timbre="Luminoso" /><span>AETHRA <small>CARD GAME</small></span></button>
      <nav aria-label="Navegação Aethra">
        {session ? <button className="as-quiet" onClick={lobby}>Lobby</button>
          : <button className="as-quiet" onClick={onNexus}>Nexus clássico</button>}
      </nav>
    </header>}
    {session ? <AethraGame key={session.id} initialMatch={session.match} difficulty={session.difficulty} speed={profile.speed} autoEnd={profile.autoEnd} onExit={lobby} onSave={onSave} />
      : <main className="as-main">
        {screen === 'home' && <>
          <section className="as-hero"><span className="as-hero-art" aria-hidden="true" /><div className="as-hero-copy"><span className="as-kicker">Aethra Card Game</span>
            <h1>Duelo de Timbres</h1><p>Reúna seus aliados, conduza o Ekhon e vença o duelo.</p></div></section>
          <div className="as-home-actions">
            <button className="as-action primary-action" onClick={() => setScreen('difficulty')}><span>◇</span><strong>Jogar partida</strong><b>→</b></button>
            <button className="as-action" onClick={() => setScreen('deck')}><span>▤</span><strong>Deck</strong><b>→</b></button>
            <button className="as-action" onClick={() => setScreen('options')}><span>⚙</span><strong>Opções e regras</strong><b>→</b></button>
            {saved && !saved.match.finished && <button className="as-action" onClick={() => {
              setSession({ ...saved, id: Date.now() })
            }}><span>↻</span><strong>Continuar partida</strong><b>→</b></button>}
          </div>
        </>}
        {screen === 'difficulty' && <section className="as-panel">
          <div className="as-section-head"><button className="as-quiet" onClick={() => setScreen('home')}>← Voltar</button><h2>Jogar partida</h2></div>
          <div className="as-levels" role="radiogroup" aria-label="Dificuldade">
            {LEVELS.map(l => <button key={l.id} role="radio" aria-checked={level === l.id}
              className={level === l.id ? 'selected' : ''} onClick={() => setLevel(l.id)}><strong>{l.name}</strong><span>{l.detail}</span></button>)}
          </div>
          {confirmNew ? <div className="as-confirm" role="alert"><p>Substituir a partida Aethra salva?</p>
            <button className="as-quiet" onClick={() => setConfirmNew(false)}>Cancelar</button>
            <button className="as-primary" onClick={start}>Substituir e iniciar</button></div>
            : <button className="as-primary" onClick={requestStart}>Iniciar partida →</button>}
        </section>}
        {screen === 'deck' && <DeckEditor profile={profile} onBack={() => setScreen('home')} onSave={p => { setProfile(p); setScreen('home') }} />}
        {screen === 'options' && <section className="as-panel">
          <div className="as-section-head"><button className="as-quiet" onClick={() => setScreen('home')}>← Voltar</button><h2>Opções e regras</h2></div>
          <label className="as-option"><span>Reduzir animações</span><input type="checkbox" checked={profile.reducedMotion}
            onChange={e => setProfile(p => ({ ...p, reducedMotion: e.target.checked }))} /></label>
          <label className="as-option"><span>Velocidade das partidas</span>
            <select value={profile.speed} onChange={e => setProfile(p => ({ ...p, speed: e.target.value === 'fast' ? 'fast' : 'normal' }))}>
              <option value="normal">Normal</option><option value="fast">Rápida</option>
            </select>
          </label>
          <label className="as-option"><span>Encerrar turno automaticamente <small>Quando não houver mais ações legais.</small></span>
            <input type="checkbox" checked={profile.autoEnd} onChange={e => setProfile(p => ({ ...p, autoEnd: e.target.checked }))} />
          </label>
          <h3>Regras do Aethra</h3>
          <ul className="as-rules"><li>Reduza os 18 PV do Herói adversário a zero.</li>
            <li>O Ekhon cresce até 10 por turno. Até 2 não gastos ficam na Reserva para Feitiços.</li>
            <li>Contrafluxo concede 1 Ekhon extra a quem joga em segundo nos três primeiros turnos próprios.</li>
            <li>A cada 5 Ekhon pagos, seu Herói perde 1 PV por Desgaste.</li>
            <li>A mão inicial contém ao menos um Lacaio de custo 1. Lacaios atacam a partir do turno próprio seguinte.</li>
            <li>Um Lacaio pode atacar qualquer Lacaio inimigo. Para atacar o Herói rival, a posição à sua frente precisa estar livre.</li>
            <li>Armas permitem um ataque do Herói por turno, mesmo contra um Herói protegido por Lacaios. Cada ataque gasta 1 de durabilidade.</li>
            <li><strong>Convergência.</strong> Um Feitiço com esse bônus o ativa se você já jogou uma carta de outro Timbre neste turno. Você também pode exaurir um Lacaio aliado pronto de outro Timbre e abrir mão do ataque dele. Cartas Neutras não contam. Máximo de uma ativação por turno.</li>
            <li><strong>Ressonância.</strong> Com um baralho de um só Timbre, a segunda carta desse Timbre jogada no turno reduz seu Desgaste acumulado em 1. Cartas Neutras não contam.</li>
            <li><strong>Cenário.</strong> Custa 1 Ekhon e dá desconto a ambos os lados. Sempre que alguém usa esse desconto, o dono do Cenário reduz seu Desgaste acumulado em 1.</li>
          </ul>
        </section>}
      </main>}
  </div>
}
