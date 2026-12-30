import test from 'node:test'
import assert from 'node:assert/strict'
import { compareDemand, syntheticDemand } from '../scripts/aethra-experiments/reserve-demand.mjs'
import { seededRandom } from '../scripts/aethra-experiments/opening.mjs'

test('demanda pareada é reproduzível e não cria Ekhon', () => {
  const config = { spellRate: .35, trials: 500, seed: 77, turns: 6 }
  const result = compareDemand(config)
  assert.deepEqual(result, compareDemand(config))
  assert.equal(Object.values(result.outcomes).reduce((a, b) => a + b, 0), 500)
  for (const run of [result.without, result.withReserve]) {
    assert.ok(Math.abs(run.paid + run.discarded + run.reserve - 21) < 1e-10)
  }
})

test('Reserva não melhora acesso se não existem Feitiços', () => {
  const result = compareDemand({ spellRate: 0, trials: 500, seed: 9 })
  assert.equal(result.without.played, result.withReserve.played)
  assert.equal(result.outcomes.equal, 500)
  assert.ok(syntheticDemand(seededRandom(1), 1).flat().every(action => action.type === 'spell'))
})
