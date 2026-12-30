import assert from 'node:assert/strict'
import test from 'node:test'
import { createMatch } from '../src/game/engine.ts'
import { abandonRun, beginRun, emptyLedger, finishRun, playtestCsv, rateRun, restoreLedger } from '../src/playtest.ts'

test('cada bloco cobre as quatro condições e a ordem inicial é preservada', () => {
  let ledger = { ...emptyLedger(), order: 2 }
  for (let index = 0; index < 8; index++) {
    const next = beginRun(ledger, String(index), index * 1000)
    ledger = { ...next.ledger, order: next.ledger.order! }
  }
  for (const block of [ledger.runs.slice(0, 4), ledger.runs.slice(4, 8)]) {
    assert.equal(new Set(block.map((run) => `${run.condition}-${run.first}`)).size, 4)
  }
  assert.equal(ledger.runs[0]!.status, 'abandoned')
  assert.deepEqual(restoreLedger(JSON.stringify(ledger)), ledger)
})

test('conclusão e avaliação são locais, idempotentes e exportam fadiga', () => {
  const { ledger } = beginRun({ version: 1, order: 0, runs: [] }, 'run-1', 1000)
  const match = createMatch(() => .5)
  assert.equal(finishRun(ledger, 'run-1', match, 2000), ledger)
  match.winner = 'player'
  match.sides.opponent.fatigue = 2
  const completed = finishRun(ledger, 'run-1', match, 4000)
  assert.equal(finishRun(completed, 'run-1', match, 5000), completed)
  assert.equal(rateRun(completed, 'run-1', 6), completed)
  const rated = rateRun(completed, 'run-1', 4)
  assert.deepEqual(rated.runs[0]!.fatigue, { player: 0, opponent: 2 })
  assert.match(playtestCsv(rated), /"current","player","completed","player"/)
  assert.match(playtestCsv(rated), /"3","0","2","4"$/)
  assert.equal(abandonRun(rated, 6000), rated)
})

test('armazenamento ausente ou inválido não impede iniciar um ensaio', () => {
  assert.deepEqual(restoreLedger('{'), emptyLedger())
  assert.deepEqual(restoreLedger('{"version":2,"runs":[]}'), emptyLedger())
  assert.deepEqual(restoreLedger('{"version":1,"order":99,"runs":[null]}'), emptyLedger())
})
