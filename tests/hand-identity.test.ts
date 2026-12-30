import assert from 'node:assert/strict'
import test from 'node:test'
import { applyAction, createMatch } from '../src/game/engine.ts'
import { advanceHandIdentity, createHandIdentity, restoreHandIdentity } from '../src/hand-identity.ts'

function fixture() {
  const match = createMatch(() => .5)
  match.sides.player.hand = ['scout', 'scout', 'pulse', 'relay']
  match.sides.player.energy = match.sides.player.capacity = 4
  match.sides.player.deck = ['scout', 'scout']
  return match
}

test('a cópia restante conserva sua identidade ao jogar qualquer duplicata', () => {
  const before = fixture()
  const identity = createHandIdentity(before.sides.player.hand, 10)
  for (const [hand, ids] of [[0, [11, 12, 13]], [1, [10, 12, 13]]] as const) {
    const action = { kind: 'deploy', hand, slot: 0 } as const
    const after = applyAction(before, action)
    const next = advanceHandIdentity(identity, before, after, action)
    assert.deepEqual(next.ids, ids)
    assert.equal(next.next, 14)
  }
})

test('compras duplicadas recebem novas identidades após remover a tática', () => {
  const before = fixture()
  const identity = createHandIdentity(before.sides.player.hand, 10)
  const action = { kind: 'cast', hand: 3, target: null } as const
  const after = applyAction(before, action)
  const next = advanceHandIdentity(identity, before, after, action)
  assert.deepEqual(next.cards, ['scout', 'scout', 'pulse', 'scout', 'scout'])
  assert.deepEqual(next.ids, [10, 11, 12, 14, 15])
  assert.equal(next.next, 16)
})

test('restauração valida a mão e aceita saves anteriores sem metadados', () => {
  const cards = fixture().sides.player.hand
  const identity = createHandIdentity(cards, 20)
  assert.deepEqual(restoreHandIdentity(JSON.parse(JSON.stringify(identity)), cards), identity)
  assert.deepEqual(restoreHandIdentity(null, cards), createHandIdentity(cards))
  assert.deepEqual(restoreHandIdentity({ ...identity, ids: [20, 20, 22, 23] }, cards), createHandIdentity(cards))
  assert.deepEqual(restoreHandIdentity({ ...identity, cards: ['pulse'] }, cards), createHandIdentity(cards))
})

test('ações da IA preservam a mão e a compra no turno seguinte recebe um novo id', () => {
  const before = fixture()
  const identity = createHandIdentity(before.sides.player.hand, 10)
  const end = { kind: 'end' } as const
  const opponent = applyAction(before, end)
  assert.strictEqual(advanceHandIdentity(identity, before, opponent, end), identity)
  const player = applyAction(opponent, end)
  const next = advanceHandIdentity(identity, opponent, player, end)
  assert.deepEqual(next.ids, [10, 11, 12, 13, 14])
})
