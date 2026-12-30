import { expect, test } from '@playwright/test'
import type { Locator } from '@playwright/test'

const matchKey = 'aethra-match-v1'
const profileKey = 'aethra-profile-v1'

async function activate(locator: Locator) {
  if (test.info().project.use.hasTouch) await locator.tap()
  else await locator.click()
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

test('partida móvel permite ler, jogar, encerrar e retomar após a IA', async ({ page }) => {
  await page.goto('/')
  await activate(page.getByRole('button', { name: 'Jogar partida' }))
  await activate(page.getByRole('radio', { name: /Difícil/ }))
  await expect(page.getByRole('radio', { name: /Difícil/ })).toBeChecked()
  await activate(page.getByRole('button', { name: /Iniciar partida/ }))
  await expect(page.locator('.aethra-game')).toBeVisible()
  const card = page.locator('.ag-hand-card').first()
  await activate(card)
  const preview = page.locator('.ag-preview-card')
  await expect(preview).toBeVisible()
  await expect(preview).toContainText('Batedor de Trilha')
  await activate(page.getByRole('button', { name: 'Jogar carta' }))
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
  await activate(page.locator('.ag-hand-card').first())
  await expect(page.locator('.ag-preview-card')).toBeVisible()
  await activate(page.getByRole('button', { name: 'Voltar', exact: true }))
  await expect(page.locator('.ag-preview-card')).toHaveCount(0)
  await activate(page.getByRole('button', { name: 'Lobby', exact: false }).first())
  await activate(page.getByRole('button', { name: 'Nexus clássico' }))
  await expect(page.getByRole('button', { name: 'Abrir Aethra Card Game' })).toBeVisible()
  await activate(page.getByRole('button', { name: 'Abrir Aethra Card Game' }))
  await expect(page.getByRole('button', { name: 'Continuar partida' })).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('nexus-match-v1'))).toBeNull()
})
