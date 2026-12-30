import test from 'node:test'
import assert from 'node:assert/strict'
import { pay, simulateWear, wearReport } from '../scripts/aethra-experiments/wear.mjs'

test('desgaste usa o pagamento total e preserva o resto entre ações', () => {
  const before = Object.freeze({ health: 18, energy: 3, reserve: 2, wear: 3 })
  const result = pay(before, { cost: 2, fromReserve: 1, spell: true })
  assert.deepEqual(result, {
    ok: true, healthLost: 1,
    state: { health: 17, energy: 2, reserve: 1, wear: 1 },
  })
  assert.deepEqual(before, { health: 18, energy: 3, reserve: 2, wear: 3 })
  const next = pay(result.state, { cost: 3, fromReserve: 1, spell: true })
  assert.deepEqual(next.state, { health: 16, energy: 0, reserve: 0, wear: 0 })
})

test('pagamento letal é rejeitado antes do efeito e não modifica o estado', () => {
  const state = Object.freeze({ health: 1, energy: 2, reserve: 2, wear: 3 })
  const result = pay(state, { cost: 1, fromReserve: 1, spell: true })
  assert.equal(result.ok, false)
  assert.equal(result.reason, 'lethal-wear')
  assert.equal(result.state, state)
  assert.equal(pay(state, { cost: 0 }).ok, true)
  assert.equal(pay(state, { cost: 1 }, 5).ok, true)
})

test('somente feitiços podem usar Reserva e não há saldo negativo', () => {
  const state = Object.freeze({ health: 18, energy: 1, reserve: 2, wear: 0 })
  assert.equal(pay(state, { cost: 2, fromReserve: 1 }).reason, 'invalid-payment')
  assert.equal(pay(state, { cost: 3, fromReserve: 3, spell: true }).reason, 'insufficient-reserve')
  assert.equal(pay(state, { cost: 2 }).reason, 'insufficient-energy')
  assert.equal(pay(state, { cost: 1, fromReserve: 2, spell: true }).reason, 'invalid-payment')
  assert.deepEqual(pay(state, { cost: 3, fromReserve: 2, spell: true }).state,
    { health: 18, energy: 0, reserve: 0, wear: 3 })
})

test('invariantes de pagamento em todos os estados pequenos do piloto', () => {
  for (const threshold of [4, 5]) {
    for (let health = 1; health <= 18; health++) {
      for (let wear = 0; wear < threshold; wear++) {
        for (let energy = 0; energy <= 10; energy++) {
          for (let reserve = 0; reserve <= 2; reserve++) {
            const state = Object.freeze({ health, energy, reserve, wear })
            for (let cost = 0; cost <= 12; cost++) {
              for (let fromReserve = 0; fromReserve <= 3; fromReserve++) {
                for (const spell of [false, true]) {
                  const result = pay(state, { cost, fromReserve, spell }, threshold)
                  const loss = Math.floor((wear + cost) / threshold)
                  const valid = fromReserve <= cost && fromReserve <= reserve &&
                    (spell || fromReserve === 0) && cost - fromReserve <= energy && loss < health
                  assert.equal(result.ok, valid)
                  if (!valid) {
                    assert.equal(result.state, state)
                    continue
                  }
                  assert.equal(result.state.health, health - loss)
                  assert.equal(result.state.energy, energy - cost + fromReserve)
                  assert.equal(result.state.reserve, reserve - fromReserve)
                  assert.equal(result.state.wear, (wear + cost) % threshold)
                  assert.equal((health - result.state.health) * threshold + result.state.wear, wear + cost)
                }
              }
            }
          }
        }
      }
    }
  }
})

test('políticas determinísticas comparam os limiares sem combate ou cura', () => {
  const report = wearReport()
  const [four, five] = report.full
  assert.equal(four.paid, 55)
  assert.equal(four.finalHealth, 5)
  assert.equal(four.remainder, 3)
  assert.equal(five.paid, 55)
  assert.equal(five.finalHealth, 7)
  assert.equal(five.remainder, 0)
  assert.equal(four.blockedTurns, 0)
  assert.equal(five.blockedTurns, 0)
  for (const policy of Object.values(report)) {
    for (const run of policy) {
      assert.equal((run.initialHealth - run.finalHealth) * run.threshold + run.remainder, run.paid)
    }
  }
})

test('pagamentos bloqueados preservam o resto e não consomem energia', () => {
  const run = simulateWear({ costs: ['capacity', 'capacity', 'capacity', 1], health: 1 })
  assert.deepEqual(run.turns.map(({ paid, blocked }) => [paid, blocked]), [
    [1, null], [2, null], [0, 'lethal-wear'], [0, 'lethal-wear'],
  ])
  assert.equal(run.finalHealth, 1)
  assert.equal(run.remainder, 3)
  assert.equal(run.blockedTurns, 2)
})

test('estados e limiares inválidos são rejeitados como erro de configuração', () => {
  const state = { health: 18, energy: 1, reserve: 0, wear: 0 }
  assert.throws(() => pay(state, { cost: 1 }, 0), RangeError)
  assert.throws(() => pay({ ...state, wear: 4 }, { cost: 1 }), RangeError)
  assert.throws(() => pay({ ...state, reserve: 3 }, { cost: 1 }), RangeError)
  assert.throws(() => pay({ ...state, health: 0 }, { cost: 1 }), RangeError)
  assert.equal(pay(state, { cost: -1 }).reason, 'invalid-payment')
  assert.equal(pay(state, { cost: 1.5 }).reason, 'invalid-payment')
})
