import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'
import { createMatch, effectiveCost, getCard, type Match } from '../src/game/aethra/engine.ts'

const matchKey = 'aethra-match-v1'
const profileKey = 'aethra-profile-v1'

async function resume(page: Page, match: Match) {
  await page.addInitScript(({ key, state }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ match: state, difficulty: 'normal' }))
  }, { key: matchKey, state: match })
  await page.goto('/')
  await activate(page.getByRole('button', { name: 'Continuar partida' }))
}

function savedMatch(page: Page): Promise<Match> {
  return page.evaluate(key => JSON.parse(localStorage.getItem(key)!).match, matchKey)
}

async function activate(locator: Locator) {
  if (test.info().project.use.hasTouch) await locator.tap()
  else await locator.click()
}

async function activateHand(locator: Locator) {
  // A mão em leque sobrepõe a região central das cartas anteriores.
  const position = { x: 10, y: 15 }
  if (test.info().project.use.hasTouch) await locator.tap({ position })
  else await locator.click({ position })
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  // A deterministic opening makes the player first and guarantees the cost-1 unit.
  await page.addInitScript(() => { Math.random = () => .25 })
})

test('configurações mostram como adicionar o site à tela de início do iPhone', async ({ page }) => {
  await page.goto('/')
  await activate(page.getByRole('button', { name: 'Opções e regras' }))
  const install = page.getByRole('button', { name: 'Adicionar à Tela de Início no iPhone' })
  await expect(install).toHaveAttribute('aria-expanded', 'false')
  await activate(install)
  await expect(page.getByText('No Safari, toque em Compartilhar → Adicionar à Tela de Início → Adicionar.')).toBeVisible()
  await activate(install)
  await expect(install).toHaveAttribute('aria-expanded', 'false')
})

test('Aethra abre por padrão e salva a seleção de herói e deck', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Duelo de Timbres' })).toBeVisible()
  await activate(page.getByRole('button', { name: 'Deck', exact: false }))
  await expect(page.getByRole('heading', { name: 'Acervo e deck' })).toBeVisible()
  await page.locator('.ad-hero-settings summary').click()
  await activate(page.getByRole('button', { name: 'Cinético', exact: true }))
  await page.getByLabel('Timbre secundário').selectOption('Luminoso')
  await page.getByRole('searchbox', { name: 'Buscar carta' }).fill('carta inexistente')
  await expect(page.getByText('Nenhuma carta encontrada.')).toBeVisible()
  await activate(page.getByRole('button', { name: 'Salvar deck' }))
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null'), profileKey))
    .toMatchObject({ hero: 'H02', secondary: 'Luminoso' })
  await page.reload()
  await activate(page.getByRole('button', { name: 'Deck', exact: false }))
  await page.locator('.ad-hero-settings summary').click()
  await expect(page.getByRole('button', { name: 'Cinético', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByLabel('Timbre secundário')).toHaveValue('Luminoso')
})

test('lobby reutiliza movimento ambiente e respeita movimento reduzido', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  const art = page.locator('.as-hero-art')
  await expect(art).toHaveCSS('animation-name', 'pl-hero-drift')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(art).toHaveCSS('animation-name', 'none')
})

test('arena temática e miniatura do acervo carregam as artes integradas', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.as-hero-art')).toHaveCSS('background-image', /\/aethra\/worlds\/arena\.webp/)
  await activate(page.getByRole('button', { name: 'Deck', exact: false }))
  const thumbnail = page.getByTestId('deck-card-grid').locator('[data-card-id="L01"] img.aethra-portrait')
  await thumbnail.scrollIntoViewIfNeeded()
  await expect(thumbnail).toHaveAttribute('src', /\/aethra\/characters\/L01\.webp/)
  await expect.poll(() => thumbnail.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true)
})

test('feitiço usa uma única moldura e posiciona o custo no medalhão', async ({ page }) => {
  const match = createMatch(() => .25, { first: 'player' })
  match.sides.player.hand = ['F02']
  await resume(page, match)
  await activateHand(page.locator('.ag-hand-card').first())
  const preview = page.locator('.card-preview')
  await expect(preview).toBeVisible()
  await expect(preview).toHaveCSS('border-top-width', '0px')
  await expect(preview).toHaveAttribute('style', /spell-cinetico\.png/)
  await expect(preview.locator('img.aethra-portrait')).toHaveAttribute('src', /\/spells\/F02\.webp/)
  const anchor = await preview.evaluate(element => {
    const card = element.getBoundingClientRect()
    const cost = element.querySelector('.cost')!.getBoundingClientRect()
    return [(cost.x + cost.width / 2 - card.x) / card.width, (cost.y + cost.height / 2 - card.y) / card.height]
  })
  expect(anchor[0]).toBeCloseTo(.137, 2)
  expect(anchor[1]).toBeCloseTo(.13, 2)
})

test('a compra usa o verso temático durante a animação', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  await activate(page.getByRole('button', { name: 'Jogar partida' }))
  await activate(page.getByRole('button', { name: /Iniciar partida/ }))
  const back = page.locator('.draw-card-back').first()
  await expect(back).toHaveCSS('background-image', /back-minimal\.jpg/)
  await expect.poll(() => back.evaluate(element => getComputedStyle(element, '::before').content)).toBe('none')
})

test('cenário ativo e equipamento exibem suas próprias artes', async ({ page }) => {
  const match = createMatch(() => .25, { first: 'player' })
  match.scenario = { card: 'C01', owner: 'player', expiresOn: 3 }
  match.sides.player.weapon = { card: 'A01', durability: 2 }
  await resume(page, match)
  const scenario = page.locator('.ag-scenario')
  await expect(scenario.locator('[data-card-art="C01"]')).toBeVisible()
  await expect(scenario.locator('img.aethra-portrait')).toHaveAttribute('src', /\/worlds\/C01\.webp/)
  await activate(scenario)
  await expect(page.locator('.card-preview')).toContainText('Seu Cenário')
  await activate(page.getByRole('button', { name: 'Fechar', exact: true }))
  await expect(page.locator('.card-preview')).toHaveCount(0)
  await expect(page.locator('.ag-equipped-art [data-card-art="A01"]')).toBeVisible()
  await expect(page.locator('.ag-equipped-art img.aethra-portrait')).toHaveAttribute('src', /\/weapons\/A01\.webp/)
  await expect(page.locator('.ag-equipped-art small')).toHaveText('2')
})

test('Contrafluxo exibe o Ekhon adicional após a retomada', async ({ page }) => {
  const { applyAction } = await import('../src/game/aethra/engine.ts')
  const match = applyAction(createMatch(() => .25, { first: 'opponent' }), { kind: 'end' })
  await page.addInitScript(({ key, saved }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, saved)
  }, { key: matchKey, saved: JSON.stringify({ match, difficulty: 'normal' }) })
  await page.goto('/')
  await activate(page.getByRole('button', { name: 'Continuar partida' }))
  const energy = page.getByRole('img', { name: /Ekhon 2 de 2, Contrafluxo ativo/ })
  await expect(energy).toBeVisible()
  await expect(energy.locator('.pips > span.charged')).toHaveCount(2)
})

test('partida móvel permite ler, jogar, encerrar e retomar após a IA', async ({ page }) => {
  await page.goto('/')
  await activate(page.getByRole('button', { name: 'Jogar partida' }))
  await activate(page.getByRole('radio', { name: /Difícil/ }))
  await expect(page.getByRole('radio', { name: /Difícil/ })).toBeChecked()
  await activate(page.getByRole('button', { name: /Iniciar partida/ }))
  await expect(page.locator('.aethra-game')).toBeVisible()
  const card = page.locator('.ag-hand-card').first()
  await activateHand(card)
  const preview = page.locator('.card-preview')
  await expect(preview).toBeVisible()
  const starter = (await savedMatch(page)).sides.player.hand[0]!
  await expect(preview).toContainText(getCard(starter).name)
  await activate(preview)
  await expect(page.locator('.ag-selection')).toContainText('Escolha uma posição')
  await activate(page.locator('[data-combat-anchor="player-2"]'))
  await expect.poll(async () => (await savedMatch(page)).sides.player.board[2]?.card).toBe(starter)
  await activate(page.getByRole('button', { name: /Encerrar/ }))
  await expect.poll(() => page.evaluate(key => {
    const match = JSON.parse(localStorage.getItem(key) ?? 'null')?.match
    return match?.active === 'player' && match?.sides.player.turns >= 2
  }, matchKey), { timeout: 25_000 }).toBe(true)
  await activate(page.getByRole('button', { name: 'Lobby', exact: false }).first())
  await page.reload()
  await activate(page.getByRole('button', { name: 'Continuar partida' }))
  await expect(page.locator('.aethra-game')).toBeVisible()
  await expect(page.locator('.ag-slot-main').filter({ hasText: /✦/ }).first()).toBeVisible()
})

test('leitura pode ser fechada e Nexus mantém armazenamento independente', async ({ page }) => {
  await page.goto('/')
  await activate(page.getByRole('button', { name: 'Jogar partida' }))
  await activate(page.getByRole('button', { name: /Iniciar partida/ }))
  await activateHand(page.locator('.ag-hand-card').first())
  await expect(page.locator('.card-preview')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.card-preview')).toHaveCount(0)
  await activate(page.getByRole('button', { name: 'Lobby', exact: false }).first())
  await activate(page.getByRole('button', { name: 'Nexus clássico' }))
  await expect(page.getByRole('button', { name: 'Abrir Aethra Card Game' })).toBeVisible()
  await activate(page.getByRole('button', { name: 'Abrir Aethra Card Game' }))
  await expect(page.getByRole('button', { name: 'Continuar partida' })).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('nexus-match-v1'))).toBeNull()
})

test('a carta se desloca da mão para leitura e permanece dentro da tela', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  await activate(page.getByRole('button', { name: 'Jogar partida' }))
  await activate(page.getByRole('button', { name: /Iniciar partida/ }))
  await expect(page.locator('.draw-layer')).toHaveCount(0, { timeout: 15_000 })
  const card = page.locator('.ag-hand-card').first()
  await activateHand(card)
  const preview = page.locator('.card-preview')
  await expect(preview).toBeVisible()
  const motion = await preview.evaluate(element => element.getAnimations().map(animation => {
    const timing = animation.effect?.getTiming()
    return Number(timing?.duration ?? 0)
  }))
  expect(motion.some(duration => duration >= 400)).toBe(true)
  await preview.evaluate(async element => {
    await Promise.all(element.getAnimations().map(animation => animation.finished))
  })
  const bounds = await preview.boundingBox()
  const viewport = page.viewportSize()!
  expect(bounds).not.toBeNull()
  expect(bounds!.x).toBeGreaterThanOrEqual(0)
  expect(bounds!.y).toBeGreaterThanOrEqual(0)
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(viewport.width)
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(viewport.height)
  await page.keyboard.press('Escape')
  await expect(preview).toHaveCount(0)
})

test('ataque destaca o alvo e anima o impacto antes de salvar o campo', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const match = createMatch(() => .25, { first: 'player' })
  match.sides.player.board[0] = { card: 'L09', health: 3, ready: true, modifiers: [] }
  match.sides.opponent.board[0] = { card: 'L06', health: 2, ready: true, modifiers: [] }
  await page.addInitScript(({ key, state }) => {
    localStorage.setItem(key, JSON.stringify({ match: state, difficulty: 'normal' }))
  }, { key: matchKey, state: match })
  await page.goto('/')
  await activate(page.getByRole('button', { name: 'Continuar partida' }))
  await activate(page.locator('[data-combat-anchor="player-0"]'))
  await expect(page.locator('[data-combat-anchor="opponent-core"]')).toHaveAccessibleName(/protegido na coluna 1/)
  await expect(page.locator('.ag-column-blocked')).toBeVisible()
  await expect(page.locator('[data-combat-anchor="opponent-0"]')).toHaveAccessibleName(/Retaliação.*1 PV/)
  await expect(page.locator('.ag-slot-container:has([data-combat-anchor="opponent-0"]) .ag-target-forecast')).toBeVisible()
  await activate(page.locator('[data-combat-anchor="opponent-0"]'))
  await expect(page.locator('.combat-fx')).toBeVisible()
  await expect(page.locator('.combat-fx')).toHaveCount(0, { timeout: 10_000 })
  await expect.poll(() => page.evaluate(key => {
    const sides = JSON.parse(localStorage.getItem(key) ?? 'null')?.match.sides
    return { attacker: sides?.player.board[0], defender: sides?.opponent.board[0] }
  }, matchKey)).toMatchObject({ attacker: { card: 'L09', health: 2 }, defender: null })
})

test('arrasto preserva o alvo e a escolha de Reserva com Desgaste e Convergência', async ({ page }) => {
  const match = createMatch(() => .25, { first: 'player' })
  Object.assign(match.sides.player, { hand: ['F01'], energy: 3, capacity: 3, reserve: 2, wear: 4, turns: 3 })
  const cost = effectiveCost(match, 'player', 'F01')
  match.sides.player.playedTimbres = ['Cinético']
  match.sides.player.board[0] = { card: 'L02', health: getCard('L02').health!, ready: false, modifiers: [] }
  match.sides.opponent.board[0] = { card: 'L06', health: 2, ready: false, modifiers: [] }
  match.sides.opponent.board[2] = { card: 'L09', health: 3, ready: false, modifiers: [] }
  await resume(page, match)
  const card = page.locator('.ag-hand-card')
  await activateHand(card)
  const preview = page.locator('.card-preview')
  await expect(preview).toContainText(/Ekhon.*Reserva/i)
  await expect(preview).toContainText('Desgaste 4/5 → ' + ((4 + cost) % 5) + '/5')
  await expect(preview).toContainText(/Convergência ativa/i)
  await expect(preview).toContainText(/[−-]1 PV/)
  await page.keyboard.press('Escape')
  await expect(preview).toHaveCount(0)
  const target = page.locator('[data-combat-anchor="opponent-2"]')
  await card.dragTo(target)
  const payment = page.getByRole('dialog', { name: /Reserva/ })
  await expect(payment).toBeVisible()
  await expect(payment.getByRole('button', { name: /Reserva 2/i })).toBeVisible()
  await activate(payment.getByRole('button', { name: /Cancelar/ }))
  expect(await savedMatch(page)).toEqual(match)
  await expect(card).toBeFocused()
  await card.press('Enter')
  await preview.press('Enter')
  await expect(payment.getByRole('button', { name: /Reserva 2/i })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(payment).toHaveCount(0)
  await expect(card).toBeFocused()
  await card.dragTo(target)
  await activate(payment.getByRole('button', { name: /Reserva 2/i }))
  await expect.poll(() => savedMatch(page)).toMatchObject({
    sides: {
      player: { health: 17, energy: 5 - cost, reserve: 0, wear: (4 + cost) % 5, convergenceUsed: true, hand: [] },
      opponent: { health: 17, board: [{ card: 'L06', health: 2 }, null, null, null] },
    },
  })
  await expect(page.locator('.ag-end-ready')).toBeVisible()
  await expect(page.locator('.ag-reserve-forecast')).toContainText('2')
  await expect(page.locator('.ag-selection')).toHaveCount(0)
})

test('o ataque letal previsto conclui a partida e libera um novo duelo', async ({ page }) => {
  const match = createMatch(() => .25, { first: 'player' })
  match.sides.player.board[0] = { card: 'L09', health: 3, ready: true, modifiers: [] }
  match.sides.opponent.health = 3
  await resume(page, match)
  await activate(page.locator('[data-combat-anchor="player-0"]'))
  const target = page.locator('[data-combat-anchor="opponent-core"]')
  await expect(target).toHaveAccessibleName(/Vitória/)
  await expect(page.locator('.arena-top .ag-core-forecast')).toContainText('Vitória')
  await activate(target)
  await expect(page.locator('.ag-result-panel h2')).toHaveText('Vitória')
  await activate(page.getByRole('button', { name: 'Voltar ao lobby', exact: true }))
  await expect(page.getByRole('button', { name: /Continuar partida/ })).toHaveCount(0)
  await activate(page.getByRole('button', { name: 'Jogar partida' }))
  await activate(page.getByRole('button', { name: /Iniciar partida/ }))
  await expect(page.locator('.ag-hand-card')).toHaveCount(5)
  await expect.poll(() => savedMatch(page)).toMatchObject({ finished: false, turn: 1 })
})

test('Convergência por exaustão mantém pagamento e alvo ao escolher com teclado', async ({ page }) => {
  const match = createMatch(() => .25, { first: 'player' })
  Object.assign(match.sides.player, { hand: ['F01'], energy: 3, capacity: 3, reserve: 2, turns: 3 })
  const cost = effectiveCost(match, 'player', 'F01')
  match.sides.player.board[1] = { card: 'L02', health: getCard('L02').health!, ready: true, modifiers: [] }
  match.sides.opponent.board[3] = { card: 'L09', health: 3, ready: false, modifiers: [] }
  await resume(page, match)
  const card = page.locator('.ag-hand-card')
  await card.press('Enter')
  const preview = page.locator('.card-preview')
  await expect(preview).toContainText(/Convergência disponível ao exaurir/)
  await preview.press('Enter')
  await page.getByRole('button', { name: /Reserva 2/ }).press('Enter')
  const choice = page.getByRole('dialog', { name: 'Escolher Convergência' })
  await expect(choice.getByRole('button', { name: /Jogar sem exaurir/ })).toBeFocused()
  await choice.getByRole('button', { name: /Exaurir Batedor de Passo/ }).press('Enter')
  await expect.poll(() => savedMatch(page)).toMatchObject({
    sides: {
      player: { energy: 5 - cost, reserve: 0, convergenceUsed: true, board: [null, { ready: false }, null, null] },
      opponent: { health: 17, board: [null, null, null, null] },
    },
  })
})

test('prevê Ressonância e alívio de Desgaste do Cenário', async ({ page }) => {
  const match = createMatch(() => .25, { first: 'player' })
  Object.assign(match.sides.player, { hand: ['F01'], energy: 2, capacity: 3, wear: 2, turns: 3,
    monoTimbre: true, playedTimbres: ['Térmico'] })
  match.sides.opponent.board[0] = { card: 'L09', health: 3, ready: false, modifiers: [] }
  match.scenario = { card: 'C01', owner: 'player', expiresOn: 5 }
  const cost = effectiveCost(match, 'player', 'F01')
  await resume(page, match)
  await activateHand(page.locator('.ag-hand-card'))
  const preview = page.locator('.card-preview')
  await expect(preview).toContainText('Desgaste 2/5 → ' + cost + '/5')
  await expect(preview).toContainText('Ressonância ativa')
  await expect(preview).toContainText('Desconto do seu Cenário')
  await activate(preview)
  await expect.poll(() => savedMatch(page)).toMatchObject({ sides: { player: { wear: cost, resonanceUsed: true, energy: 2 - cost } } })
})

test('seleciona pelo teclado a posição que beneficia o aliado à esquerda', async ({ page }) => {
  const match = createMatch(() => .25, { first: 'player' })
  Object.assign(match.sides.player, { hand: ['L12'], energy: 1, turns: 2 })
  match.sides.player.board[0] = { card: 'L06', health: 2, ready: true, modifiers: [] }
  match.sides.opponent.board[1] = { card: 'L09', health: 3, ready: false, modifiers: [] }
  await resume(page, match)
  await page.locator('.ag-hand-card').press('Enter')
  await page.locator('.card-preview').press('Enter')
  const firstValid = page.locator('[data-combat-anchor="player-1"]')
  await expect(firstValid).toBeFocused()
  await expect(firstValid).toHaveAccessibleName(/bloqueia o ataque.*Aliado da coluna 1 recebe 1 de ataque/)
  await page.keyboard.press('Enter')
  await expect.poll(() => savedMatch(page)).toMatchObject({ sides: { player: { board: [
    { card: 'L06', modifiers: [{ amount: 1 }] },
    { card: 'L12' },
    null, null,
  ] } } })
})

test('arrasto da carta ampliada com pagamento único resolve no alvo escolhido', async ({ page }) => {
  const match = createMatch(() => .25, { first: 'player' })
  Object.assign(match.sides.player, { hand: ['F01'], energy: 3, capacity: 3, turns: 3 })
  for (const slot of [0, 3]) {
    match.sides.opponent.board[slot] = { card: 'L06', health: 2, ready: false, modifiers: [] }
  }
  await resume(page, match)
  await activateHand(page.locator('.ag-hand-card'))
  const preview = page.locator('.card-preview')
  const target = page.locator('[data-combat-anchor="opponent-3"]')
  const destination = await target.boundingBox()
  expect(destination).not.toBeNull()
  await preview.hover()
  await page.mouse.down()
  await page.mouse.move(destination!.x + destination!.width / 2, destination!.y + destination!.height / 2, { steps: 8 })
  await page.mouse.up()
  await expect.poll(async () => (await savedMatch(page)).sides.opponent.board)
    .toMatchObject([{ card: 'L06', health: 2 }, null, null, null])
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('.ag-selection')).toHaveCount(0)
})

test('ler a mão durante a vez da IA permite que o turno avance', async ({ page }) => {
  const match = createMatch(() => .25, { first: 'player' })
  match.sides.player.board[0] = { card: 'L09', health: 3, ready: true, modifiers: [] }
  await resume(page, match)
  await activate(page.getByRole('button', { name: /Encerrar turno/ }))
  await activateHand(page.locator('.ag-hand-card').first())
  await expect(page.locator('.card-preview')).toBeVisible()
  await expect.poll(async () => (await savedMatch(page)).sides.player.turns, { timeout: 10_000 }).toBe(2)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: /Encerrar turno/ })).toBeEnabled()
})

test('velocidade e fim automático persistem até uma partida completa', async ({ page }) => {
  // A partida completa respeita as janelas de leitura da IA em cada jogada.
  test.setTimeout(240_000)
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  await page.goto('/')
  const options = page.getByRole('button', { name: /Opções e regras/ })
  await activate(options)
  const speed = page.getByLabel(/Velocidade das partidas/)
  const auto = page.getByLabel(/Encerrar turno automaticamente/)
  await expect(speed).toHaveValue('normal')
  await expect(auto).not.toBeChecked()
  await speed.selectOption('fast')
  await auto.check()
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key)!), profileKey))
    .toMatchObject({ speed: 'fast', autoEnd: true })
  await page.reload()
  await activate(options)
  await expect(speed).toHaveValue('fast')
  await expect(auto).toBeChecked()
  await activate(page.getByRole('button', { name: /Voltar/ }))
  await activate(page.getByRole('button', { name: 'Jogar partida' }))
  await activate(page.getByRole('button', { name: /Iniciar partida/ }))
  await activateHand(page.locator('.ag-hand-card').first())
  await activate(page.locator('.card-preview'))
  await activate(page.locator('[data-combat-anchor="player-0"]'))
  await expect.poll(async () => (await savedMatch(page)).sides.player.turns, { timeout: 30_000 }).toBe(2)
  // Depois do primeiro Lacaio, passar deliberadamente expõe o Herói à IA.
  const end = page.getByRole('button', { name: /Encerrar turno/ })
  const result = page.locator('.ag-result-panel h2')
  for (let round = 2; round <= 20; round++) {
    await expect(end.or(result)).toBeVisible({ timeout: 30_000 })
    if (await result.isVisible()) break
    await activate(end)
    await expect.poll(async () => {
      const state = await savedMatch(page)
      return state.finished || state.sides.player.turns > round
    }, { timeout: 30_000 }).toBe(true)
  }
  await expect(result).toHaveText('Derrota')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  expect(errors).toEqual([])
})
