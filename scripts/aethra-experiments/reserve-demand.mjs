import { pathToFileURL } from 'node:url'
import { seededRandom } from './opening.mjs'
import { runDemand } from './reserve.mjs'

// Janelas sintéticas independentes. Uma oportunidade perdida não volta no turno seguinte.
// O modelo não representa mãos, alvos, combate, Desgaste ou valor estratégico.
export function syntheticDemand(random, spellRate, turns = 6) {
  if (!Number.isFinite(spellRate) || spellRate < 0 || spellRate > 1 || !Number.isInteger(turns) || turns < 1) {
    throw new RangeError('Parâmetros de demanda inválidos.')
  }
  return Array.from({ length: turns }, () => {
    const number = random() < .25 ? 0 : random() < .5 ? 1 : 2
    return Array.from({ length: number }, () => {
      const isSpell = random() < spellRate
      const unitCost = 1 + Math.floor(random() * 4)
      return isSpell
        ? { type: 'spell', cost: 2, label: 'Feitiço sintético' }
        : { type: 'unit', cost: unitCost, label: 'Lacaio sintético' }
    })
  })
}

export function compareDemand({ spellRate, trials = 5000, seed = 20261230, turns = 6 }) {
  if (!Number.isInteger(trials) || trials < 1) throw new RangeError('Amostra inválida.')
  const random = seededRandom(seed)
  const totals = () => ({ played: 0, missed: 0, paid: 0, discarded: 0, reserve: 0, turnsWithoutPlay: 0 })
  const without = totals()
  const withReserve = totals()
  let more = 0, equal = 0, fewer = 0
  for (let i = 0; i < trials; i++) {
    const demand = syntheticDemand(random, spellRate, turns)
    const a = runDemand(demand, 0)
    const b = runDemand(demand, 2)
    for (const key of Object.keys(without)) {
      without[key] += a[key]
      withReserve[key] += b[key]
    }
    if (b.played > a.played) more++
    else if (b.played < a.played) fewer++
    else equal++
  }
  const means = sums => Object.fromEntries(Object.entries(sums).map(([key, value]) => [key, value / trials]))
  return { spellRate, trials, seed, turns, without: means(without), withReserve: means(withReserve),
    outcomes: { more, equal, fewer } }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify([0, .35, .8].map(spellRate => compareDemand({ spellRate })), null, 2))
}
