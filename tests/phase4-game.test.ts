import assert from 'node:assert/strict'
import test from 'node:test'
import { applyAction, createMatch } from '../src/game/engine.ts'
import type { Side } from '../src/game/cards.ts'
import type { Match } from '../src/game/engine.ts'

test('o modo padrão preserva o início e o formato de partidas antigas', () => {
  const match = createMatch(() => 0.5)
  assert.equal(match.active, 'player')
  assert.equal(match.first, undefined)
  assert.equal(match.openingBonus, undefined)
  assert.equal(match.sides.player.energy, 1)
  assert.equal(match.sides.opponent.energy, 0)
  assert.equal(match.sides.player.hand.length, 4)
  assert.equal(match.sides.opponent.hand.length, 4)
  const next = applyAction(match, { kind: 'end' })
  assert.equal(next.sides.opponent.hand.length, 5)
  assert.equal(next.turn, 1)
})

for (const first of ['player', 'opponent'] as const satisfies readonly Side[]) {
  const second = first === 'player' ? 'opponent' : 'player'
  test(`o bônus de compra é aplicado uma única vez ao segundo lado (${second})`, () => {
    const match = createMatch(() => 0.5, { first, openingBonus: 'second-card' })
    assert.equal(match.active, first)
    assert.equal(match.sides[first].energy, 1)
    assert.equal(match.sides[second].energy, 0)
    assert.equal(match.sides[second].hand.length, 4)
    const expected = match.sides[second].deck.slice(0, 2)
    // A restauração antes do primeiro turno também preserva o bônus pendente.
    const restored: Match = JSON.parse(JSON.stringify(match))
    const next = applyAction(restored, { kind: 'end' })
    assert.equal(next.active, second)
    assert.equal(next.turn, 1)
    assert.deepEqual(next.sides[second].hand.slice(-2), expected)
    assert.equal(next.sides[second].hand.length, 6)
    assert.equal(next.sides[second].energy, 1)
    assert.equal(next.openingBonus, undefined)
    const third = applyAction(next, { kind: 'end' })
    assert.equal(third.active, first)
    assert.equal(third.turn, 2)
    const fourth = applyAction(third, { kind: 'end' })
    assert.equal(fourth.sides[second].hand.length, 7)
    assert.equal(fourth.sides[second].capacity, 2)
    assert.equal(match.sides[second].hand.length, 4)
  })
}

test('a IA pode começar sem bônus experimental', () => {
  const match = createMatch(() => 0.25, { first: 'opponent' })
  assert.equal(match.active, 'opponent')
  assert.equal(match.sides.opponent.energy, 1)
  const next = applyAction(match, { kind: 'end' })
  assert.equal(next.active, 'player')
  assert.equal(next.turn, 1)
  assert.equal(next.sides.player.hand.length, 5)
  assert.equal(applyAction(next, { kind: 'end' }).turn, 2)
})
