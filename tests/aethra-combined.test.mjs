import test from 'node:test'
import assert from 'node:assert/strict'
import { seededRandom } from '../scripts/aethra-experiments/opening.mjs'
import { pay as payWear } from '../scripts/aethra-experiments/wear.mjs'
import {
  pilotDeck, validatePilotDeck, shuffleDeck, dealPilot, runCombined, compareCombined,
} from '../scripts/aethra-experiments/combined.mjs'

test('abertura garantida usa uma carta do deck e mantém as 16 cópias', () => {
  const random = seededRandom(813)
  for (let i = 0; i < 2000; i++) {
    const shuffled = shuffleDeck(pilotDeck, random)
    const before = [...shuffled]
    const { hand, deck } = dealPilot(shuffled)
    assert.ok(hand.includes('L06'))
    assert.equal(hand.length, 4)
    assert.equal(deck.length, 12)
    assert.deepEqual([...hand, ...deck].sort(), [...pilotDeck].sort())
    assert.deepEqual(shuffled, before)
  }
  assert.throws(() => validatePilotDeck(pilotDeck.map(id => id === 'L06' ? 'L07' : id)), RangeError)
})

test('limiar 5 bloqueia custo letal, inclusive quando pago com Reserva', () => {
  const state = Object.freeze({ health: 1, energy: 0, reserve: 2, wear: 4 })
  const blocked = payWear(state, { cost: 1, fromReserve: 1, spell: true }, 5)
  assert.equal(blocked.reason, 'lethal-wear')
  assert.equal(blocked.state, state)
  assert.deepEqual(payWear({ ...state, health: 2 }, { cost: 1, fromReserve: 1, spell: true }, 5).state,
    { health: 1, energy: 0, reserve: 1, wear: 0 })
  assert.equal(payWear({ ...state, energy: 4 }, { cost: 6, fromReserve: 2, spell: true }, 5).reason, 'lethal-wear')
})

test('ensaios combinados conservam Ekhon e contabilizam desgaste', () => {
  const random = seededRandom(52)
  for (let i = 0; i < 100; i++) {
    const deck = shuffleDeck(pilotDeck, random)
    for (const threshold of [4, 5]) {
      const result = runCombined(deck, { threshold })
      assert.equal(result.openingStarter, true)
      assert.equal(result.firstTurnPlayed, true)
      assert.equal(result.paid + result.discarded + result.reserve, 55)
      assert.equal((18 - result.health) * threshold + result.wear, result.paid)
      assert.ok(result.reserve >= 0 && result.reserve <= 2)
      assert.ok(result.reserveSpent <= result.paid)
      assert.ok(result.log.every(turn => turn.reserve <= 2 && turn.wear < threshold))
    }
  }
})

test('comparação pareada é reproduzível e diferencia abertura livre', () => {
  const first = compareCombined(100, 41)
  assert.deepEqual(first, compareCombined(100, 41))
  assert.equal(first.variants.limiar5Garantido.openingStarter, 1)
  assert.ok(first.variants.limiar5Livre.openingStarter < 1)
  assert.ok(first.variants.limiar5Garantido.health >= first.variants.limiar4Garantido.health)
})
