import assert from 'node:assert/strict'
import test from 'node:test'
import { chooseAction } from '../src/game/ai.ts'
import { applyAction, createMatch, legalActions } from '../src/game/engine.ts'
import type { Match } from '../src/game/engine.ts'

function lethalPosition(): Match {
  const match = createMatch(() => .5)
  match.active = 'opponent'
  match.sides.opponent.hand = ['surge', 'surge']
  match.sides.opponent.energy = match.sides.opponent.capacity = 4
  match.sides.player.health = 6
  match.sides.player.board[0] = { card: 'scout', health: 2, ready: false }
  return match
}

test('a IA usa dois feitiços para vencer antes de remover uma unidade', () => {
  const initial = lethalPosition()
  const first = chooseAction(initial)
  assert.deepEqual(first, { kind: 'cast', hand: 0, target: { side: 'player', slot: null } })
  const next = applyAction(initial, first)
  const second = chooseAction(next)
  assert.equal(applyAction(next, second).winner, 'opponent')
  assert.equal(initial.sides.player.health, 6)
})

test('energia insuficiente não autoriza uma sequência ilegal', () => {
  const match = lethalPosition()
  match.sides.opponent.energy = 3
  const action = chooseAction(match)
  assert.ok(legalActions(match).some((legal) => JSON.stringify(legal) === JSON.stringify(action)))
  const next = applyAction(match, action)
  assert.equal(next.winner, null)
  assert.equal(next.sides.opponent.energy, 1)
})

test('a busca pode remover Guarda antes de um ataque letal', () => {
  const match = lethalPosition()
  match.sides.opponent.hand = ['surge']
  match.sides.opponent.energy = 2
  match.sides.opponent.board[0] = { card: 'titan', health: 4, ready: true }
  match.sides.player.board[0] = { card: 'aegis', health: 3, ready: false }
  match.sides.player.health = 5
  const first = chooseAction(match)
  assert.deepEqual(first, { kind: 'cast', hand: 0, target: { side: 'player', slot: 0 } })
  const next = applyAction(match, first)
  const second = chooseAction(next)
  assert.deepEqual(second, { kind: 'attack', slot: 0, target: { side: 'player', slot: null } })
  assert.equal(applyAction(next, second).winner, 'opponent')
})

test('a escolha de vitória independe das cartas ocultas', () => {
  const first = lethalPosition()
  const second = structuredClone(first)
  second.sides.player.hand = ['vanguard']
  second.sides.player.deck = ['pulse', 'repair']
  second.sides.opponent.deck = ['scan', 'weld']
  assert.deepEqual(chooseAction(first), chooseAction(second))
})

test('a busca considera a retaliação que elimina o atacante', () => {
  const match = lethalPosition()
  match.sides.opponent.hand = []
  match.sides.opponent.board[0] = { card: 'titan', health: 1, ready: true }
  match.sides.player.board[0] = { card: 'aegis', health: 1, ready: false }
  match.sides.player.health = 5
  const next = applyAction(match, chooseAction(match))
  assert.equal(next.sides.opponent.board[0], null)
  assert.equal(next.winner, null)
})
