// Ensaio isolado. Não importa nem modifica o motor Nexus.
import { pathToFileURL } from 'node:url'

export const RESERVE_LIMIT = 2
export const CAPACITY_LIMIT = 10
const TYPES = new Set(['spell', 'unit', 'weapon', 'scenario'])
const integer = (value, max) => Number.isSafeInteger(value) && value >= 0 && value <= max

function validateState({ energy, reserve }) {
  if (!integer(energy, CAPACITY_LIMIT) || !integer(reserve, RESERVE_LIMIT)) {
    throw new RangeError('Estado de recursos inválido.')
  }
}

/** Finaliza o turno. O saldo não armazenado é descartado. */
export function storeAtEnd(state, limit = RESERVE_LIMIT) {
  validateState(state)
  if (!integer(limit, RESERVE_LIMIT) || state.reserve > limit) throw new RangeError('Limite inválido.')
  const transferred = Math.min(state.energy, limit - state.reserve)
  return {
    energy: 0,
    reserve: state.reserve + transferred,
    transferred,
    discarded: state.energy - transferred,
  }
}

/**
 * Pagamento atômico. A reserva escolhida é explícita e só pode pagar Feitiços.
 * Retorna null para uma ação ilegal. O custo já deve incluir eventuais descontos.
 * O chamador contabiliza o Desgaste sobre `paid` antes de aplicar o efeito.
 */
export function pay(state, { type, cost, reserveSpent = 0 }) {
  validateState(state)
  if (!TYPES.has(type) || !integer(cost, CAPACITY_LIMIT) || cost < 1 ||
      !integer(reserveSpent, RESERVE_LIMIT) || reserveSpent > state.reserve ||
      reserveSpent > cost || (type !== 'spell' && reserveSpent !== 0)) return null
  const energySpent = cost - reserveSpent
  if (energySpent > state.energy) return null
  return {
    energy: state.energy - energySpent,
    reserve: state.reserve - reserveSpent,
    energySpent,
    reserveSpent,
    paid: cost,
  }
}

/** Reproduz uma lista de jogadas assumindo cartas e alvos disponíveis. */
export function replay(turns, reserveLimit = RESERVE_LIMIT) {
  let reserve = 0
  let capacity = 0
  const log = []
  for (const actions of turns) {
    capacity = Math.min(CAPACITY_LIMIT, capacity + 1)
    let state = { energy: capacity, reserve }
    const payments = []
    for (const action of actions) {
      const result = pay(state, action)
      if (!result) throw new Error(`Pagamento inválido no turno ${log.length + 1}: ${action.label ?? action.type}`)
      payments.push({ label: action.label ?? action.type, ...result })
      state = { energy: result.energy, reserve: result.reserve }
    }
    const end = storeAtEnd(state, reserveLimit)
    log.push({ turn: log.length + 1, capacity, payments, ...end })
    reserve = end.reserve
  }
  return log
}

const unit = (cost, label) => ({ type: 'unit', cost, label })
const spell = (cost, reserveSpent, label) => ({ type: 'spell', cost, reserveSpent, label })

/** Mesmas oportunidades assumidas, com políticas diferentes de abertura. */
export function timingExamples() {
  return {
    tempo: replay([
      [unit(1, 'L06')],
      [spell(2, 0, 'F01')],
      [unit(3, 'L01')],
    ]),
    guardarEUsar: replay([
      [],
      [spell(2, 1, 'F01'), unit(1, 'L06')],
      [unit(3, 'L01')],
    ]),
    guardarSemFeitico: replay([
      [],
      [unit(2, 'L02')],
      [unit(3, 'L01')],
    ]),
  }
}

/**
 * Demanda sintética por turno, em ordem de prioridade. Uma oportunidade
 * indisponível é registrada e não volta automaticamente na lista seguinte.
 * O agente prioriza Feitiços usando a maior parcela possível da Reserva.
 * Não há combate, compra, seleção de alvo ou estimativa de vitórias.
 */
export function runDemand(turns, reserveLimit = RESERVE_LIMIT) {
  if (!integer(reserveLimit, RESERVE_LIMIT)) throw new RangeError('Limite inválido.')
  let reserve = 0
  let capacity = 0
  const turnsLog = []
  for (const opportunities of turns) {
    capacity = Math.min(CAPACITY_LIMIT, capacity + 1)
    let state = { energy: capacity, reserve }
    const played = []
    const missed = []
    for (const opportunity of opportunities) {
      const reserveSpent = opportunity.type === 'spell' ? Math.min(state.reserve, opportunity.cost) : 0
      const result = pay(state, { ...opportunity, reserveSpent })
      if (!result) {
        missed.push(opportunity.label ?? opportunity.type)
        continue
      }
      played.push({ label: opportunity.label ?? opportunity.type, paid: result.paid, reserveSpent })
      state = { energy: result.energy, reserve: result.reserve }
    }
    const end = storeAtEnd(state, reserveLimit)
    turnsLog.push({ turn: turnsLog.length + 1, capacity, played, missed, ...end })
    reserve = end.reserve
  }
  return {
    turns: turnsLog,
    played: turnsLog.reduce((sum, turn) => sum + turn.played.length, 0),
    missed: turnsLog.reduce((sum, turn) => sum + turn.missed.length, 0),
    paid: turnsLog.flatMap(turn => turn.played).reduce((sum, play) => sum + play.paid, 0),
    discarded: turnsLog.reduce((sum, turn) => sum + turn.discarded, 0),
    reserve,
    turnsWithoutPlay: turnsLog.filter(turn => !turn.played.length).length,
  }
}

export function pairedDemandExample() {
  const demand = [
    [spell(2, 0, 'F01')],
    [spell(2, 0, 'F01'), unit(1, 'L06')],
    [unit(3, 'L01')],
  ]
  return { demand, withoutReserve: runDemand(demand, 0), withReserve: runDemand(demand, 2) }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify({ timing: timingExamples(), paired: pairedDemandExample() }, null, 2))
}
