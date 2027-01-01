import test from 'node:test'
import assert from 'node:assert/strict'
import { applyAction, createMatch, getCard, HAND_LIMIT, legalActions, type Action, type Match } from '../src/game/aethra/engine.ts'
import { opponentEvent, opponentReadingTime } from '../src/aethra-opponent-feedback.ts'

function setup(hand: string[]): Match {
  const match = createMatch(() => .25, { first: 'opponent' })
  Object.assign(match.sides.opponent, { hand, energy: 10, capacity: 10, wear: 0 })
  return match
}
function playAction(match: Match, predicate: (a: Action) => boolean): Action {
  const action = legalActions(match).find(predicate)
  assert.ok(action)
  return action
}
function unit(card: string) {
  return { card, health: getCard(card).health!, ready: true, modifiers: [] }
}

test('explica bônus e alvo mesmo sem dano', () => {
  const match = setup(['F02'])
  match.sides.opponent.board[0] = unit('L06')
  const action = playAction(match, a => a.kind === 'play' && a.target?.side === 'opponent' && a.target.slot === 0)
  const event = opponentEvent(match, applyAction(match, action), action)
  assert.ok(event)
  assert.equal(event.cardId, 'F02')
  assert.match(event.detail, /posição 1/)
  assert.ok(event.effects.some(effect => effect.includes('+2 ATQ')))
  assert.ok(event.rule)
  assert.ok(opponentReadingTime(event, 'normal') >= 1050)
  assert.ok(opponentReadingTime(event, 'normal') <= 1305)
  assert.ok(opponentReadingTime(event, 'fast') < opponentReadingTime(event, 'normal'))
})

test('compra e início do turno não revelam a identidade das cartas ocultas', () => {
  const match = setup(['F03'])
  match.sides.opponent.deck = ['L15', 'L14']
  const action = playAction(match, a => a.kind === 'play' && a.hand === 0)
  const after = applyAction(match, action)
  const event = opponentEvent(match, after, action)
  assert.ok(event)
  assert.ok(event.effects.some(effect => effect.includes('A IA comprou')))
  assert.ok(!JSON.stringify(event).includes('L15'))
  assert.ok(!JSON.stringify(event).includes(getCard('L15').name))
  const end = { kind: 'end' } as const
  const turn = opponentEvent(after, applyAction(after, end), end)
  assert.ok(turn)
  assert.equal(turn.title, 'Sua vez')
})

test('ataques indicam origem, alvo e resultado público', () => {
  const match = setup([])
  match.sides.opponent.board[0] = unit('L06')
  const action = playAction(match, a => a.kind === 'attack' && a.slot === 0 && a.target.slot === null)
  const event = opponentEvent(match, applyAction(match, action), action)
  assert.ok(event)
  assert.equal(event.kind, 'attack')
  assert.match(event.title, new RegExp(getCard('L06').name))
  assert.match(event.detail, /seu Herói/)
  assert.ok(event.effects.some(effect => effect.includes('PV')))
})

test('explica o Desgaste que causa dano ao pagar uma carta', () => {
  const match = setup(['A01'])
  match.sides.opponent.wear = 4
  const action = playAction(match, a => a.kind === 'play' && a.hand === 0)
  const event = opponentEvent(match, applyAction(match, action), action)
  assert.ok(event?.effects.some(effect => effect.includes('Desgaste causou 1 de dano')))
})

test('mão cheia informa descarte sem revelar a carta comprada', () => {
  const match = createMatch(() => .25, { first: 'player' })
  match.sides.opponent.hand = Array(HAND_LIMIT).fill('L06')
  match.sides.opponent.deck = ['L15']
  const action = { kind: 'end' } as const
  const event = opponentEvent(match, applyAction(match, action), action)
  assert.ok(event?.effects.some(effect => effect.includes('mão cheia da IA descartou 1 carta')))
  assert.ok(!JSON.stringify(event).includes(getCard('L15').name))
})
