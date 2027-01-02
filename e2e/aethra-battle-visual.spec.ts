import { expect, test } from '@playwright/test'
import { createMatch } from '../src/game/aethra/engine.ts'

test('combate bloqueia seleção e menu de contexto em telas de toque', async ({ page, hasTouch, browserName }) => {
  test.skip(!hasTouch, 'Proteções para telas de toque.')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const match = createMatch(() => .25, { first: 'player' })
  match.sides.player.hand = ['L06']
  match.sides.player.board[0] = { card: 'L09', health: 3, ready: true, modifiers: [] }
  await page.addInitScript(state => localStorage.setItem('aethra-match-v1', JSON.stringify({ match: state, difficulty: 'normal' })), match)
  await page.goto('/')
  await page.getByRole('button', { name: 'Continuar partida' }).tap()
  const game = page.locator('.aethra-game')
  await expect(game).toHaveCSS('user-select', 'none')
  const assertContextMenuBlocked = async (control: ReturnType<typeof page.locator>) => {
    if (browserName === 'webkit') await expect(control).toHaveCSS('-webkit-user-select', 'none')
    const allowed = await control.evaluate(element => element.dispatchEvent(
      new MouseEvent('contextmenu', { bubbles: true, cancelable: true }),
    ))
    expect(allowed).toBe(false)
  }
  await assertContextMenuBlocked(page.locator('.ag-hand-card .hand-copy strong'))
  await assertContextMenuBlocked(page.locator('.slot.ready .stats span').first())
  await page.locator('.ag-hand-card').tap()
  await expect(page.locator('.card-preview')).toBeVisible()
  await assertContextMenuBlocked(page.locator('.card-preview .card-desc'))
  await page.getByRole('button', { name: 'Fechar', exact: true }).tap()
  await expect(page.locator('.card-preview')).toHaveCount(0)
  await page.locator('.slot.ready').tap()
  await expect(page.locator('.ag-selection')).toContainText('Escolha o alvo destacado')
})

test('iPhone em retrato com altura reduzida mantém cabeçalho, campo e turno acessíveis', async ({ page, browserName }) => {
  test.skip(browserName !== 'webkit', 'Regressão de viewport no WebKit móvel.')
  await page.setViewportSize({ width: 320, height: 480 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const match = createMatch(() => .25, { first: 'player' })
  match.sides.player.hand = ['L06', 'F02', 'L02', 'L03', 'A02', 'C02', 'L04', 'L05']
  match.sides.player.board[0] = { card: 'L09', health: 3, ready: true, modifiers: [] }
  match.sides.opponent.board[0] = { card: 'L06', health: 2, ready: false, modifiers: [] }
  match.scenario = { card: 'C05', owner: 'opponent', expiresOn: 3 }
  await page.addInitScript(state => localStorage.setItem('aethra-match-v1', JSON.stringify({ match: state, difficulty: 'normal' })), match)
  await page.goto('/')
  await page.getByRole('button', { name: 'Continuar partida' }).tap()
  const attacker = page.locator('[data-combat-anchor="player-0"]')
  const target = page.locator('[data-combat-anchor="opponent-0"]')
  const end = page.getByRole('button', { name: 'Encerrar turno' })
  for (const control of [page.getByRole('button', { name: /Lobby/ }), attacker, target, end]) {
    const geometry = await control.evaluate(element => {
      const { left, top, width, height } = element.getBoundingClientRect()
      return { height, hit: element.contains(document.elementFromPoint(left + width / 2, top + height / 2)) }
    })
    expect(geometry.hit, String(control)).toBe(true)
    expect(geometry.height, String(control)).toBeGreaterThanOrEqual(40)
  }
  await attacker.tap()
  await target.tap()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('aethra-match-v1')!).match.sides.opponent.board[0])).toBeNull()
  await end.tap()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('aethra-match-v1')!).match.sides.opponent.turns)).toBe(1)
})

test('controles ficam abaixo da mão no celular e acima no desktop', async ({ page }) => {
  const match = createMatch(() => .25, { first: 'player' })
  await page.addInitScript(state => localStorage.setItem('aethra-match-v1', JSON.stringify({ match: state, difficulty: 'normal' })), match)
  for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(viewport)
    await page.goto('/')
    await page.getByRole('button', { name: 'Continuar partida' }).click()
    const hand = await page.locator('.hand-panel').boundingBox()
    const controls = await page.locator('.arena-bottom').boundingBox()
    expect(hand && controls).toBeTruthy()
    if (!hand || !controls) throw new Error('Layout indisponível')
    if (viewport.width < 650) expect(hand.y + hand.height).toBeLessThanOrEqual(controls.y + 1)
    else expect(controls.y + controls.height).toBeLessThanOrEqual(hand.y + 1)
    await expect(page.getByRole('button', { name: 'Encerrar turno' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy()
  }
})

test('arte vertical cobre a partida do cabeçalho aos controles', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const match = createMatch(() => .25, { first: 'player' })
  await page.addInitScript(state => localStorage.setItem('aethra-match-v1', JSON.stringify({ match: state, difficulty: 'normal' })), match)
  await page.goto('/')
  await page.getByRole('button', { name: 'Continuar partida' }).click()
  const game = page.locator('.aethra-game')
  await expect(game).toHaveCSS('background-image', /arena-mobile\.webp/)
  await expect(page.locator('.battlefield')).toHaveCSS('background-image', 'none')
  for (const selector of ['.arena-top', '.hand-panel', '.arena-bottom']) {
    await expect(page.locator(selector)).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  }
  const box = await game.boundingBox()
  expect(box).toMatchObject({ x: 0, y: 0, width: 390 })
  expect(box!.height).toBeGreaterThanOrEqual(844)
})

test('mão móvel em leque mantém cartas acessíveis e permite navegar sem cobrir a seleção', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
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
  expect(a && b && b.x > a.x && b.x < a.x + a.width).toBeTruthy()
  const angles = await hand.locator('.ag-hand-card').evaluateAll(cards => cards.map(card => {
    const matrix = new DOMMatrixReadOnly(getComputedStyle(card).transform)
    return Math.atan2(matrix.b, matrix.a)
  }))
  expect(angles[0]).toBeLessThan(0)
  expect(angles.at(-1)!).toBeGreaterThan(0)
  const touchPoint = await first.evaluate(card => {
    const rect = card.getBoundingClientRect()
    for (let y = Math.max(0, rect.top + 16); y < Math.min(innerHeight, rect.bottom - 12); y += 4) {
      for (let x = Math.max(0, rect.left + 8); x < Math.min(innerWidth, rect.right - 8); x += 4) {
        if (document.elementFromPoint(x, y)?.closest('.ag-hand-card') === card) return { x, y }
      }
    }
    return null
  })
  expect(touchPoint).not.toBeNull()
  if (test.info().project.use.hasTouch) await page.touchscreen.tap(touchPoint!.x, touchPoint!.y)
  else await page.mouse.click(touchPoint!.x, touchPoint!.y)
  await expect(page.locator('.card-preview')).toBeVisible()
  await page.getByRole('button', { name: 'Fechar', exact: true }).click()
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

test('selecionar ataque mantém as unidades legíveis em tela pequena', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const match = createMatch(() => .25, { first: 'player' })
  match.sides.player.hand = ['F02', 'L03', 'L04', 'A02', 'C02', 'L05', 'F03']
  match.sides.player.board[0] = { card: 'L09', health: 3, ready: true, modifiers: [] }
  match.sides.opponent.board[0] = { card: 'L06', health: 2, ready: false, modifiers: [] }
  await page.addInitScript(state => localStorage.setItem('aethra-match-v1', JSON.stringify({ match: state, difficulty: 'normal' })), match)
  await page.goto('/')
  await page.getByRole('button', { name: 'Continuar partida' }).click()
  await page.locator('[data-combat-anchor="player-0"]').click()
  await expect(page.locator('.ag-selection')).toBeVisible()
  for (const anchor of ['player-0', 'opponent-0']) {
    const unit = await page.locator(`[data-combat-anchor="${anchor}"]`).boundingBox()
    expect(unit?.height, `${anchor} deve manter espaço para a arte`).toBeGreaterThanOrEqual(65)
  }
  await page.locator('[data-combat-anchor="opponent-0"]').click()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('aethra-match-v1')!).match.sides.opponent.board[0])).toBeNull()
})

test('previsões de ataque não cobrem os retratos', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const match = createMatch(() => .25, { first: 'player' })
  match.sides.player.board[0] = { card: 'L09', health: 3, ready: true, modifiers: [] }
  match.sides.opponent.board[0] = { card: 'L06', health: 2, ready: false, modifiers: [] }
  await page.addInitScript(state => localStorage.setItem('aethra-match-v1', JSON.stringify({ match: state, difficulty: 'normal' })), match)
  await page.goto('/')
  await page.getByRole('button', { name: 'Continuar partida' }).click()
  await page.locator('[data-combat-anchor="player-0"]').click()
  const overlaps = await page.evaluate(() => {
    const portraits = [...document.querySelectorAll('.unit-art, .core-art')].map(el => el.getBoundingClientRect())
    return [...document.querySelectorAll('.ag-target-forecast')].some(el => {
      const style = getComputedStyle(el), r = el.getBoundingClientRect()
      if (style.display === 'none' || style.visibility === 'hidden' || !r.width || !r.height) return false
      return portraits.some(p => Math.min(r.right, p.right) - Math.max(r.left, p.left) > 3 &&
        Math.min(r.bottom, p.bottom) - Math.max(r.top, p.top) > 3)
    })
  })
  expect(overlaps).toBe(false)
})

for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }]) {
  test(`seleção e cancelamento mantêm alvos no lugar em ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    const match = createMatch(() => .25, { first: 'player' })
    match.sides.player.board[0] = { card: 'L09', health: 3, ready: true, modifiers: [] }
    match.sides.opponent.board[0] = { card: 'L06', health: 2, ready: false, modifiers: [] }
    await page.addInitScript(state => localStorage.setItem('aethra-match-v1', JSON.stringify({ match: state, difficulty: 'normal' })), match)
    await page.goto('/')
    await page.getByRole('button', { name: 'Continuar partida' }).click()
    await expect(page.locator('.ag-hand-toolbar')).toBeVisible()
    const target = page.locator('[data-combat-anchor="opponent-0"]')
    const before = await target.boundingBox()
    await page.locator('[data-combat-anchor="player-0"]').click()
    await expect(page.locator('.ag-selection')).toBeVisible()
    const selected = await target.boundingBox()
    await page.getByRole('button', { name: 'Cancelar' }).click()
    const canceled = await target.boundingBox()
    expect(before && selected && canceled).toBeTruthy()
    if (!before || !selected || !canceled) throw new Error('Alvo indisponível')
    for (const box of [selected, canceled]) {
      expect(Math.abs(box.x - before.x)).toBeLessThanOrEqual(1)
      expect(Math.abs(box.y - before.y)).toBeLessThanOrEqual(1)
      expect(Math.abs(box.width - before.width)).toBeLessThanOrEqual(1)
      expect(Math.abs(box.height - before.height)).toBeLessThanOrEqual(1)
    }
  })
}
