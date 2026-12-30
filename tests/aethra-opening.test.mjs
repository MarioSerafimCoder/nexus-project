import test from 'node:test'
import assert from 'node:assert/strict'
import { dealOpening, seededRandom, simulateOpening, starterProbability } from '../scripts/aethra-experiments/opening.mjs'

test('probabilidades exatas de abertura sem reposição', () => {
  assert.equal(starterProbability(16, 1, 5), 5 / 16)
  assert.ok(Math.abs(starterProbability(16, 2, 5) - 13 / 24) < 1e-12)
  assert.equal(starterProbability(16, 0, 5), 0)
  assert.equal(starterProbability(16, 16, 5), 1)
  assert.throws(() => starterProbability(16, 17, 5), RangeError)
})

test('garantia de abertura inclui uma unidade e não excede a mão', () => {
  const random = seededRandom(17)
  for (let i = 0; i < 1000; i++) {
    const hand = dealOpening({ copies: 2, guaranteed: true }, random)
    assert.equal(hand.playable, true)
    assert.ok(hand.starters >= 1 && hand.starters <= 2)
  }
  assert.throws(() => dealOpening({ copies: 0, guaranteed: true }, random), RangeError)
})

test('simulação é reproduzível e aproxima a probabilidade exata', () => {
  const result = simulateOpening({ copies: 2 }, 50000, 1234)
  assert.deepEqual(result, simulateOpening({ copies: 2 }, 50000, 1234))
  assert.ok(Math.abs(result.observed.first - result.exact.first) < .01)
  assert.ok(Math.abs(result.observed.second - result.exact.second) < .01)
  const outcomes = result.observed
  assert.ok(Math.abs(outcomes.both + outcomes.firstOnly + outcomes.secondOnly + outcomes.neither - 1) < 1e-12)
})

test('compras iniciais diferentes mudam a chance, garantia elimina a falta de unidade', () => {
  const result = simulateOpening({ copies: 2, firstDraw: false, secondDraw: true }, 1000, 42)
  assert.ok(result.exact.first < result.exact.second)
  const guaranteed = simulateOpening({ copies: 4, guaranteed: true }, 1000, 42)
  assert.equal(guaranteed.observed.neither, 0)
  assert.equal(guaranteed.observed.both, 1)
})
