import assert from 'node:assert/strict'
import test from 'node:test'
import { chooseAction } from '../src/game/ai.ts'
import type { Difficulty } from '../src/game/ai.ts'
import { applyAction, createMatch, legalActions } from '../src/game/engine.ts'

test('níveis escolhem prioridades diferentes e ações legais', () => {
  const match = createMatch(() => .5)
  match.active = 'opponent'
  match.sides.opponent.hand = []
  match.sides.opponent.board[0] = { card: 'stalker', health: 1, ready: true }
  match.sides.player.board[0] = { card: 'vanguard', health: 2, ready: false }
  assert.deepEqual(chooseAction(match), chooseAction(match, 'normal'))
  assert.deepEqual(chooseAction(match, 'easy'), { kind: 'attack', slot: 0, target: { side: 'player', slot: null } })
  assert.deepEqual(chooseAction(match, 'hard'), { kind: 'attack', slot: 0, target: { side: 'player', slot: 0 } })
  for (const level of ['easy', 'normal', 'hard'] as const) {
    assert.notEqual(applyAction(match, chooseAction(match, level)), match)
  }
})

test('níveis não dependem do conteúdo de mãos ou baralhos ocultos', () => {
  const match = createMatch(() => .5)
  match.active = 'opponent'
  match.sides.opponent.hand = ['surge', 'scan']
  match.sides.opponent.energy = 4
  const changed = structuredClone(match)
  changed.sides.player.hand = ['vanguard', 'relay']
  changed.sides.player.deck = changed.sides.player.deck.map(() => 'pulse')
  changed.sides.opponent.deck = changed.sides.opponent.deck.map(() => 'weld')
  for (const level of ['easy', 'normal', 'hard'] as const) {
    assert.deepEqual(chooseAction(match, level), chooseAction(changed, level))
  }
})

test('partidas terminam com cada nível usando apenas ações legais', () => {
  const levels: Difficulty[] = ['easy', 'normal', 'hard']
  for (const level of levels) {
    for (let seed = 1; seed <= 10; seed++) {
      let random = seed
      let match = createMatch(() => { random = (Math.imul(random, 1664525) + 1013904223) >>> 0; return random / 2 ** 32 })
      for (let step = 0; step < 300 && !match.winner; step++) {
        const action = chooseAction(match, level)
        assert.ok(legalActions(match).some((legal) => JSON.stringify(legal) === JSON.stringify(action)))
        const next = applyAction(match, action)
        assert.notEqual(next, match)
        match = next
      }
      assert.ok(match.winner, `${level}, semente ${seed}`)
    }
  }
})
