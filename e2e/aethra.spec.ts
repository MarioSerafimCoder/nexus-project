import { expect, test } from '@playwright/test'
import type { Locator } from '@playwright/test'
import { createMatch } from '../src/game/aethra/engine.ts'

const matchKey = 'aethra-match-v1'
const profileKey = 'aethra-profile-v1'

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

test('Aethra abre por padrão e salva a seleção de herói e deck', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Duelo de Timbres' })).toBeVisible()
  await activate(page.getByRole('button', { name: 'Deck', exact: false }))
  await expect(page.getByRole('heading', { name: 'Acervo e deck' })).toBeVisible()
  await activate(page.getByRole('button', { name: 'Cinético', exact: true }))
  await page.getByLabel('Timbre secundário').selectOption('Luminoso')
  await page.getByRole('searchbox', { name: 'Buscar carta' }).fill('Guardião da Brasa')
  await expect(page.getByText('Nenhuma carta encontrada.')).toBeVisible()
  await activate(page.getByRole('button', { name: 'Salvar deck' }))
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null'), profileKey))
    .toMatchObject({ hero: 'H02', secondary: 'Luminoso' })
  await page.reload()
  await activate(page.getByRole('button', { name: 'Deck', exact: false }))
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
  await expect(preview).toContainText('Batedor de Trilha')
  await activate(preview)
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null')?.match.sides.player.board[0]?.card, matchKey))
    .toBe('L06')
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
  await activate(page.locator('[data-combat-anchor="opponent-0"]'))
  await expect(page.locator('.combat-fx')).toBeVisible()
  await expect(page.locator('.combat-fx')).toHaveCount(0, { timeout: 10_000 })
  await expect.poll(() => page.evaluate(key => {
    const sides = JSON.parse(localStorage.getItem(key) ?? 'null')?.match.sides
    return { attacker: sides?.player.board[0], defender: sides?.opponent.board[0] }
  }, matchKey)).toMatchObject({ attacker: { card: 'L09', health: 2 }, defender: null })
})
