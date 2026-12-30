import { pathToFileURL } from 'node:url'
import { applyAction, createMatch } from '../src/game/engine.ts'
import { chooseAction } from '../src/game/ai.ts'

function mix(value) {
  let x = value >>> 0
  x = Math.imul(x ^ x >>> 16, 0x45d9f3b)
  x = Math.imul(x ^ x >>> 16, 0x45d9f3b)
  return (x ^ x >>> 16) >>> 0
}

function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2 ** 32
  }
}

export function simulationMatch(seed, first, mirror = false) {
  const match = createMatch(random(mix(seed)))
  if (mirror) match.sides.opponent = createMatch(random(mix(seed + 100000))).sides.player
  match.active = first
  match.log = [`Partida simulada. ${first} começa.`]
  for (const side of ['player', 'opponent']) {
    match.sides[side].energy = match.sides[side].capacity = Number(side === first)
  }
  return match
}

export function simulate({ seeds = 100, start = 1, maxActions = 300, mirror = false, variant = 'current' } = {}, choose = chooseAction) {
  const byStart = []
  for (const first of ['player', 'opponent']) {
    const result = { first, games: seeds, completed: 0, firstWins: 0, playerWins: 0, opponentWins: 0, invalid: 0, stalled: 0, actions: 0, turns: 0, openingActions: { player: 0, opponent: 0 }, fatigue: { player: 0, opponent: 0 } }
    for (let seed = start; seed < start + seeds; seed++) {
      let match = simulationMatch(seed, first, mirror)
      let step = 0
      let turnsEnded = 0
      let bonusGiven = false
      let bonusExpired = false
      const second = first === 'player' ? 'opponent' : 'player'
      while (!match.winner && step < maxActions) {
        const action = choose(match)
        const next = applyAction(match, action)
        if (next === match) { result.invalid++; break }
        // Experimental opening bonuses exist only in the simulator.
        if (action.kind === 'end' && !bonusGiven && next.active === second && !next.winner) {
          if (variant === 'second-energy') next.sides[second].energy = next.sides[second].capacity = 2
          if (variant === 'second-card') {
            const card = next.sides[second].deck.shift()
            if (card) next.sides[second].hand.push(card)
          }
          bonusGiven = true
        } else if (variant === 'second-energy' && bonusGiven && !bonusExpired && action.kind === 'end' && match.active === second) {
          next.sides[second].capacity = 1
          next.sides[second].energy = Math.min(1, next.sides[second].energy)
          bonusExpired = true
        }
        if (action.kind === 'end') { result.turns++; turnsEnded++ }
        else if (turnsEnded < 2) result.openingActions[match.active]++
        result.actions++
        step++
        match = next
      }
      if (match.winner) {
        result.completed++
        if (match.winner === first) result.firstWins++
        if (match.winner === 'player') result.playerWins++
        else result.opponentWins++
      } else if (step === maxActions) result.stalled++
      for (const side of ['player', 'opponent']) result.fatigue[side] += match.sides[side].fatigue
    }
    byStart.push(result)
  }
  const completed = byStart.reduce((sum, item) => sum + item.completed, 0)
  const firstWins = byStart.reduce((sum, item) => sum + item.firstWins, 0)
  return { mirror, variant, seeds, start, maxActions, completed, firstWins, firstWinRate: completed ? firstWins / completed : null, byStart }
}

function main(args) {
  const options = { seeds: 100, start: 1, maxActions: 300, mode: 'both', variant: 'current' }
  for (const arg of args) {
    const match = /^--(seeds|start|max-actions|mode|variant)=(.+)$/.exec(arg)
    if (!match) throw new Error(`Opção inválida: ${arg}`)
    const [, key, value] = match
    if (key === 'variant') {
      if (!['current', 'second-energy', 'second-card'].includes(value)) throw new Error('variant deve ser current, second-energy ou second-card')
      options.variant = value
    } else if (key === 'mode') {
      if (!['both', 'real', 'mirror'].includes(value)) throw new Error('mode deve ser both, real ou mirror')
      options.mode = value
    } else {
      const number = Number(value)
      if (!Number.isSafeInteger(number) || number < 1 || number > 100000) throw new Error(`${key} deve ser um inteiro entre 1 e 100000`)
      options[key === 'max-actions' ? 'maxActions' : key] = number
    }
  }
  for (const mirror of [false, true]) {
    if (options.mode === 'real' && mirror || options.mode === 'mirror' && !mirror) continue
    const result = simulate({ ...options, mirror })
    console.log(JSON.stringify(result))
    if (result.byStart.some((side) => side.invalid || side.stalled)) process.exitCode = 1
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2))
