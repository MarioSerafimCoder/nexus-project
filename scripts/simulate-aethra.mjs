// Run both starting orders against the same seed for each pair of decks.
// Same shuffled lists, both seats and both starters. Rates describe these bots only.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, unlinkSync, rmdirSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { seededRandom } from './aethra-experiments/opening.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const maxActions = 300
const rate = (n, d) => d ? Number((n / d).toFixed(6)) : null

async function runRow({ dir, playerHero, counts, firstSeed, mono, cardAdjustments }) {
  const { createMatch, applyAction, getCard, HEROES } = await import(pathToFileURL(join(dir, 'engine.ts')))
  for (const [id, attributes] of Object.entries(cardAdjustments)) Object.assign(getCard(id), attributes)
  const { chooseAction } = await import(pathToFileURL(join(dir, 'ai.ts')))
  const { monoDeck } = await import(pathToFileURL(join(dir, 'decks.ts')))
  const results = []
  for (const [level, seeds] of Object.entries(counts)) {
    for (const { id: opponentHero } of HEROES) {
      for (let seed = firstSeed; seed < firstSeed + seeds; seed++) for (const first of ['player', 'opponent']) {
        let state = createMatch(seededRandom(seed), {
          playerHero, opponentHero, first,
          ...(mono ? { playerDeck: monoDeck(playerHero) } : {}),
        })
        const game = { level, seed, playerHero, opponentHero, first, actions: 0, attacks: 0, direct: 0,
          scenarios: 0, discounts: 0, reserveSpent: 0, convergences: 0, exhaustions: 0, resonances: 0 }
        game.starters = Object.values(state.sides).map(side => side.hand[0])
        while (!state.finished && game.actions < maxActions) {
          const action = chooseAction(state, level)
          const next = applyAction(state, action)
          if (next === state) { game.invalid = action; break }
          game.actions++
          if (action.kind === 'attack') {
            game.attacks++
            if (action.target.slot === null) game.direct++
          } else if (action.kind === 'play') {
            const prev = state.sides[state.active]
            const after = next.sides[state.active]
            if (getCard(prev.hand[action.hand]).kind === 'scenario') game.scenarios++
            if (!prev.discountUsed && after.discountUsed) game.discounts++
            game.reserveSpent += action.reserveSpent ?? 0
            if (!prev.convergenceUsed && after.convergenceUsed) game.convergences++
            if (action.exhaustSlot !== undefined) game.exhaustions++
            if (!prev.resonanceUsed && after.resonanceUsed) game.resonances++
          }
          state = next
        }
        results.push({ ...game, finished: state.finished, winner: state.winner, rounds: state.turn,
          fatigue: Number(Object.values(state.sides).some(side => side.fatigue > 0)) })
      }
    }
  }
  return results
}

function summarize(games, ids, mono) {
  const completed = games.filter(g => g.finished)
  const sum = key => completed.reduce((n, g) => n + g[key], 0)
  const initiative = rows => {
    const firstWins = rows.filter(g => g.winner === g.first).length
    return { games: rows.length, firstWins, firstRate: rate(firstWins, rows.length) }
  }
  const mirror = completed.filter(g => g.playerHero === g.opponentHero)
  const distinct = completed.filter(g => g.playerHero !== g.opponentHero)
  const split = (rows, hero) => {
    const seated = rows.filter(g => g.playerHero === hero || g.opponentHero === hero)
    const wins = seated.filter(g => g.winner && g[g.winner + 'Hero'] === hero)
    return { games: seated.length, wins: wins.length, rate: rate(wins.length, seated.length),
      winsAsFirst: wins.filter(g => g.first === g.winner).length }
  }
  const metrics = {}
  for (const key of ['scenarios', 'discounts', 'reserveSpent', 'convergences', 'exhaustions', 'resonances', 'fatigue']) {
    const gamesUsed = completed.filter(g => g[key] > 0).length
    metrics[key] = { total: sum(key), gamesUsed, rate: rate(gamesUsed, completed.length) }
  }
  return {
    attempted: games.length, completed: completed.length,
    playerWins: completed.filter(g => g.winner === 'player').length,
    draws: completed.filter(g => !g.winner).length,
    invalid: games.filter(g => g.invalid).length, stalled: games.filter(g => !g.finished && !g.invalid).length,
    failures: games.filter(g => !g.finished).slice(0, 5),
    initiative: { all: initiative(completed), mirror: initiative(mirror), distinct: initiative(distinct) },
    meanRounds: rate(sum('rounds'), completed.length), meanActions: rate(sum('actions'), completed.length),
    attacks: sum('attacks'), direct: sum('direct'), directRate: rate(sum('direct'), sum('attacks')),
    starters: completed.flatMap(g => g.starters).reduce((totals, id) => {
      totals[id] = (totals[id] ?? 0) + 1
      return totals
    }, {}),
    ...metrics,
    ...(mono ? { monoByHero: Object.fromEntries(ids.map(id => {
      const games = completed.filter(g => g.playerHero === id)
      const wins = games.filter(g => g.winner === 'player').length
      return [id, { games: games.length, wins, rate: rate(wins, games.length) }]
    })) } : {}),
    decksExcludingMirrors: Object.fromEntries(ids.map(id => [id, split(distinct, id)])),
    mirrors: Object.fromEntries(ids.map(id => [id, initiative(mirror.filter(g => g.playerHero === id))])),
    // Each key names the two lists. Wins are for the left list across both seats.
    matchups: Object.fromEntries(ids.flatMap((a, i) => ids.slice(i + 1).map(b =>
      [a + '-' + b, split(distinct.filter(g => g.playerHero === b || g.opponentHero === b), a)]))),
  }
}

// Each run snapshots a compatible set of modules before starting workers.
export async function simulate(variant, baseline, counts, firstSeed = 1, mono = false, cardAdjustments = {}) {
  const dir = mkdtempSync(join(root, '.aethra-'))
  const files = ['engine.ts', 'decks.ts', 'cards.ts', 'ai.ts']
  try {
    for (const file of files) {
      const path = 'src/game/aethra/' + file
      const old = variant === 'baseline'
      const src = old ? execFileSync('git', ['show', baseline + ':' + path], { cwd: root }) : readFileSync(join(root, path))
      writeFileSync(join(dir, file), src)
    }
    const { HEROES } = await import(pathToFileURL(join(dir, 'engine.ts')))
    const ids = HEROES.map(h => h.id)
    const jobs = ids.map(playerHero => new Promise((resolve, reject) => {
      const worker = new Worker(new URL(import.meta.url), { workerData: { dir, playerHero, counts, firstSeed, mono, cardAdjustments } })
      worker.once('message', resolve)
      worker.once('error', reject)
      worker.once('exit', code => reject(new Error('Simulação interrompida (' + code + ')')))
    }))
    const games = (await Promise.all(jobs)).flat()
    return Object.fromEntries(Object.keys(counts).map(level =>
      [level, summarize(games.filter(g => g.level === level), ids, mono)]))
  } finally {
    for (const file of files) if (existsSync(join(dir, file))) unlinkSync(join(dir, file))
    rmdirSync(dir)
  }
}

async function main() {
  const { values } = parseArgs({ options: { baseline: { type: 'string' }, save: { type: 'boolean' },
    seeds: { type: 'string', default: '100' }, 'hard-seeds': { type: 'string', default: '10' },
    start: { type: 'string', default: '1' }, output: { type: 'string' }, mono: { type: 'boolean' } } })
  const counts = { normal: Number(values.seeds), hard: Number(values['hard-seeds']) }
  for (const count of Object.values(counts)) {
    if (!Number.isSafeInteger(count) || count < 1 || count > 10000) throw Error('Use entre 1 e 10000 sementes.')
  }
  const baseline = values.baseline
  if (baseline !== undefined && !/^[0-9a-f]{40}$/.test(baseline)) throw Error('Informe o hash completo do commit local.')
  const firstSeed = Number(values.start)
  if (!Number.isSafeInteger(firstSeed) || firstSeed < 1 || firstSeed > 0xFFFFFFFF - Math.max(...Object.values(counts))) throw Error('Semente inicial inválida.')
  if (baseline && values.mono) throw Error('O ensaio mono usa apenas a versão atual.')
  const report = { baselineCommit: baseline, firstSeed, counts, maxActions, ...(values.mono ? { playerMono: true } : {}) }
  for (const variant of baseline ? ['baseline', 'current'] : ['current']) {
    report[variant] = await simulate(variant, baseline, counts, firstSeed, values.mono)
    if (Object.values(report[variant]).some(r => r.invalid || r.stalled)) process.exitCode = 1
  }
  const json = JSON.stringify(report, null, 2) + '\n'
  if (values.output) writeFileSync(values.output, json)
  else if (values.save) writeFileSync(new URL(values.mono ? './balance-aethra-phase3-mono.json' : './balance-aethra-phase3.json', import.meta.url), json)
  else process.stdout.write(json)
}

if (!isMainThread) parentPort.postMessage(await runRow(workerData))
else if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
