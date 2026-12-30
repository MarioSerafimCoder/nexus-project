import test from 'node:test'
import assert from 'node:assert/strict'
import { applyAction, createMatch, legalActions } from '../src/game/aethra/engine.ts'
import { chooseAction, type Difficulty } from '../src/game/aethra/ai.ts'

function seeded(seed: number): () => number {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 0x100000000
  }
}

const levels: Difficulty[] = ['easy', 'normal', 'hard']

test('a escolha não depende das cartas ocultas nem da ordem dos baralhos', () => {
  const state = createMatch(seeded(42))
  const hidden = structuredClone(state)
  const opponent = hidden.active === 'player' ? 'opponent' : 'player'
  hidden.sides[opponent].hand.reverse()
  hidden.sides[opponent].hand.fill('F03')
  hidden.sides.player.deck.reverse()
  hidden.sides.opponent.deck.fill('F05')
  for (const level of levels) {
    assert.deepEqual(chooseAction(state, level), chooseAction(hidden, level))
  }
})

test('os três níveis concluem partidas reproduzíveis com ações legais', () => {
  for (const level of levels) {
    for (const seed of [17, 83]) {
      let state = createMatch(seeded(seed))
      let steps = 0
      while (!state.finished && steps++ < 500) {
        const action = chooseAction(state, level)
        assert.ok(legalActions(state).some(legal => JSON.stringify(legal) === JSON.stringify(action)))
        const next = applyAction(state, action)
        assert.notEqual(next, state)
        state = next
      }
      assert.ok(state.finished, `Partida ${level}/${seed} excedeu 500 ações`)
      assert.ok(state.winner === 'player' || state.winner === 'opponent')
    }
  }
})
