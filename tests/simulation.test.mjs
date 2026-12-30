import assert from 'node:assert/strict'
import test from 'node:test'
import { simulationMatch, simulate } from '../scripts/simulate.mjs'

test('sementes e iniciativa são reproduzíveis', () => {
  const first = simulationMatch(42, 'opponent')
  assert.deepEqual(first, simulationMatch(42, 'opponent'))
  assert.equal(first.active, 'opponent')
  assert.equal(first.sides.opponent.energy, 1)
  assert.equal(first.sides.player.energy, 0)
  assert.deepEqual(simulate({ seeds: 2, mirror: true }), simulate({ seeds: 2, mirror: true }))
})

test('simulação distingue ações inválidas de limite de ações', () => {
  const invalid = simulate({ seeds: 1 }, () => ({ kind: 'attack', slot: 99, target: { side: 'player', slot: null } }))
  assert.equal(invalid.byStart.reduce((sum, side) => sum + side.invalid, 0), 2)
  const limited = simulate({ seeds: 1, maxActions: 1 }, () => ({ kind: 'end' }))
  assert.equal(limited.byStart.reduce((sum, side) => sum + side.stalled, 0), 2)
  assert.equal(limited.firstWinRate, null)
})

test('bônus de energia é temporário e compra extra ocorre uma vez no ensaio', () => {
  for (const variant of ['second-energy', 'second-card']) {
    const seen = []
    simulate({ seeds: 1, maxActions: 3, variant }, (match) => {
      seen.push({ active: match.active, energy: match.sides[match.active].energy, hand: match.sides[match.active].hand.length, opponentCapacity: match.sides.opponent.capacity })
      return { kind: 'end' }
    })
    assert.equal(seen[1].energy, variant === 'second-energy' ? 2 : 1)
    assert.equal(seen[1].hand, variant === 'second-card' ? 6 : 5)
    assert.equal(seen[2].opponentCapacity, 1)
  }
})
