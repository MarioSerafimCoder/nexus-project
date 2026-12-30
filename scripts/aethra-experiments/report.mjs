import { mkdirSync, writeFileSync } from 'node:fs'
import { simulateOpening } from './opening.mjs'
import { wearReport, pay as wearPay } from './wear.mjs'
import { pairedDemandExample } from './reserve.mjs'
import { compareDemand } from './reserve-demand.mjs'

const opening = Object.fromEntries(Object.entries({
  nexus: { copies: 4, guaranteed: true, firstDraw: false, secondDraw: true },
  aethraUmaCopia: { copies: 1 },
  aethraDuasCopias: { copies: 2 },
  aethraGarantiaExperimental: { copies: 2, guaranteed: true },
}).map(([name, config]) => [name, simulateOpening(config, 100000, 20261230)]))

const wear = Object.fromEntries(Object.entries(wearReport()).map(([policy, runs]) => [
  policy, runs.map(({ threshold, initialHealth, paid, finalHealth, remainder, blockedTurns }) =>
    ({ threshold, initialHealth, paid, finalHealth, remainder, blockedTurns })),
]))
const blockedExample = wearPay({ health: 1, energy: 1, reserve: 0, wear: 3 }, { cost: 1 })
const paired = pairedDemandExample()
const compact = ({ played, missed, paid, discarded, reserve, turnsWithoutPlay }) =>
  ({ played, missed, paid, discarded, reserve, turnsWithoutPlay })
const report = {
  seed: 20261230,
  wear,
  blockedExample,
  opening,
  reserveExample: {
    demand: paired.demand,
    without: compact(paired.withoutReserve),
    withReserve: compact(paired.withReserve),
  },
  reserveDemand: [0, .35, .8].map(spellRate => compareDemand({ spellRate, trials: 5000, seed: 20261230 })),
}
const json = JSON.stringify(report, null, 2) + '\n'
if (process.argv.includes('--save')) {
  mkdirSync(new URL('../../docs/aethra/', import.meta.url), { recursive: true })
  writeFileSync(new URL('../../docs/aethra/08-resultados-ensaios.json', import.meta.url), json, 'utf8')
  console.log('Resultados salvos em docs/aethra/08-resultados-ensaios.json')
} else {
  process.stdout.write(json)
}
