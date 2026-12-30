import { expect, test } from '@playwright/test'
import { createMatch } from '../src/game/engine.ts'

const saveKey = 'nexus-match-v1'

test.beforeEach(async ({ page }) => {
  const match = createMatch(() => .5)
  match.sides.player.hand = ['scout', 'scout', 'pulse']
  match.sides.player.energy = 3
  match.sides.player.capacity = 3
  await page.addInitScript(({ key, state }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(state))
  }, { key: saveKey, state: match })
  await page.goto('/?edition=nexus')
  await page.getByRole('button', { name: 'Continuar partida' }).tap()
  await expect(page.locator('.hand-card')).toHaveCount(3)
})

test('a segunda cópia mantém o mesmo elemento ao jogar a primeira', async ({ page }) => {
  const second = page.locator('.hand-card').nth(1)
  const instance = await second.getAttribute('data-hand-instance')
  const element = await second.elementHandle()
  expect(instance).not.toBeNull()
  expect(element).not.toBeNull()

  await page.locator('.hand-card').first().tap({ position: { x: 10, y: 15 } })
  await page.locator('.card-preview').tap()
  await expect(page.locator('.combat-fx')).toBeVisible()
  await expect(page.locator('.combat-fx')).toHaveCount(0)
  await expect(page.locator('.hand-card')).toHaveCount(2)
  const retained = page.locator(`[data-hand-instance="${instance}"]`)
  await expect(retained).toHaveCount(1)
  expect(await element!.evaluate((node, id) => node === document.querySelector(`[data-hand-instance="${id}"]`), instance)).toBe(true)
})

test('toques rápidos na confirmação aplicam uma única jogada', async ({ page }) => {
  await page.locator('.hand-card').first().tap({ position: { x: 10, y: 15 } })
  const preview = page.locator('.card-preview')
  await expect(preview).toBeVisible()
  await preview.evaluate(async (element) => {
    await Promise.all(element.getAnimations().map((animation) => animation.finished))
  })
  const bounds = await preview.boundingBox()
  expect(bounds).not.toBeNull()
  const x = bounds!.x + bounds!.width / 2
  const y = bounds!.y + bounds!.height / 2
  await preview.tap()
  await page.touchscreen.tap(x, y)
  await expect(page.locator('.combat-fx')).toHaveCount(0)
  await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), saveKey))
    .toMatchObject({ sides: { player: { hand: ['scout', 'pulse'], energy: 2 } } })
  const state = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), saveKey)
  expect(state.sides.player.board.filter(Boolean)).toHaveLength(1)
})

test('reiniciar durante o impacto cancela a jogada anterior', async ({ page }) => {
  await page.locator('.hand-card').first().tap({ position: { x: 10, y: 15 } })
  await page.locator('.card-preview').tap()
  await expect(page.locator('.combat-fx')).toBeVisible()
  await page.getByRole('button', { name: 'Reiniciar', exact: true }).tap()
  const dialog = page.getByRole('dialog', { name: 'Reiniciar a partida?' })
  await expect(dialog).toBeVisible()
  await expect(page.locator('.combat-fx')).toBeVisible()
  await dialog.getByRole('button', { name: 'Reiniciar', exact: true }).tap()
  await expect(page.locator('.draw-layer')).toHaveCount(0, { timeout: 10_000 })
  const state = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), saveKey)
  expect(state.active).toBe('player')
  expect(state.turn).toBe(1)
  expect(state.sides.player.board.every((unit: unknown) => unit === null)).toBe(true)
  expect(state.log).toEqual(['Partida iniciada. Você joga primeiro.'])
  await expect(page.locator('.combat-fx')).toHaveCount(0)
})

test('compras duplicadas recebem IDs distintos e sobrevivem à recarga', async ({ page }) => {
  const match = createMatch(() => .5)
  match.sides.player.hand = ['relay', 'scout', 'scout']
  match.sides.player.deck = ['scout', 'scout']
  match.sides.player.energy = match.sides.player.capacity = 2
  await page.addInitScript(({ key, state }) => {
    if (sessionStorage.getItem('duplicate-draw-fixture')) return
    localStorage.setItem(key, JSON.stringify(state))
    sessionStorage.setItem('duplicate-draw-fixture', '1')
  }, { key: saveKey, state: match })
  await page.reload()
  await page.getByRole('button', { name: 'Continuar partida' }).tap()
  await expect(page.locator('.hand-card').first()).toHaveAccessibleName(/Relé de Dados/)
  const oldIds = await page.locator('.hand-card').evaluateAll((cards) => cards.slice(1).map((card) => card.getAttribute('data-hand-instance')))
  await page.locator('.hand-card').first().tap({ position: { x: 10, y: 15 } })
  await page.locator('.card-preview').tap()
  await expect(page.locator('.draw-layer')).toBeVisible()
  await expect(page.locator('.draw-layer')).toHaveCount(0, { timeout: 15_000 })
  const ids = await page.locator('.hand-card').evaluateAll((cards) => cards.map((card) => card.getAttribute('data-hand-instance')))
  expect(ids).toHaveLength(4)
  expect(ids.slice(0, 2)).toEqual(oldIds)
  expect(new Set(ids).size).toBe(4)
  await page.reload()
  await page.getByRole('button', { name: 'Continuar partida' }).tap()
  await expect(page.locator('.hand-card')).toHaveCount(4)
  expect(await page.locator('.hand-card').evaluateAll((cards) => cards.map((card) => card.getAttribute('data-hand-instance')))).toEqual(ids)
})
