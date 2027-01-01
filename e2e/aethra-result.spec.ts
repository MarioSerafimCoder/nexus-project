import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { createMatch, getCard } from '../src/game/aethra/engine.ts'
import type { Match } from '../src/game/aethra/engine.ts'

async function resume(page: Page, match: Match) {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(saved => localStorage.setItem('aethra-match-v1', JSON.stringify({
    match: saved, difficulty: 'hard',
  })), match)
  await page.goto('/')
  await page.getByRole('button', { name: 'Continuar partida' }).click()
}

test('vitória permite examinar a mesa, reabrir o resultado e voltar ao lobby', async ({ page }) => {
  const match = createMatch(() => .25, { first: 'player' })
  match.sides.player.board[0] = { card: 'L02', health: getCard('L02').health!, ready: true, modifiers: [] }
  match.sides.opponent.health = 1
  await resume(page, match)
  await page.locator('[data-combat-anchor="player-0"]').click()
  await page.locator('[data-combat-anchor="opponent-core"]').click()

  const panel = page.getByRole('region', { name: 'Resultado da partida' })
  const title = panel.getByRole('status')
  await expect(title).toHaveText('Vitória')
  await expect(title).toBeFocused()
  await expect(panel).toHaveAttribute('aria-describedby', /.+/)
  const bounds = await panel.boundingBox()
  const viewport = page.viewportSize()!
  expect(bounds!.x).toBeGreaterThanOrEqual(0)
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(viewport.width)
  const inspect = panel.getByRole('button', { name: 'Ver mesa' })
  const exit = panel.getByRole('button', { name: 'Voltar ao lobby' })
  for (const button of [inspect, exit]) {
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  }
  await inspect.click()
  await expect(panel).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Ver resultado' })).toBeFocused()
  await page.getByRole('button', { name: 'Ver resultado' }).click()
  await expect(title).toHaveText('Vitória')
  await expect(title).toBeFocused()
  await exit.click()
  await expect(page.getByRole('heading', { name: 'Duelo de Timbres' })).toBeVisible()
})

test('derrota da IA apresenta resultado acessível e permite voltar ao lobby', async ({ page }) => {
  const match = createMatch(() => .25, { first: 'opponent' })
  match.sides.opponent.board[0] = { card: 'L02', health: getCard('L02').health!, ready: true, modifiers: [] }
  match.sides.opponent.hand = []
  match.sides.player.health = 1
  await resume(page, match)

  const panel = page.getByRole('region', { name: 'Resultado da partida' })
  await expect(panel.getByRole('status')).toHaveText('Derrota', { timeout: 15_000 })
  await expect(panel.getByRole('status')).toBeFocused()
  await panel.getByRole('button', { name: 'Voltar ao lobby' }).click()
  await expect(page.getByRole('heading', { name: 'Duelo de Timbres' })).toBeVisible()
})

test('empate simultâneo apresenta o resultado correspondente', async ({ page }) => {
  const match = createMatch(() => .25, { first: 'player' })
  match.sides.player.health = 1
  match.sides.opponent.health = 1
  match.sides.player.wear = 4
  match.sides.opponent.wear = 4
  match.sides.player.board[0] = { card: 'L11', health: 1, ready: true, modifiers: [] }
  match.sides.opponent.board[0] = { card: 'L11', health: 1, ready: true, modifiers: [] }
  await resume(page, match)
  await page.locator('[data-combat-anchor="player-0"]').click()
  await page.locator('[data-combat-anchor="opponent-0"]').click()
  const panel = page.getByRole('region', { name: 'Resultado da partida' })
  await expect(panel.getByRole('status')).toHaveText('Empate')
  await expect(page.locator('.field-row').first()).toHaveAttribute('inert', '')
  await panel.getByRole('button', { name: 'Ver mesa' }).click()
  await expect(page.locator('.field-row').first()).not.toHaveAttribute('inert', '')
})
