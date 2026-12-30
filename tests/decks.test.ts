import assert from 'node:assert/strict'
import test from 'node:test'
import { DECKS } from '../src/game/cards.ts'
import { DECK_SIZE, MAX_COPIES, defaultPlayerDeck, validateDeck } from '../src/game/decks.ts'
import { createMatch } from '../src/game/engine.ts'

test('o deck padrão é válido e a cópia pode ser editada sem alterar o catálogo', () => {
  const deck = defaultPlayerDeck()
  assert.equal(deck.length, DECK_SIZE)
  assert.equal(validateDeck(deck), null)
  deck[0] = 'stalker'
  assert.equal(DECKS.player[0], 'scout')
})

test('a validação exige tamanho, cartas conhecidas, limite de cópias e unidade inicial', () => {
  assert.match(validateDeck(['scout'])!, /16/)
  const unknown = defaultPlayerDeck()
  unknown[0] = '__proto__'
  assert.match(validateDeck(unknown)!, /desconhecida/)
  const copies = defaultPlayerDeck()
  copies[4] = 'scout'
  assert.match(validateDeck(copies)!, new RegExp(String(MAX_COPIES)))
  const noStarter = ['aegis', 'vanguard', 'pulse', 'repair'].flatMap((id) => Array<string>(4).fill(id))
  assert.match(validateDeck(noStarter)!, /unidade de custo 1/)
})

test('o motor aceita cartas de ambas as facções e garante a unidade inicial', () => {
  const deck = defaultPlayerDeck().map((id) => id === 'scout' ? 'stalker' : id)
  const match = createMatch(() => .5, { playerDeck: deck })
  const cards = [...match.sides.player.hand, ...match.sides.player.deck]
  assert.equal(match.sides.player.hand[0], 'stalker')
  assert.deepEqual(cards.sort(), [...deck].sort())
  const standard = createMatch(() => .5)
  assert.deepEqual(match.sides.opponent, standard.sides.opponent)
  assert.deepEqual(createMatch(() => .5, { playerDeck: defaultPlayerDeck() }), standard)
})

test('o motor rejeita decks inválidos antes de consumir aleatoriedade', () => {
  let calls = 0
  assert.throws(() => createMatch(() => { calls++; return .5 }, { playerDeck: [] }), /16 cartas/)
  assert.equal(calls, 0)
})
