import { expect, test } from '@playwright/test'
import { createMatch } from '../src/game/engine.ts'

test('a arena continua recebendo cliques depois de impactos e rolagem', async ({ page }) => {
  const match = createMatch(() => .5)
  match.sides.player.board[0] = { card: 'scout', health: 2, ready: true }
  match.sides.player.board[1] = { card: 'aegis', health: 4, ready: true }
  await page.addInitScript((state) => localStorage.setItem('nexus-match-v1', JSON.stringify(state)), match)
  await page.goto('/?edition=nexus')
  await page.getByRole('button', { name: 'Continuar partida' }).click()
  const first = page.locator('[data-combat-anchor="player-0"]')
  const second = page.locator('[data-combat-anchor="player-1"]')
  await first.click()
  await page.locator('[data-combat-anchor="opponent-core"]').click()
  await expect(page.locator('.combat-fx')).toHaveCount(0)
  await page.evaluate(() => window.scrollTo(0, 1))
  expect(await page.evaluate(() => ({ scroll: window.scrollY, height: document.documentElement.scrollHeight, viewport: innerHeight })))
    .toEqual({ scroll: 0, height: 900, viewport: 900 })
  await second.click()
  await expect(second).toHaveAttribute('aria-pressed', 'true')
  await page.locator('[data-combat-anchor="opponent-core"]').click()
  await expect(page.locator('.combat-fx')).toHaveCount(0)
  const state = await page.evaluate(() => JSON.parse(localStorage.getItem('nexus-match-v1')!))
  expect(state.sides.opponent.health).toBe(15)
})
