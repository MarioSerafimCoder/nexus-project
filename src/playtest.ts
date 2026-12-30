import type { Match } from './game/engine.ts'
import type { Side } from './game/cards.ts'

export const PLAYTEST_SAVE = 'nexus-playtest-v1'
export type Condition = 'current' | 'second-card'
export type PlaytestRun = {
  id: string; condition: Condition; first: Side; started: number
  status: 'running' | 'completed' | 'abandoned'; ended?: number
  winner?: Side; turn?: number; fatigue?: Record<Side, number>; rating?: number
}
export type Ledger = { version: 1; order?: number; runs: PlaytestRun[] }

export function emptyLedger(): Ledger { return { version: 1, runs: [] } }

export function restoreLedger(raw: string | null): Ledger {
  try {
    const data = JSON.parse(raw ?? 'null') as Ledger | null
    if (data?.version !== 1 || !Array.isArray(data.runs)) return emptyLedger()
    const order = Number.isInteger(data.order) && data.order! >= 0 && data.order! < 4 ? data.order : undefined
    return { version: 1, ...(order === undefined ? {} : { order }), runs: data.runs.filter((run) => run && typeof run.id === 'string' &&
      ['current', 'second-card'].includes(run.condition) && ['player', 'opponent'].includes(run.first) &&
      ['running', 'completed', 'abandoned'].includes(run.status) && Number.isFinite(run.started)) }
  } catch { return emptyLedger() }
}

export function abandonRun(ledger: Ledger, now: number): Ledger {
  if (!ledger.runs.some((run) => run.status === 'running')) return ledger
  return { ...ledger, runs: ledger.runs.map((run) => run.status === 'running' ? { ...run, status: 'abandoned', ended: now } : run) }
}

export function beginRun(ledger: Ledger, id: string, now: number): { ledger: Ledger; run: PlaytestRun } {
  const previous = abandonRun(ledger, now)
  // Randomize the initial order per browser and rotate subsequent blocks.
  const conditions: [Condition, Side][] = [['current', 'player'], ['second-card', 'opponent'], ['second-card', 'player'], ['current', 'opponent']]
  const order = previous.order ?? (previous.runs.length ? 0 : Math.floor(Math.random() * conditions.length))
  const index = previous.runs.length
  const [condition, first] = conditions[(order + index % 4 + Math.floor(index / 4)) % 4]!
  const run: PlaytestRun = { id, condition, first, started: now, status: 'running' }
  return { ledger: { ...previous, order, runs: [...previous.runs, run] }, run }
}

export function finishRun(ledger: Ledger, id: string, match: Match, now: number): Ledger {
  if (!match.winner || !ledger.runs.some((run) => run.id === id && run.status === 'running')) return ledger
  return { ...ledger, runs: ledger.runs.map((run) => run.id === id && run.status === 'running'
    ? { ...run, status: 'completed', winner: match.winner!, turn: match.turn, ended: now,
      fatigue: { player: match.sides.player.fatigue, opponent: match.sides.opponent.fatigue } } : run) }
}

export function rateRun(ledger: Ledger, id: string, rating: number): Ledger {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return ledger
  return { ...ledger, runs: ledger.runs.map((run) => run.id === id && run.status === 'completed' ? { ...run, rating } : run) }
}

export function playtestCsv(ledger: Ledger): string {
  const rows = [['id', 'sequencia', 'ordem_inicial', 'condicao', 'primeiro', 'estado', 'vencedor', 'rodada', 'duracao_segundos', 'fadiga_jogador', 'fadiga_ia', 'justica_1_a_5']]
  for (const [index, run] of ledger.runs.entries()) rows.push([run.id, String(index + 1), String(ledger.order ?? ''), run.condition, run.first, run.status, run.winner ?? '',
    String(run.turn ?? ''), run.ended === undefined ? '' : String(Math.max(0, Math.round((run.ended - run.started) / 1000))),
    String(run.fatigue?.player ?? ''), String(run.fatigue?.opponent ?? ''), String(run.rating ?? '')])
  return rows.map((row) => row.map((value) => `"${value.replaceAll('"', '""')}"`).join(',')).join('\r\n')
}
