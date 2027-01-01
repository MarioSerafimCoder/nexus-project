import { cardText, effectiveCost, getCard, unitAttack, WEAR_THRESHOLD, type Action, type Match, type Side, type Target } from './game/aethra/engine.ts'

export type OpponentEvent = {
  kind: 'play' | 'attack' | 'turn'
  turn: number
  title: string
  detail: string
  effects: string[]
  cardId?: string
  rule?: string
}

const owners: Side[] = ['player', 'opponent']

function subject(side: Side, slot: number | null, match: Match): string {
  const p = match.sides[side]
  const name = slot === null ? getCard(p.hero).name : p.board[slot] ? getCard(p.board[slot]!.card).name : 'Lacaio'
  if (slot === null) return (side === 'player' ? 'seu Herói ' : 'Herói da IA ') + '(' + name + ')'
  return name + (side === 'player' ? ' (seu Lacaio, posição ' : ' (Lacaio da IA, posição ') + (slot + 1) + ')'
}

function targetName(target: Target, match: Match): string {
  return subject(target.side, target.slot, match)
}

function publicEffects(before: Match, after: Match, action: Action): string[] {
  const effects: string[] = []
  for (const side of owners) {
    const a = before.sides[side], b = after.sides[side]
    const label = side === 'player' ? 'Seu Herói' : 'Herói da IA'
    if (a.health !== b.health) effects.push(label + ' ' + (b.health > a.health ? '+' : '−') + Math.abs(b.health - a.health) + ' PV')
    for (let slot = 0; slot < a.board.length; slot++) {
      const old = a.board[slot], next = b.board[slot]
      const name = old ? getCard(old.card).name : next ? getCard(next.card).name : ''
      if (!old && next) { effects.push(name + ' entrou na posição ' + (slot + 1)); continue }
      if (old && !next) { effects.push(name + ' foi derrotado'); continue }
      if (!old || !next) continue
      const hp = next.health - old.health, atk = unitAttack(next) - unitAttack(old)
      if (hp) effects.push(name + ' ' + (hp > 0 ? '+' : '−') + Math.abs(hp) + ' PV')
      if (atk) effects.push(name + ' ' + (atk > 0 ? '+' : '−') + Math.abs(atk) + ' ATQ')
      if (old.ready && !next.ready && !(action.kind === 'attack' && side === 'opponent' && action.slot === slot)) {
        effects.push(name + ' ficou exaurido')
      }
    }
    if (a.reserve !== b.reserve) effects.push((side === 'player' ? 'Sua Reserva' : 'Reserva da IA') + ' ' + a.reserve + ' → ' + b.reserve)
    if (b.fatigue > a.fatigue) effects.push((side === 'player' ? 'Sua Fadiga' : 'Fadiga da IA') + ' +' + (b.fatigue - a.fatigue))
    const drawn = a.deck.length - b.deck.length
    if (drawn > 0) {
      const played = action.kind === 'play' && before.active === side ? 1 : 0
      const received = Math.min(drawn, Math.max(0, b.hand.length - a.hand.length + played))
      if (received > 0) effects.push((side === 'player' ? 'Você comprou ' : 'A IA comprou ') + received + (received === 1 ? ' carta' : ' cartas'))
      if (drawn > received) {
        const discarded = drawn - received
        effects.push((side === 'player' ? 'Sua mão cheia descartou ' : 'A mão cheia da IA descartou ') + discarded + (discarded === 1 ? ' carta' : ' cartas'))
      }
    }
    if (a.weapon?.card !== b.weapon?.card) {
      if (b.weapon) effects.push((side === 'player' ? 'Sua arma: ' : 'Arma da IA: ') + getCard(b.weapon.card).name)
      else if (a.weapon) effects.push(getCard(a.weapon.card).name + ' saiu de jogo')
    } else if (a.weapon && b.weapon && a.weapon.durability !== b.weapon.durability) {
      effects.push(getCard(b.weapon.card).name + ' · durabilidade ' + b.weapon.durability)
    }
    if (!a.convergenceUsed && b.convergenceUsed) effects.push(side === 'player' ? 'Sua Convergência ativou' : 'Convergência da IA ativou')
    if (!a.resonanceUsed && b.resonanceUsed) effects.push(side === 'player' ? 'Sua Ressonância ativou' : 'Ressonância da IA ativou')
    if (action.kind === 'play' && before.active === side) {
      const card = a.hand[action.hand]
      const damage = card ? Math.floor((a.wear + effectiveCost(before, side, card)) / WEAR_THRESHOLD) : 0
      if (damage > 0) effects.push('Desgaste causou ' + damage + ' de dano a ' + (side === 'player' ? 'seu Herói' : 'Herói da IA'))
    }
    if (action.kind === 'play' && side === 'opponent' && b.wear !== a.wear) {
      effects.push('Desgaste da IA ' + b.wear + '/' + WEAR_THRESHOLD)
    }
  }
  if (before.scenario?.card !== after.scenario?.card || before.scenario?.owner !== after.scenario?.owner) {
    if (after.scenario) effects.push('Cenário: ' + getCard(after.scenario.card).name)
    else if (before.scenario) effects.push(getCard(before.scenario.card).name + ' terminou')
  }
  if (after.finished) effects.push(after.winner === 'player' ? 'Vitória' : after.winner === 'opponent' ? 'Derrota' : 'Empate')
  return effects
}

// Only the played card and public board state are described. Hidden hands and
// deck identities never enter the event or the saved history.
export function opponentEvent(before: Match, after: Match, action: Action): OpponentEvent | null {
  if (action.kind === 'end') {
    return {
      kind: 'turn', turn: before.turn,
      title: after.active === 'player' ? 'Sua vez' : 'Turno da IA',
      detail: before.active === 'opponent' ? 'A IA encerrou o turno.' : 'Você encerrou o turno.',
      effects: publicEffects(before, after, action),
    }
  }
  if (before.active !== 'opponent') return null
  if (action.kind === 'play') {
    const id = before.sides.opponent.hand[action.hand]
    if (!id) return null
    const card = getCard(id)
    const verb = card.kind === 'unit' ? 'invocou' : card.kind === 'spell' ? 'conjurou' : card.kind === 'weapon' ? 'equipou' : 'ativou'
    const detail = action.target ? 'Alvo: ' + targetName(action.target, before) :
      action.slot !== undefined ? 'Posição ' + (action.slot + 1) : 'Sem alvo escolhido'
    return { kind: 'play', turn: before.turn, title: 'A IA ' + verb + ' ' + card.name, detail,
      effects: publicEffects(before, after, action), cardId: id, rule: cardText(card) }
  }
  const attacker = subject('opponent', action.slot, before)
  const cardId = action.slot === null ? before.sides.opponent.weapon?.card : before.sides.opponent.board[action.slot]?.card
  return { kind: 'attack', turn: before.turn, title: 'A IA atacou com ' + attacker,
    detail: 'Alvo: ' + targetName(action.target, before), effects: publicEffects(before, after, action), cardId }
}

export function opponentReadingTime(event: OpponentEvent, speed: 'normal' | 'fast'): number {
  const kind = event.cardId ? getCard(event.cardId).kind : undefined
  const inlineRule = event.kind === 'play' && (kind === 'weapon' || kind === 'scenario') ? event.rule : undefined
  const words = [event.title, event.detail, ...event.effects, inlineRule ?? ''].join(' ').trim().split(/\s+/).length
  return speed === 'fast' ? Math.min(2200, Math.max(850, 450 + words * 55)) :
    Math.min(4500, Math.max(1300, 700 + words * 95))
}
