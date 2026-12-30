import test from 'node:test'
import assert from 'node:assert/strict'
import { CARDS, HEROES, createMatch, legalActions, applyAction, defaultDeck, monoDeck, restoreMatch, validateDeck,
  effectiveCost, turnEnergyCapacity, unitAttack, WEAR_THRESHOLD, type Action, type Match } from '../src/game/aethra/engine.ts'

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
  assert.equal(Object.keys(CARDS).length, 35)
  assert.equal(HEROES.length, 5)
  assert.equal(WEAR_THRESHOLD, 5)
  for (const h of HEROES) {
    const deck = defaultDeck(h.id)
    assert.equal(validateDeck(deck, h.id), null)
    assert.equal(validateDeck(monoDeck(h.id), h.id), null)
    for (const list of [deck, monoDeck(h.id)]) {
      assert.ok(list.includes('L06'))
      assert.ok(list.some(id => CARDS[id]!.kind === 'unit' && CARDS[id]!.cost === 1 && CARDS[id]!.timbre === h.timbre))
    }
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
test('Contrafluxo dá 1 Ekhon só ao segundo nos três primeiros turnos próprios', () => {
  for (const first of ['player', 'opponent'] as const) {
    const second = first === 'player' ? 'opponent' : 'player'
    let s = createMatch(() => 0.42, { first })
    for (let round = 1; round <= 5; round++) {
      assert.equal(s.sides[first].energy, round)
      s = end(s)
      const available = round <= 3 ? round + 1 : round
      assert.equal(s.sides[second].capacity, round)
      assert.equal(s.sides[second].energy, available)
      assert.equal(turnEnergyCapacity(s, second), available)
      s = end(s)
      assert.equal(turnEnergyCapacity(s, second), round)
      assert.equal(s.sides[second].reserve, 2)
    }
  }
})
test('Contrafluxo paga Lacaios com Desgaste normal e não se repete ao retomar', () => {
  const s = end(fresh())
  s.sides.opponent.hand = ['L07', 'L06']
  const saved: Match = JSON.parse(JSON.stringify(play(s)))
  assert.equal(saved.sides.opponent.energy, 0)
  assert.equal(saved.sides.opponent.wear, 2)
  assert.deepEqual(legalActions(saved), [{ kind: 'end' }])
  assert.equal(end(saved).sides.opponent.reserve, 0)
})
test('cada Cenário pode ser jogado por 1 Ekhon na abertura', () => {
  for (const id of ['C01', 'C02', 'C03', 'C04', 'C05']) {
    const s = fresh()
    s.sides.player.hand = [id]
    const n = play(s)
    assert.equal(n.scenario?.card, id)
    assert.equal(n.sides.player.energy, 0)
    assert.equal(n.sides.player.wear, 1)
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
  assert.ok(!legalActions(s).some(a => a.kind === 'play' && a.hand === 1))
  const n = choose(s, a => a.kind === 'play' && a.hand === 0 && a.reserveSpent === 1)
  assert.equal(n.sides.player.health, 1)
  assert.equal(n.sides.player.wear, 0)
  assert.equal(n.sides.player.reserve, 1)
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
  assert.ok(!legalActions(s).some(a => a.kind === 'play' && a.exhaustSlot !== undefined))
  s = choose(s, a => a.kind === 'play' && a.hand === 0 && a.target?.slot === 0)
  assert.equal(s.sides.opponent.health, 17)
  assert.equal(s.sides.opponent.board[0]!.health, 2)
  s = choose(s, a => a.kind === 'play' && a.hand === 0 && a.target?.slot === 0)
  assert.equal(s.sides.opponent.health, 17)
  assert.equal(s.sides.opponent.board[0], null)
})
test('Convergência por exaustão é opcional, exige outro Timbre e consome o ataque uma única vez', () => {
  const s = setup(['F01', 'F01'])
  s.sides.player.board = [unit('L02'), unit('L01'), unit('L06'), unit('L02', false)]
  s.sides.opponent.board[0] = unit('L10')
  const action = { kind: 'play', hand: 0, reserveSpent: 1, target: { side: 'opponent', slot: 0 } } as const
  for (const exhaustSlot of [1, 2, 3, 4, -1]) {
    assert.equal(applyAction(s, { ...action, exhaustSlot }), s)
  }
  const ordinary = applyAction(s, action)
  assert.equal(ordinary.sides.opponent.health, 18)
  assert.equal(ordinary.sides.player.board[0]!.ready, true)
  assert.equal(ordinary.sides.player.convergenceUsed, false)
  const powered = applyAction(s, { ...action, exhaustSlot: 0 })
  assert.equal(powered.sides.opponent.health, 17)
  assert.equal(powered.sides.player.board[0]!.ready, false)
  assert.equal(powered.sides.player.convergenceUsed, true)
  assert.equal(powered.sides.player.reserve, 1)
  assert.equal(powered.sides.player.energy, 9)
  assert.ok(!legalActions(powered).some(a => a.kind === 'attack' && a.slot === 0))
  assert.equal(applyAction(powered, { ...action, exhaustSlot: 0 }), powered)
  const next = end(end(powered))
  assert.equal(next.sides.player.board[0]!.ready, true)
  assert.equal(next.sides.player.convergenceUsed, false)
})
test('Ressonância é exclusiva do baralho mono e reduz o contador depois de pagar uma vez por turno', () => {
  for (const mono of [false, true]) {
    let s = createMatch(() => .5, { first: 'player', playerDeck: mono ? monoDeck('H01') : defaultDeck() })
    Object.assign(s.sides.player, { hand: ['L11', 'L06', 'L11', 'L01'], energy: 10 })
    s = play(play(s))
    assert.equal(s.sides.player.resonanceUsed, false)
    s = play(s)
    assert.equal(s.sides.player.resonanceUsed, mono)
    assert.equal(s.sides.player.wear, mono ? 2 : 3)
    s = play(restoreMatch(s))
    assert.equal(s.sides.player.wear, mono ? 0 : 1)
    assert.equal(s.sides.player.health, 17)
    assert.equal(end(end(s)).sides.player.resonanceUsed, false)
  }
})
test('retomada de partida antiga só infere baralho mono com a lista completa', () => {
  const s = createMatch(() => .5, { first: 'player', playerDeck: monoDeck('H01') })
  delete s.sides.player.monoTimbre
  delete s.sides.player.resonanceUsed
  assert.equal(restoreMatch(s).sides.player.monoTimbre, true)
  assert.equal(s.sides.player.monoTimbre, undefined)
  s.sides.player.hand.pop()
  assert.equal(restoreMatch(s).sides.player.monoTimbre, false)
})
test('Cenário reduz o Desgaste do dono quando cada lado usa o desconto', () => {
  let s = setup(['C01', 'L01'])
  s = play(play(s))
  assert.equal(s.sides.player.wear, 2)
  s = end(s)
  s.sides.opponent.hand = ['L01', 'L01']
  s.sides.opponent.energy = 5
  s = play(s)
  assert.equal(s.sides.opponent.wear, 2)
  assert.equal(s.sides.player.wear, 1)
  s = play(s)
  assert.equal(s.sides.player.wear, 1)
  assert.equal(s.sides.opponent.health, 17)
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
  s = choose(s, a => a.kind === 'play' && a.exhaustSlot === 0)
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
test('a coluna ocupada bloqueia apenas o ataque do Lacaio oposto ao Herói', () => {
  const s = setup([])
  s.sides.player.board[0] = unit('L09')
  s.sides.opponent.board[0] = unit('L09')
  s.sides.player.board[1] = unit('L06')
  s.sides.player.weapon = { card: 'A01', durability: 2 }
  const hero = { side: 'opponent', slot: null } as const
  assert.equal(applyAction(s, { kind: 'attack', slot: 0, target: hero }), s)
  for (const slot of [1, null]) {
    assert.equal(applyAction(s, { kind: 'attack', slot, target: hero }).sides.opponent.health, 17)
  }
  assert.ok(legalActions(s).some(a => a.kind === 'attack' && a.slot === 1 && a.target.slot === 0))
  const n = choose(s, a => a.kind === 'attack' && a.slot === 0 && a.target.slot === 0)
  assert.equal(n.sides.player.board[0], null)
  assert.equal(n.sides.opponent.board[0], null)
})
test('Lacaios de custo 1 aplicam efeitos de posição e respeitam o limite da Reserva', () => {
  let s = setup(['L12', 'L13', 'L14'])
  s.sides.player.board[0] = unit('L06')
  s.sides.opponent.board[3] = unit('L09')
  s = play(s)
  assert.equal(unitAttack(s.sides.player.board[0]!), 2)
  assert.equal(play(s).sides.player.reserve, 2)
  s.sides.player.reserve = 0
  s = play(s)
  assert.equal(s.sides.player.reserve, 1)
  s = play(s)
  assert.equal(unitAttack(s.sides.opponent.board[3]!), 2)
  s = end(s)
  assert.equal(unitAttack(s.sides.player.board[0]!), 1)
  assert.equal(unitAttack(end(s).sides.opponent.board[3]!), 3)
})
test('o efeito de morte de Faísca pode encerrar o duelo e o de Sentinela cura seu dono', () => {
  const s = setup([])
  s.sides.player.board[0] = unit('L09')
  s.sides.opponent.board[0] = unit('L11')
  Object.assign(s.sides.opponent, { health: 1, wear: 4 })
  const hit = { kind: 'attack', slot: 0, target: { side: 'opponent', slot: 0 } } as const
  const lethal = applyAction(s, hit)
  assert.equal(lethal.winner, 'player')
  assert.equal(lethal.sides.player.board[0]?.health, 1)
  s.sides.player.health = 2
  s.sides.player.weapon = { card: 'A01', durability: 1 }
  const draw = applyAction(s, { ...hit, slot: null })
  assert.equal(draw.finished, true)
  assert.equal(draw.winner, null)
  assert.deepEqual(legalActions(draw), [])
  s.sides.opponent.board[0] = unit('L15')
  const heal = applyAction(s, hit)
  assert.equal(heal.sides.opponent.health, 2)
  assert.equal(heal.sides.opponent.board[0], null)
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
