import { pathToFileURL } from 'node:url'

// Ensaio isolado. wear guarda apenas o resto do pagamento acumulado.
// O custo informado já deve incluir descontos de Cenário.
export function pay(state, { cost, fromReserve = 0, spell = false }, threshold = 4) {
  if (!Number.isSafeInteger(threshold) || threshold < 1) {
    throw new RangeError('Limiar inválido.')
  }
  const nonnegative = (value) => Number.isSafeInteger(value) && value >= 0
  if (!state || !nonnegative(state.health) || state.health < 1 ||
      !nonnegative(state.energy) || !nonnegative(state.reserve) || state.reserve > 2 ||
      !nonnegative(state.wear) || state.wear >= threshold) {
    throw new RangeError('Estado de Desgaste inválido.')
  }
  const reject = (reason) => ({ ok: false, reason, state })
  if (!nonnegative(cost) || !nonnegative(fromReserve) || fromReserve > cost ||
      typeof spell !== 'boolean' || (!spell && fromReserve > 0)) {
    return reject('invalid-payment')
  }
  if (fromReserve > state.reserve) return reject('insufficient-reserve')
  const fromEnergy = cost - fromReserve
  if (fromEnergy > state.energy) return reject('insufficient-energy')
  const accumulated = state.wear + cost
  const healthLost = Math.floor(accumulated / threshold)
  // O custo é aplicado antes do efeito da carta, inclusive cura.
  if (healthLost >= state.health) return reject('lethal-wear')
  return {
    ok: true,
    healthLost,
    state: {
      ...state,
      health: state.health - healthLost,
      energy: state.energy - fromEnergy,
      reserve: state.reserve - fromReserve,
      wear: accumulated % threshold,
    },
  }
}

// Uma tentativa de pagamento por turno próprio. Sem combate, cura,
// descontos ou Reserva. "capacity" solicita toda a capacidade do turno.
// Uma tentativa rejeitada não gasta energia nem altera o Desgaste.
export function simulateWear({ costs, threshold = 4, health = 18 }) {
  if (!Array.isArray(costs)) throw new TypeError('Informe a política de custos.')
  let state = { health, energy: 0, reserve: 0, wear: 0 }
  const turns = []
  let paid = 0
  for (const [index, policy] of costs.entries()) {
    const capacity = Math.min(index + 1, 10)
    const requested = policy === 'capacity' ? capacity : policy
    state = { ...state, energy: capacity }
    const result = pay(state, { cost: requested }, threshold)
    if (result.ok) {
      state = result.state
      paid += requested
    }
    turns.push({
      turn: index + 1, capacity, requested,
      paid: result.ok ? requested : 0,
      health: state.health, wear: state.wear,
      blocked: result.ok ? null : result.reason,
    })
  }
  return { threshold, initialHealth: health, paid, finalHealth: state.health,
    remainder: state.wear, blockedTurns: turns.filter((turn) => turn.blocked).length, turns }
}

export const wearPolicies = {
  full: Array(10).fill('capacity'),
  moderate: [1, 2, 2, 3, 3, 4, 4, 4, 4, 4],
  intermittent: [0, 2, 0, 4, 0, 6, 0, 8, 0, 10],
}

export function wearReport() {
  return Object.fromEntries(Object.entries(wearPolicies).map(([name, costs]) => [
    name, [4, 5].map((threshold) => simulateWear({ costs, threshold })),
  ]))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(wearReport(), null, 2))
}
