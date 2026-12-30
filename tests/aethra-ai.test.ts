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

function duel() {
  const state = createMatch(seeded(17), { first: 'player' })
  state.sides.player.hand = []
  return state
}

test('IA usa Reserva para remover ameaça sem comprometer o Ekhon do próximo Lacaio', () => {
  const state = duel()
  const own = state.sides.player
  own.hand = ['F01', 'L07']
  own.reserve = 2
  own.energy = 3
  own.health = 3
  state.sides.opponent.board[0] = { card: 'L09', health: 3, ready: false, modifiers: [] }
  for (const level of ['normal', 'hard'] as const) {
    const action = chooseAction(state, level)
    assert.deepEqual(action, { kind: 'play', hand: 0, target: { side: 'opponent', slot: 0 }, reserveSpent: 2 })
    const next = applyAction(state, action)
    assert.equal(next.sides.player.energy, 3)
    assert.equal(chooseAction(next, level).kind, 'play')
  }
})

test('IA usa a Convergência de compra e evita comprar com fadiga letal', () => {
  const state = duel()
  const own = state.sides.player
  own.hand = ['F03']
  own.playedTimbres = ['Cinético']
  own.energy = 2
  for (const level of levels) {
    const next = applyAction(state, chooseAction(state, level))
    assert.equal(next.sides.player.hand.length, 2)
  }
  own.health = 1
  own.deck = []
  for (const level of levels) assert.equal(chooseAction(state, level).kind, 'end')
})

test('IA fecha o duelo com arma e Lacaio antes de trocar ou substituir a arma', () => {
  const state = duel()
  const own = state.sides.player
  own.hand = ['A04']
  own.energy = 4
  own.weapon = { card: 'A02', durability: 1 }
  own.board[1] = { card: 'L07', health: 2, ready: true, modifiers: [] }
  state.sides.opponent.health = 4
  state.sides.opponent.board[0] = { card: 'L09', health: 1, ready: false, modifiers: [] }
  for (const level of levels) {
    const next = applyAction(state, chooseAction(state, level))
    assert.equal(applyAction(next, chooseAction(next, level)).winner, 'player')
  }
})

test('IA usa o Timbre jogado no turno para vencer por Convergência', () => {
  const state = duel()
  const own = state.sides.player
  own.hand = ['F02']
  own.playedTimbres = ['Térmico']
  own.energy = 2
  own.board[0] = { card: 'L01', health: 2, ready: false, modifiers: [] }
  own.board[1] = { card: 'L06', health: 2, ready: true, modifiers: [] }
  state.sides.opponent.health = 4
  for (const level of levels) {
    const next = applyAction(state, chooseAction(state, level))
    assert.equal(next.sides.player.convergenceUsed, true)
    assert.equal(applyAction(next, chooseAction(next, level)).winner, 'player')
  }
})

test('IA exaure o Lacaio bloqueado para dar dano letal na coluna livre', () => {
  const state = duel()
  const own = state.sides.player
  own.hand = ['F02']
  own.board[0] = { card: 'L01', health: 2, ready: true, modifiers: [] }
  own.board[1] = { card: 'L06', health: 2, ready: true, modifiers: [] }
  state.sides.opponent.board[0] = { card: 'L10', health: 5, ready: false, modifiers: [] }
  state.sides.opponent.health = 4
  for (const level of levels) {
    const action = chooseAction(state, level)
    assert.ok(action.kind === 'play')
    assert.equal(action.exhaustSlot, 0)
    assert.equal(action.target?.slot, 1)
    const next = applyAction(state, action)
    assert.equal(applyAction(next, chooseAction(next, level)).winner, 'player')
  }
})

test('IA bloqueia a coluna que ameaça o Herói', () => {
  const state = duel()
  state.sides.player.hand = ['L06']
  state.sides.player.health = 3
  state.sides.opponent.board[3] = { card: 'L09', health: 3, ready: false, modifiers: [] }
  for (const level of levels) {
    assert.deepEqual(chooseAction(state, level), { kind: 'play', hand: 0, slot: 3 })
  }
})

test('IA posiciona o Corredor à direita do atacante que pode vencer', () => {
  const state = duel()
  state.sides.player.hand = ['L12']
  state.sides.player.board[2] = { card: 'L07', health: 2, ready: true, modifiers: [] }
  state.sides.opponent.health = 3
  for (const level of levels) {
    const action = chooseAction(state, level)
    assert.deepEqual(action, { kind: 'play', hand: 0, slot: 3 })
    const next = applyAction(state, action)
    assert.equal(applyAction(next, chooseAction(next, level)).winner, 'player')
  }
})

test('IA remove o bloqueio que libera o ataque letal', () => {
  const state = duel()
  const own = state.sides.player
  own.hand = ['F01']
  own.energy = 3
  own.board[3] = { card: 'L09', health: 3, ready: true, modifiers: [] }
  state.sides.opponent.health = 3
  state.sides.opponent.board[0] = { card: 'L09', health: 3, ready: false, modifiers: [] }
  state.sides.opponent.board[3] = { card: 'L06', health: 2, ready: false, modifiers: [] }
  for (const level of levels) {
    const action = chooseAction(state, level)
    assert.ok(action.kind === 'play')
    assert.equal(action.target?.slot, 3)
    const next = applyAction(state, action)
    assert.equal(applyAction(next, chooseAction(next, level)).winner, 'player')
  }
})

test('IA usa bônus acumulados antes de passar mesmo sem dano letal', () => {
  const state = duel()
  state.sides.player.board[0] = {
    card: 'L06', health: 2, ready: true,
    modifiers: [2, 1, 2].map(amount => ({ amount, expiresSide: 'player', expiresTurn: 1, phase: 'end' })),
  }
  for (const level of levels) {
    const next = applyAction(state, chooseAction(state, level))
    assert.equal(next.sides.opponent.health, state.sides.opponent.health - 6)
  }
})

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
