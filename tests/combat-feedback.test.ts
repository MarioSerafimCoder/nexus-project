import assert from 'node:assert/strict'
import test from 'node:test'
import { combatFeedback } from '../src/game/combat-feedback.ts'
import { applyAction, CORE_HEALTH, createMatch } from '../src/game/engine.ts'
import type { Action } from '../src/game/engine.ts'

test('combat feedback captures effective damage and both units in a double KO', () => {
  const before = createMatch()
  before.sides.player.board[0] = { card: 'scout', health: 2, ready: true }
  before.sides.opponent.board[1] = { card: 'forge', health: 1, ready: false }
  const action: Action = { kind: 'attack', slot: 0, target: { side: 'opponent', slot: 1 } }

  assert.deepEqual(combatFeedback(before, applyAction(before, action), action), {
    source: { side: 'player', slot: 0 },
    kind: 'attack',
    impacts: [
      { target: { side: 'opponent', slot: 1 }, kind: 'damage', amount: 1, defeated: true, art: 4 },
      { target: { side: 'player', slot: 0 }, kind: 'damage', amount: 2, defeated: true, art: 0 },
    ],
  })
})

test('combat feedback reports effective healing and ignores rejected actions', () => {
  const before = createMatch()
  before.sides.player.hand = ['repair']
  const action: Action = { kind: 'cast', hand: 0, target: { side: 'player', slot: null } }
  assert.equal(combatFeedback(before, applyAction(before, action), action), null)

  before.sides.player.health = CORE_HEALTH - 1
  assert.deepEqual(combatFeedback(before, applyAction(before, action), action), {
    source: null,
    kind: 'cast',
    impacts: [{ target: { side: 'player', slot: null }, kind: 'heal', amount: 1, defeated: false }],
  })
})

test('combat feedback includes deployment and fatigue but ignores ordinary turn changes', () => {
  const before = createMatch()
  const deploy: Action = { kind: 'deploy', hand: 0, slot: 2 }
  const end: Action = { kind: 'end' }
  assert.deepEqual(combatFeedback(before, applyAction(before, deploy), deploy), {
    source: null,
    kind: 'deploy',
    impacts: [{ target: { side: 'player', slot: 2 }, kind: 'deploy', amount: 0, defeated: false, art: 0 }],
  })
  assert.equal(combatFeedback(before, applyAction(before, end), end), null)

  before.sides.opponent.deck = []
  before.sides.opponent.health = 1
  assert.deepEqual(combatFeedback(before, applyAction(before, end), end), {
    source: null,
    kind: 'end',
    impacts: [{ target: { side: 'opponent', slot: null }, kind: 'damage', amount: 1, defeated: true }],
  })
})

test('combat feedback ignores ordinary card draws but reports fatigue from a draw tactic', () => {
  const before = createMatch()
  before.sides.player.hand = ['relay']
  before.sides.player.energy = 2
  const action: Action = { kind: 'cast', hand: 0, target: null }
  assert.equal(combatFeedback(before, applyAction(before, action), action), null)

  before.sides.player.deck = ['scout']
  assert.deepEqual(combatFeedback(before, applyAction(before, action), action), {
    source: null,
    kind: 'cast',
    impacts: [{ target: { side: 'player', slot: null }, kind: 'damage', amount: 1, defeated: false }],
  })
})
