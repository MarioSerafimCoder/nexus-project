import { pathToFileURL } from 'node:url'

// Ensaio de acesso ao Lacaio inicial. Não simula combate nem estima vitórias.
export function seededRandom(seed) {
  let value = seed >>> 0
  return () => {
    value = (value + 0x6d2b79f5) >>> 0
    let mixed = value
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

function validate(size, copies) {
  if (!Number.isInteger(size) || !Number.isInteger(copies) || size < 5 || copies < 0 || copies > size) {
    throw new RangeError('Tamanho ou quantidade de unidades iniciais inválidos.')
  }
}

export function starterProbability(size, copies, seen) {
  validate(size, copies)
  if (!Number.isInteger(seen) || seen < 0 || seen > size) throw new RangeError('Compra inválida.')
  let miss = 1
  for (let i = 0; i < seen; i++) miss *= Math.max(0, size - copies - i) / (size - i)
  return 1 - miss
}

export function dealOpening({ size = 16, copies, guaranteed = false, firstDraw = true }, random) {
  validate(size, copies)
  if (guaranteed && copies === 0) throw new RangeError('A garantia exige uma unidade inicial.')
  const deck = Array.from({ length: size }, (_, index) => index < copies)
  for (let i = size - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  const hand = []
  if (guaranteed) hand.push(...deck.splice(deck.indexOf(true), 1))
  hand.push(...deck.splice(0, 4 - hand.length))
  if (firstDraw) hand.push(...deck.splice(0, 1))
  return { starters: hand.filter(Boolean).length, playable: hand.includes(true) }
}

export function simulateOpening(config, games = 100000, seed = 20261230) {
  if (!Number.isInteger(games) || games < 1) throw new RangeError('Número de partidas inválido.')
  const random = seededRandom(seed)
  let firstPlayable = 0
  let secondPlayable = 0
  let both = 0
  for (let i = 0; i < games; i++) {
    const first = dealOpening({ ...config, firstDraw: config.firstDraw ?? true }, random).playable
    const second = dealOpening({ ...config, firstDraw: config.secondDraw ?? true }, random).playable
    firstPlayable += Number(first)
    secondPlayable += Number(second)
    both += Number(first && second)
  }
  const firstDraw = config.firstDraw ?? true
  const secondDraw = config.secondDraw ?? true
  const exact = (draw) => config.guaranteed ? 1 : starterProbability(config.size ?? 16, config.copies, 4 + Number(draw))
  return {
    games, seed,
    exact: { first: exact(firstDraw), second: exact(secondDraw) },
    observed: {
      first: firstPlayable / games,
      second: secondPlayable / games,
      both: both / games,
      firstOnly: (firstPlayable - both) / games,
      secondOnly: (secondPlayable - both) / games,
      neither: (games - firstPlayable - secondPlayable + both) / games,
    },
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const variants = {
    nexus: { copies: 4, guaranteed: true, firstDraw: false, secondDraw: true },
    aethraUmaCopia: { copies: 1 },
    aethraDuasCopias: { copies: 2 },
    aethraGarantiaExperimental: { copies: 2, guaranteed: true },
  }
  const games = Number(process.argv[2] ?? 100000)
  const seed = Number(process.argv[3] ?? 20261230)
  console.log(JSON.stringify(Object.fromEntries(
    Object.entries(variants).map(([name, config]) => [name, simulateOpening(config, games, seed)])
  ), null, 2))
}
