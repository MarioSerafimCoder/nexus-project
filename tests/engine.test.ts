import assert from 'node:assert/strict'
import test from 'node:test'
import { chooseAction } from '../src/game/ai.ts'
import { applyAction, CORE_HEALTH, createMatch, legalActions } from '../src/game/engine.ts'
import type { Action, Match } from '../src/game/engine.ts'

const end: Action = { kind: 'end' }
const endRound = (state: Match) => applyAction(applyAction(state, end), end)

test('turnos, compra, custos, posições e ataques respeitam as regras', () => {
  const initial = createMatch(() => 0.5)
  const deploy: Action = { kind: 'deploy', hand: 0, slot: 2 }
  const attack: Action = { kind: 'attack', slot: 2, target: { side: 'opponent', slot: null } }
  const deployed = applyAction(initial, deploy)
  assert.equal(initial.sides.player.energy, 1)
  assert.equal(deployed.sides.player.energy, 0)
  assert.equal(deployed.sides.player.hand.length, 3)
  assert.equal(deployed.sides.player.board[2]?.card, 'scout')
  assert.equal(deployed.sides.player.board[2]?.summoning, true)
  assert.strictEqual(applyAction(deployed, attack), deployed)
  assert.strictEqual(applyAction(deployed, deploy), deployed)

  const ready = endRound(deployed)
  assert.equal(ready.sides.player.board[2]?.summoning, false)
  assert.equal(ready.turn, 2)
  assert.equal(ready.sides.player.energy, 2)
  assert.equal(ready.sides.player.hand.length, 4)
  const attacked = applyAction(ready, attack)
  assert.equal(attacked.sides.opponent.health, CORE_HEALTH - 2)
  assert.strictEqual(applyAction(attacked, attack), attacked)
})

test('guarda, retaliação, dano e cura validam alvos', () => {
  const initial = createMatch()
  initial.sides.player.energy = 3
  initial.sides.player.hand = ['pulse', 'repair']
  initial.sides.player.board[0] = { card: 'scout', health: 2, ready: true }
  initial.sides.opponent.board[1] = { card: 'forge', health: 3, ready: false }
  const enemyCore = { side: 'opponent', slot: null } as const
  const ownCore = { side: 'player', slot: null } as const

  assert.strictEqual(applyAction(initial, { kind: 'attack', slot: 0, target: enemyCore }), initial)
  const trade = applyAction(initial, { kind: 'attack', slot: 0, target: { side: 'opponent', slot: 1 } })
  assert.equal(trade.sides.player.board[0], null)
  assert.equal(trade.sides.opponent.board[1]?.health, 1)
  assert.strictEqual(applyAction(initial, { kind: 'cast', hand: 0, target: ownCore }), initial)
  assert.strictEqual(applyAction(initial, { kind: 'cast', hand: 1, target: ownCore }), initial)
  const pulse = applyAction(initial, { kind: 'cast', hand: 0, target: enemyCore })
  assert.equal(pulse.sides.opponent.health, CORE_HEALTH - 3)
  pulse.sides.player.health = CORE_HEALTH - 1
  assert.equal(applyAction(pulse, { kind: 'cast', hand: 0, target: ownCore }).sides.player.health, CORE_HEALTH)
})

test('mão cheia e fadiga resolvem compras sem exceder limites', () => {
  const initial = createMatch()
  initial.sides.player.energy = 2
  initial.sides.player.deck = ['scout']
  initial.sides.player.health = 1
  initial.sides.player.hand = ['relay', 'scout', 'scout', 'aegis', 'pulse', 'pulse', 'repair']
  const resolved = applyAction(initial, { kind: 'cast', hand: 0, target: null })
  assert.equal(resolved.sides.player.hand.length, 7)
  assert.equal(resolved.sides.player.fatigue, 1)
  assert.equal(resolved.winner, 'opponent')

  initial.sides.opponent.hand = Array(7).fill('stalker')
  const full = applyAction(initial, end)
  assert.equal(full.sides.opponent.hand.length, 7)
  assert.equal(full.sides.opponent.deck.length, initial.sides.opponent.deck.length - 1)
})

function seeded(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2 ** 32
  }
}

test('partidas completas produzem vitória e derrota contra a IA', () => {
  const winners = new Set()
  for (let seed = 1; seed <= 16; seed++) {
    let match = createMatch(seeded(seed))
    for (let step = 0; step < 200 && !match.winner; step++) {
      const action = match.active === 'player' && seed % 2 === 0 ? end : chooseAction(match)
      assert.ok(legalActions(match).some((legal) => JSON.stringify(legal) === JSON.stringify(action)))
      const next = applyAction(match, action)
      assert.notStrictEqual(next, match)
      match = next
      for (const pilot of Object.values(match.sides)) {
        assert.ok(pilot.energy >= 0 && pilot.energy <= pilot.capacity && pilot.capacity <= 7)
      }
    }
    assert.ok(match.winner)
    assert.equal(legalActions(match).length, 0)
    assert.strictEqual(applyAction(match, end), match)
    winners.add(match.winner)
  }
  assert.deepEqual([...winners].sort(), ['opponent', 'player'])
})
