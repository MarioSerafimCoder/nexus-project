import test from 'node:test'
import assert from 'node:assert/strict'
import { CARDS, HEROES, createMatch, legalActions, applyAction, defaultDeck, validateDeck,
  effectiveCost, unitAttack, WEAR_THRESHOLD, type Action, type Match } from '../src/game/aethra/engine.ts'

function fresh(): Match {
  return createMatch(() => 0.42, { first: 'player' })
}
function setup(hand: string[]): Match {
  const s = fresh()
  Object.assign(s.sides.player, { hand, energy: 10, capacity: 10, reserve: 2, wear: 0 })
  return s
}
function choose(s: Match, predicate: (a: Action) => boolean): Match {
  const a = legalActions(s).find(predicate)
  assert.ok(a, 'ação esperada precisa ser legal')
  return applyAction(s, a)
}
function play(s: Match, hand = 0): Match {
  return choose(s, a => a.kind === 'play' && a.hand === hand)
}
function end(s: Match): Match { return applyAction(s, { kind: 'end' }) }
function unit(card: string, ready = true) {
  return { card, health: CARDS[card]!.health!, ready, modifiers: [] }
}

test('catálogo, decks e abertura garantida', () => {
  assert.equal(Object.keys(CARDS).length, 30)
  assert.equal(HEROES.length, 5)
  assert.equal(WEAR_THRESHOLD, 5)
  for (const h of HEROES) {
    const deck = defaultDeck(h.id)
    assert.equal(validateDeck(deck, h.id), null)
    assert.ok(validateDeck([...deck.slice(0, 15), h.id], h.id))
  }
  for (const first of ['player', 'opponent'] as const) {
    const s = createMatch(() => 0.99, { first })
    for (const side of ['player', 'opponent'] as const)
      assert.ok(s.sides[side].hand.slice(0, 4).some(id => CARDS[id]!.kind === 'unit' && CARDS[id]!.cost === 1))
    assert.equal(s.sides[first].hand.length, 5)
    assert.equal(s.sides[first].energy, 1)
  }
})
test('ações inválidas não alteram o estado e transições são imutáveis', () => {
  const s = setup(['L06'])
  const snapshot = structuredClone(s)
  assert.equal(applyAction(s, { kind: 'play', hand: 99 }), s)
  const n = play(s)
  assert.deepEqual(s, snapshot)
  assert.notEqual(n, s)
  assert.ok(n.sides.player.board[0])
  assert.equal(n.sides.player.board[0]!.ready, false)
})
test('Reserva paga apenas feitiços e desgaste letal impede pagamento', () => {
  const s = setup(['F03', 'L06'])
  s.sides.player.energy = 0
  s.sides.player.wear = 4
  s.sides.player.health = 1
  assert.deepEqual(legalActions(s), [{ kind: 'end' }])
  s.sides.player.health = 2
  const n = choose(s, a => a.kind === 'play' && a.hand === 0 && a.reserveSpent === 2)
  assert.equal(n.sides.player.health, 1)
  assert.equal(n.sides.player.wear, 1)
  assert.equal(n.sides.player.reserve, 0)
  assert.equal(n.sides.player.energy, 0)
})
test('fim de turno transfere só saldo disponível até o teto', () => {
  const s = setup([])
  s.sides.player.reserve = 1
  const n = end(s)
  assert.equal(n.sides.player.reserve, 2)
  assert.equal(n.sides.player.energy, 0)
  assert.equal(n.active, 'opponent')
})
test('cenário desconta uma vez por turno mesmo após substituição e expira', () => {
  const s = setup(['C01', 'L01', 'C02', 'L02'])
  let n = play(s)
  assert.equal(effectiveCost(n, 'player', 'L01'), 2)
  n = play(n)
  assert.equal(n.sides.player.discountUsed, true)
  n = play(n)
  assert.equal(effectiveCost(n, 'player', 'L02'), 2)
  n = end(end(n))
  assert.equal(n.sides.player.discountUsed, false)
  assert.equal(effectiveCost(n, 'player', 'L02'), 1)
  n = end(end(n))
  assert.equal(n.scenario, null)
})
test('Convergência usa outro Timbre e dispara uma vez por turno', () => {
  let s = setup(['L02', 'F01', 'F01'])
  s.sides.opponent.board[0] = unit('L10')
  s = play(s)
  s = choose(s, a => a.kind === 'play' && a.hand === 0 && a.target?.slot === 0)
  assert.equal(s.sides.opponent.health, 17)
  assert.equal(s.sides.opponent.board[0]!.health, 2)
  s = choose(s, a => a.kind === 'play' && a.hand === 0 && a.target?.slot === 0)
  assert.equal(s.sides.opponent.health, 17)
  assert.equal(s.sides.opponent.board[0], null)
})
test('arma permite um ataque do Herói e retaliação simultânea', () => {
  let s = setup(['A02', 'A01'])
  s.sides.opponent.board[0] = unit('L09')
  s = play(s)
  s = choose(s, a => a.kind === 'attack' && a.slot === null && a.target.slot === 0)
  assert.equal(s.sides.player.health, 15)
  assert.equal(s.sides.player.weapon!.durability, 1)
  s = play(s)
  assert.equal(legalActions(s).some(a => a.kind === 'attack' && a.slot === null), false)
})
test('modificadores expiram nos momentos corretos', () => {
  let s = setup(['F02', 'F04'])
  s.sides.player.board[0] = unit('L09')
  s.sides.opponent.board[0] = unit('L10')
  s = choose(s, a => a.kind === 'play' && a.hand === 0 && a.target?.slot === 0)
  s = choose(s, a => a.kind === 'play' && a.hand === 0 && a.target?.slot === 0)
  assert.equal(unitAttack(s.sides.player.board[0]!), 5)
  assert.equal(unitAttack(s.sides.opponent.board[0]!), 0)
  s = end(s)
  assert.equal(unitAttack(s.sides.player.board[0]!), 3)
  assert.equal(unitAttack(s.sides.opponent.board[0]!), 0)
  s = end(s)
  assert.equal(unitAttack(s.sides.opponent.board[0]!), 3)
})
test('fadiga sequencial e derrota por retaliação encerram o jogo', () => {
  let s = setup(['F03'])
  s.sides.player.deck = []
  s.sides.player.board[0] = unit('L01')
  s = play(s)
  assert.equal(s.sides.player.fatigue, 2)
  assert.equal(s.sides.player.health, 15)
  // Um Herói atacante pode cair na retaliação enquanto o alvo é removido.
  s.sides.player.health = 1
  s.sides.player.weapon = { card: 'A03', durability: 1 }
  s.sides.opponent.board[0] = { ...unit('L09'), health: 3 }
  s = choose(s, a => a.kind === 'attack' && a.slot === null && a.target.slot === 0)
  assert.equal(s.finished, true)
  assert.equal(s.winner, 'opponent')
  assert.deepEqual(legalActions(s), [])
})
test('ataques a unidades aplicam dano simultâneo e não há Guarda', () => {
  const s = setup([])
  s.sides.player.board[0] = unit('L09')
  s.sides.opponent.board[0] = unit('L09')
  assert.ok(legalActions(s).some(a => a.kind === 'attack' && a.target.slot === null))
  const n = choose(s, a => a.kind === 'attack' && a.slot === 0 && a.target.slot === 0)
  assert.equal(n.sides.player.board[0], null)
  assert.equal(n.sides.opponent.board[0], null)
})
test('partidas completas terminam com ações legais e recursos limitados', () => {
  for (let seed = 1; seed <= 20; seed++) {
    let x = seed
    const random = () => {
      x = (Math.imul(x, 1664525) + 1013904223) >>> 0
      return x / 4294967296
    }
    let s = createMatch(random)
    let steps = 0
    while (!s.finished && steps++ < 3000) {
      const actions = legalActions(s)
      assert.ok(actions.length)
      s = applyAction(s, actions[Math.floor(random() * actions.length)]!)
      for (const p of Object.values(s.sides)) {
        assert.ok(p.reserve >= 0 && p.reserve <= 2)
        assert.ok(p.wear >= 0 && p.wear < WEAR_THRESHOLD)
        assert.ok(p.energy >= 0 && p.energy <= 10)
        assert.ok(p.hand.length <= 7)
      }
    }
    assert.equal(s.finished, true, `semente ${seed}`)
  }
})
