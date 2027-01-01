import { expect, test } from '@playwright/test'
import { createMatch } from '../src/game/aethra/engine.ts'

test('mão estreita mantém cartas legíveis e permite navegar sem cobrir a seleção', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const match = createMatch(() => .25, { first: 'player' })
  match.sides.player.hand = ['F02', 'L03', 'L04', 'A02', 'C02', 'L05', 'F03']
  match.sides.player.board[0] = { card: 'L01', health: 3, ready: true, modifiers: [] }
  await page.addInitScript(state => localStorage.setItem('aethra-match-v1', JSON.stringify({ match: state, difficulty: 'normal' })), match)
  await page.goto('/')
  await page.getByRole('button', { name: 'Continuar partida' }).click()

  const hand = page.locator('.hand-cards')
  const first = hand.locator('.ag-hand-card').first()
  const second = hand.locator('.ag-hand-card').nth(1)
  const a = await first.boundingBox(), b = await second.boundingBox()
  expect(a && b && b.x >= a.x + a.width).toBeTruthy()
  await expect(page.getByRole('button', { name: 'Cartas anteriores' })).toBeDisabled()
  await page.getByRole('button', { name: 'Próximas cartas' }).click()
  await expect.poll(() => hand.evaluate(element => element.scrollLeft)).toBeGreaterThan(0)
  await expect(page.getByRole('button', { name: 'Cartas anteriores' })).toBeEnabled()

  await page.locator('.ag-slot-main.ready').click()
  const notice = page.locator('.ag-selection')
  await expect(notice).toContainText('Escolha o alvo destacado')
  const n = await notice.boundingBox(), cards = await hand.boundingBox()
  expect(n && cards && n.y + n.height <= cards.y).toBeTruthy()
  await page.getByRole('button', { name: 'Cancelar' }).click()
  await expect(notice).toHaveCount(0)
})

test('posições vazias mostram números e distinguem alvos válidos', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  const match = createMatch(() => .25, { first: 'player' })
  match.sides.player.hand = ['L03']
  match.sides.player.energy = 3
  match.sides.player.capacity = 3
  await page.addInitScript(state => localStorage.setItem('aethra-match-v1', JSON.stringify({ match: state, difficulty: 'normal' })), match)
  await page.goto('/')
  await page.getByRole('button', { name: 'Continuar partida' }).click()
  const slots = page.locator('.ag-slot-main:not(.occupied) .slot-cross')
  await expect(slots).toHaveCount(8)
  await expect(slots.first()).toHaveCSS('visibility', 'visible')
  await expect(slots.first()).toHaveText('1')
  await page.locator('.ag-hand-card').first().click()
  await page.locator('.card-preview').click()
  const target = page.locator('.ag-slot-main.target:not(.occupied) .slot-cross').first()
  await expect(target).toContainText('＋')
})
