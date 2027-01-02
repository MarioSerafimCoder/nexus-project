import { expect, test } from '@playwright/test'
import { createMatch, getCard } from '../src/game/aethra/engine.ts'

test('feitiço mostra a carta e o alvo sem abrir um painel durante o impacto', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const match = createMatch(() => .25, { first: 'player' })
  Object.assign(match.sides.player, { hand: ['F02'], energy: 3, capacity: 3 })
  match.sides.player.board[0] = { card: 'L02', health: getCard('L02').health!, ready: true, modifiers: [] }
  await page.addInitScript(state => {
    localStorage.setItem('aethra-match-v1', JSON.stringify({ match: state, difficulty: 'normal' }))
  }, match)
  await page.goto('/')
  await page.getByRole('button', { name: 'Continuar partida' }).click()
  await page.keyboard.press('Tab')
  const handCard = page.locator('.ag-hand-card').first()
  await handCard.focus()
  await expect(handCard).toHaveCSS('outline-width', '2px')
  await handCard.press('Enter')
  await page.locator('.card-preview').press('Enter')
  await page.locator('[data-combat-anchor="player-0"]').press('Enter')
  const cue = page.locator('.aethra-cast-sigil')
  await expect(cue).toBeAttached()
  expect(await cue.evaluate(element => Boolean(element.closest('[aria-hidden="true"]')))).toBe(true)
  await expect(page.locator('.motion-reveal')).toHaveCount(0)
  await expect(page.locator('.aethra-target-pulse')).toBeAttached()
  const geometry = await cue.evaluate(element => {
    const rect = element.getBoundingClientRect()
    return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right, width: innerWidth, height: innerHeight }
  })
  expect(geometry.top).toBeGreaterThanOrEqual(0)
  expect(geometry.bottom).toBeLessThanOrEqual(geometry.height)
  expect(geometry.left).toBeGreaterThanOrEqual(0)
  expect(geometry.right).toBeLessThanOrEqual(geometry.width)
})

test('fechar leitura da carta devolve o foco à mão sem jogar', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const match = createMatch(() => .25, { first: 'player' })
  Object.assign(match.sides.player, { hand: ['F02'], energy: 3, capacity: 3 })
  await page.addInitScript(state => {
    localStorage.setItem('aethra-match-v1', JSON.stringify({ match: state, difficulty: 'normal' }))
  }, match)
  await page.goto('/')
  await page.getByRole('button', { name: 'Continuar partida' }).click()
  const card = page.locator('.ag-hand-card').first()
  await card.click()
  await page.getByRole('button', { name: 'Fechar', exact: true }).click()
  await expect(page.locator('.card-preview')).toHaveCount(0)
  await expect(card).toBeFocused()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('aethra-match-v1')!).match.sides.player.hand)).toEqual(['F02'])
})

test('cartas preservam a identidade enquanto o feitiço resolve', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const match = createMatch(() => .25, { first: 'player' })
  Object.assign(match.sides.player, { hand: ['F02', 'L06'], energy: 3, capacity: 3 })
  match.sides.player.board[0] = { card: 'L02', health: getCard('L02').health!, ready: true, modifiers: [] }
  await page.addInitScript(state => {
    localStorage.setItem('aethra-match-v1', JSON.stringify({ match: state, difficulty: 'normal' }))
  }, match)
  await page.goto('/')
  await page.getByRole('button', { name: 'Continuar partida' }).click()

  const cards = page.locator('.ag-hand-card')
  const readIds = () => cards.evaluateAll(items => items.map(item => item.getAttribute('data-hand-instance')))
  const before = await readIds()
  await cards.first().press('Enter')
  await page.locator('.card-preview').press('Enter')
  await page.locator('[data-combat-anchor="player-0"]').press('Enter')

  await expect(page.locator('.aethra-cast-sigil')).toBeAttached()
  expect(await readIds()).toEqual(before)
  await expect.poll(readIds).toEqual([before[1]])
})

for (const viewport of [{ width: 320, height: 568 }, { width: 568, height: 320 }]) {
  test(`leitura de carta longa cabe em ${viewport.width}×${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const match = createMatch(() => .25, { first: 'player' })
    Object.assign(match.sides.player, { hand: ['F04'], energy: 3, capacity: 3 })
    await page.addInitScript(state => {
      localStorage.setItem('aethra-match-v1', JSON.stringify({ match: state, difficulty: 'normal' }))
    }, match)
    await page.goto('/')
    await page.getByRole('button', { name: 'Continuar partida' }).click()
    await page.locator('.ag-hand-card').first().click()
    const geometry = await page.locator('.card-preview').evaluate(card => {
      const bounds = card.getBoundingClientRect()
      const copy = card.querySelector('.preview-copy')!.getBoundingClientRect()
      return { cardTop: bounds.top, cardBottom: bounds.bottom, copyTop: copy.top, copyBottom: copy.bottom }
    })
    expect(geometry.copyTop).toBeGreaterThanOrEqual(geometry.cardTop)
    expect(geometry.copyBottom).toBeLessThanOrEqual(geometry.cardBottom + 1)
  })
}
