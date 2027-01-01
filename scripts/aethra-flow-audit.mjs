import { createMatch, applyAction, getCard } from '../src/game/aethra/engine.ts'
import { chooseAction } from '../src/game/aethra/ai.ts'
import { seededRandom } from './aethra-experiments/opening.mjs'

// Simulação entre agentes para observar a densidade das ações, sem estimar a experiência humana.
const gamesPerLevel = 20
const report = {}
for (const level of ['easy', 'normal', 'hard']) {
  const stats = { games: 0, unfinished: 0, completedOpponentTurns: 0, opponentActions: 0,
    playsWithoutImmediatePlayerOrHeroHealthChange: 0, maxActionsInTurn: 0, actionTypes: {}, completedTurnSizes: {} }
  for (let seed = 1; seed <= gamesPerLevel; seed++) {
    let match = createMatch(seededRandom(seed), { first: seed % 2 ? 'player' : 'opponent' })
    let steps = 0, chain = 0
    while (!match.finished && steps++ < 250) {
      const action = chooseAction(match, match.active === 'opponent' ? level : 'normal')
      const next = applyAction(match, action)
      if (next === match) throw new Error('Ação inválida na simulação.')
      if (match.active === 'opponent') {
        if (action.kind === 'end') {
          stats.completedOpponentTurns++
          stats.completedTurnSizes[chain] = (stats.completedTurnSizes[chain] ?? 0) + 1
          chain = 0
        } else {
          chain++
          stats.opponentActions++
          stats.maxActionsInTurn = Math.max(stats.maxActionsInTurn, chain)
          const kind = action.kind === 'play' ? getCard(match.sides.opponent.hand[action.hand]).kind : action.kind
          stats.actionTypes[kind] = (stats.actionTypes[kind] ?? 0) + 1
          if (action.kind === 'play' &&
            match.sides.player.health === next.sides.player.health &&
            match.sides.opponent.health === next.sides.opponent.health &&
            match.sides.player.board.every((unit, i) => unit?.health === next.sides.player.board[i]?.health)) {
            stats.playsWithoutImmediatePlayerOrHeroHealthChange++
          }
        }
      }
      match = next
    }
    stats.games++
    if (!match.finished) stats.unfinished++
  }
  report[level] = stats
}
console.log(JSON.stringify(report, null, 2))
