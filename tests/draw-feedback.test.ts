import assert from 'node:assert/strict'
import test from 'node:test'
import { applyAction, createMatch, HAND_LIMIT } from '../src/game/engine.ts'
import { drawnCards, openingDraws } from '../src/game/draw-feedback.ts'

test('a abertura distribui as mãos sem revelar cartas da IA', () => {
  const match = createMatch()
  assert.deepEqual(openingDraws(match), [
    ...[0, 1, 2, 3].map((index) => ({ side: 'player', index })),
    ...[0, 1, 2, 3].map((index) => ({ side: 'opponent', index })),
  ])
})

test('a troca de turno e a tática identificam somente cartas recebidas', () => {
  const before = createMatch()
  const end = { kind: 'end' } as const
  assert.deepEqual(drawnCards(before, applyAction(before, end), end), [{ side: 'opponent', index: 4 }])

  before.sides.player.hand = ['relay', 'scout']
  before.sides.player.energy = 2
  const cast = { kind: 'cast', hand: 0, target: null } as const
  assert.deepEqual(drawnCards(before, applyAction(before, cast), cast), [
    { side: 'player', index: 1 }, { side: 'player', index: 2 },
  ])
  const deploy = { kind: 'deploy', hand: 1, slot: 0 } as const
  assert.deepEqual(drawnCards(before, applyAction(before, deploy), deploy), [])
})

test('cartas descartadas por mão cheia e fadiga não criam destinos na mão', () => {
  const before = createMatch()
  before.sides.player.hand = ['relay', ...Array(HAND_LIMIT - 1).fill('scout')]
  before.sides.player.energy = 2
  const cast = { kind: 'cast', hand: 0, target: null } as const
  assert.deepEqual(drawnCards(before, applyAction(before, cast), cast), [{ side: 'player', index: HAND_LIMIT - 1 }])
  before.sides.player.deck = []
  assert.deepEqual(drawnCards(before, applyAction(before, cast), cast), [])
})
