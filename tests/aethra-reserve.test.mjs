import test from 'node:test'
import assert from 'node:assert/strict'
import { pay, storeAtEnd, replay, timingExamples, runDemand, pairedDemandExample } from '../scripts/aethra-experiments/reserve.mjs'

test('fim do turno transfere até o limite sem criar Ekhon', () => {
  for (let energy = 0; energy <= 10; energy++) {
    for (let reserve = 0; reserve <= 2; reserve++) {
      const original = { energy, reserve }
      const end = storeAtEnd(original)
      assert.equal(end.energy, 0)
      assert.equal(end.transferred, Math.min(energy, 2 - reserve))
      assert.equal(end.reserve + end.discarded, energy + reserve)
      assert.ok(end.reserve <= 2 && end.discarded >= 0)
      assert.deepEqual(original, { energy, reserve })
    }
  }
})

test('pagamentos legais conservam recursos e apenas Feitiços usam Reserva', () => {
  for (let energy = 0; energy <= 10; energy++) {
    for (let reserve = 0; reserve <= 2; reserve++) {
      for (let cost = 1; cost <= 10; cost++) {
        for (const type of ['spell', 'unit', 'weapon', 'scenario']) {
          for (let reserveSpent = 0; reserveSpent <= 2; reserveSpent++) {
            const state = { energy, reserve }
            const result = pay(state, { type, cost, reserveSpent })
            const valid = reserveSpent <= reserve && reserveSpent <= cost &&
              (type === 'spell' || reserveSpent === 0) && cost - reserveSpent <= energy
            assert.equal(result !== null, valid)
            if (result) {
              assert.equal(result.energy + result.reserve + result.paid, energy + reserve)
              assert.equal(result.energySpent + result.reserveSpent, cost)
              assert.ok(result.energy >= 0 && result.reserve >= 0)
            }
            assert.deepEqual(state, { energy, reserve })
          }
        }
      }
    }
  }
})

test('divisão explícita, custo efetivo e entradas inválidas', () => {
  assert.deepEqual(pay({ energy: 1, reserve: 2 }, { type: 'spell', cost: 2, reserveSpent: 1 }),
    { energy: 0, reserve: 1, energySpent: 1, reserveSpent: 1, paid: 2 })
  assert.equal(pay({ energy: 0, reserve: 2 }, { type: 'unit', cost: 1, reserveSpent: 1 }), null)
  assert.equal(pay({ energy: 0, reserve: 2 }, { type: 'spell', cost: 2 }), null)
  assert.equal(pay({ energy: 1, reserve: 2 }, { type: 'spell', cost: 1, reserveSpent: 2 }), null)
  for (const cost of [0, -1, 1.5, NaN, Infinity, 11]) {
    assert.equal(pay({ energy: 10, reserve: 2 }, { type: 'spell', cost }), null)
  }
  for (const reserveSpent of [-1, 0.5, 3, NaN]) {
    assert.equal(pay({ energy: 10, reserve: 2 }, { type: 'spell', cost: 2, reserveSpent }), null)
  }
  assert.equal(pay({ energy: 2, reserve: 0 }, { type: 'unknown', cost: 1 }), null)
  assert.throws(() => storeAtEnd({ energy: -1, reserve: 0 }), RangeError)
  assert.throws(() => storeAtEnd({ energy: 1, reserve: 3 }), RangeError)
  assert.throws(() => storeAtEnd({ energy: 1, reserve: 1 }, 0), RangeError)
  assert.throws(() => pay({ energy: 11, reserve: 0 }, { type: 'spell', cost: 1 }), RangeError)
})

test('Reserva persiste, satura e não paga Lacaios', () => {
  const log = replay([[], [], [{ type: 'unit', cost: 3 }]])
  assert.deepEqual(log.map(t => [t.transferred, t.discarded, t.reserve]),
    [[1, 0, 1], [1, 1, 2], [0, 0, 2]])
  assert.throws(() => replay([[], [{ type: 'unit', cost: 3, reserveSpent: 1 }]]),
    /Pagamento inválido no turno 2/)
  assert.deepEqual(storeAtEnd({ energy: 3, reserve: 0 }, 0),
    { energy: 0, reserve: 0, transferred: 0, discarded: 3 })
})

test('comparação de timing usa cartas do piloto e explicita a troca de tempo', () => {
  const { tempo, guardarEUsar, guardarSemFeitico } = timingExamples()
  const count = log => log.reduce((sum, turn) => sum + turn.payments.length, 0)
  const paid = log => log.flatMap(turn => turn.payments).reduce((sum, payment) => sum + payment.paid, 0)
  assert.deepEqual([count(tempo), count(guardarEUsar), count(guardarSemFeitico)], [3, 3, 2])
  assert.deepEqual([paid(tempo), paid(guardarEUsar), paid(guardarSemFeitico)], [6, 6, 5])
  assert.equal(guardarEUsar[0].reserve, 1)
  assert.equal(guardarEUsar[1].payments[0].reserveSpent, 1)
  assert.equal(guardarSemFeitico[2].reserve, 1)
})

test('mesma demanda sintética com e sem Reserva mede janelas e desperdício', () => {
  const { demand, withoutReserve: a, withReserve: b } = pairedDemandExample()
  assert.deepEqual([a.played, b.played], [2, 3])
  assert.deepEqual([a.missed, b.missed], [2, 1])
  assert.deepEqual([a.paid, b.paid], [5, 6])
  assert.deepEqual([a.discarded, b.discarded], [1, 0])
  assert.deepEqual([a.turnsWithoutPlay, b.turnsWithoutPlay], [1, 1])
  for (const result of [a, b]) {
    const supplied = result.turns.reduce((sum, turn) => sum + turn.capacity, 0)
    assert.equal(supplied, result.paid + result.discarded + result.reserve)
  }
  assert.throws(() => runDemand([], 3), RangeError)
})
