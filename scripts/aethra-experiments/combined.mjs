import { mkdirSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { CARDS } from '../../src/game/aethra/cards.ts'
import { seededRandom } from './opening.mjs'
import { pay as payResource, storeAtEnd } from './reserve.mjs'
import { pay as payWear } from './wear.mjs'

// Subconjunto controlado do catálogo digital, sem efeitos de cartas ou combate.
const cards = new Map(Object.values(CARDS).map(card => [card.id, {
  ...card, type: card.kind === 'unit' ? 'Lacaio' : card.kind === 'spell' ? 'Feitiço' : 'Outro',
}]))

export const pilotDeck = ['L06', 'L07', 'L08', 'L09', 'L01', 'L02', 'F01', 'F02']
  .flatMap(id => [id, id])

const starter = id => cards.get(id)?.type === 'Lacaio' && cards.get(id)?.cost === 1

export function validatePilotDeck(deck) {
  if (!Array.isArray(deck) || deck.length !== 16) throw new RangeError('Deck deve ter 16 cartas.')
  const counts = new Map()
  const timbres = new Set()
  for (const id of deck) {
    const card = cards.get(id)
    if (!card || !['Lacaio', 'Feitiço'].includes(card.type) || !Number.isInteger(card.cost)) {
      throw new RangeError('Carta fora do subconjunto do ensaio.')
    }
    counts.set(id, (counts.get(id) ?? 0) + 1)
    if (counts.get(id) > 2) throw new RangeError('Mais de duas cópias.')
    if (card.timbre !== 'Neutro') timbres.add(card.timbre)
  }
  if (timbres.size > 2 || !deck.some(starter)) throw new RangeError('Deck sem abertura ou com Timbres extras.')
}

export function shuffleDeck(deck, random) {
  const shuffled = [...deck]
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
  }
  return shuffled
}

export function dealPilot(shuffled, guarantee = true) {
  validatePilotDeck(shuffled)
  const deck = [...shuffled]
  const hand = []
  if (guarantee) hand.push(...deck.splice(deck.findIndex(starter), 1))
  hand.push(...deck.splice(0, 4 - hand.length))
  return { hand, deck }
}

/**
 * Ensaio de recursos com cartas reais do CSV. Uma posição é liberada por
 * pressão externa no início de cada turno após o primeiro. F01 tem alvo
 * externo disponível e F02 exige um Lacaio aliado. Efeitos e combate não
 * são resolvidos. O piloto joga primeiro o maior custo pagável.
 */
export function runCombined(shuffled, { threshold = 5, guarantee = true, turns = 10 } = {}) {
  if (![4, 5].includes(threshold) || !Number.isInteger(turns) || turns < 1 || turns > 12) {
    throw new RangeError('Configuração de ensaio inválida.')
  }
  const { hand, deck } = dealPilot(shuffled, guarantee)
  const openingStarter = hand.some(starter)
  let state = { health: 18, energy: 0, reserve: 0, wear: 0 }
  let board = 0, paid = 0, discarded = 0, reserveSpent = 0, plays = 0, blockedTurns = 0, burned = 0
  let firstTurnPlayed = false
  const log = []
  for (let turn = 1; turn <= turns; turn++) {
    if (turn > 1) board = Math.max(0, board - 1)
    const capacity = Math.min(turn, 10)
    state = { ...state, energy: capacity }
    const drawn = deck.shift()
    if (drawn) {
      if (hand.length === 7) burned++
      else hand.push(drawn)
    }
    let turnPlays = 0
    let blocked = false
    while (true) {
      const candidates = hand.map((id, index) => ({ ...cards.get(id), index }))
        .filter(card => card.type === 'Lacaio' ? board < 4 : card.id !== 'F02' || board > 0)
        .sort((a, b) => b.cost - a.cost || a.index - b.index)
      let selected = null
      blocked = false
      for (const card of candidates) {
        const spell = card.type === 'Feitiço'
        const fromReserve = spell ? Math.min(state.reserve, card.cost) : 0
        const resource = payResource(state, { type: spell ? 'spell' : 'unit', cost: card.cost, reserveSpent: fromReserve })
        if (!resource) continue
        const wear = payWear(state, { cost: card.cost, fromReserve, spell }, threshold)
        if (!wear.ok) {
          if (wear.reason === 'lethal-wear') blocked = true
          continue
        }
        if (resource.energy !== wear.state.energy || resource.reserve !== wear.state.reserve) {
          throw new Error('Inconsistência no pagamento.')
        }
        selected = { card, fromReserve, state: wear.state }
        break
      }
      if (!selected) break
      const { card, fromReserve } = selected
      state = selected.state
      hand.splice(card.index, 1)
      if (card.type === 'Lacaio') board++
      paid += card.cost
      reserveSpent += fromReserve
      plays++
      turnPlays++
    }
    if (blocked) blockedTurns++
    if (turn === 1) firstTurnPlayed = turnPlays > 0
    const end = storeAtEnd(state)
    discarded += end.discarded
    state = { ...state, energy: 0, reserve: end.reserve }
    log.push({ turn, plays: turnPlays, blocked, health: state.health, wear: state.wear, reserve: state.reserve })
  }
  return { openingStarter, firstTurnPlayed, paid, discarded, reserveSpent, plays, blockedTurns,
    burned, health: state.health, wear: state.wear, reserve: state.reserve, log }
}

export function compareCombined(trials = 5000, seed = 20261230) {
  if (!Number.isInteger(trials) || trials < 1) throw new RangeError('Amostra inválida.')
  const random = seededRandom(seed)
  const variants = {
    limiar4Garantido: { threshold: 4, guarantee: true },
    limiar5Garantido: { threshold: 5, guarantee: true },
    limiar5Livre: { threshold: 5, guarantee: false },
  }
  const totals = Object.fromEntries(Object.keys(variants).map(key => [key, {}]))
  for (let i = 0; i < trials; i++) {
    const deck = shuffleDeck(pilotDeck, random)
    for (const [name, options] of Object.entries(variants)) {
      const result = runCombined(deck, options)
      const { log, ...metrics } = result
      const supplied = log.reduce((sum, item) => sum + Math.min(item.turn, 10), 0)
      if (supplied !== result.paid + result.discarded + result.reserve ||
          result.paid !== (18 - result.health) * options.threshold + result.wear) {
        throw new Error('Falha de conservação no ensaio.')
      }
      for (const [key, value] of Object.entries(metrics)) totals[name][key] = (totals[name][key] ?? 0) + Number(value)
    }
  }
  return { trials, seed, turns: 10, variants: Object.fromEntries(Object.entries(totals).map(([name, values]) =>
    [name, Object.fromEntries(Object.entries(values).map(([key, total]) => [key, total / trials]))])) }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2).filter(arg => arg !== '--save')
  const result = compareCombined(Number(args[0] ?? 5000), Number(args[1] ?? 20261230))
  const json = JSON.stringify(result, null, 2) + '\n'
  if (process.argv.includes('--save')) {
    mkdirSync(new URL('../../docs/aethra/', import.meta.url), { recursive: true })
    writeFileSync(new URL('../../docs/aethra/10-resultados-integrados.json', import.meta.url), json, 'utf8')
    console.log('Resultados salvos em docs/aethra/10-resultados-integrados.json')
  } else {
    process.stdout.write(json)
  }
}
