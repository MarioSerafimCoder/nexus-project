import { expect, test } from '@playwright/test'
import type { CDPSession, Locator, Page } from '@playwright/test'
import { createMatch, type Match } from '../src/game/aethra/engine.ts'

const key = 'aethra-match-v1'
type Point = { x: number; y: number; id: number }
const save = (page: Page): Promise<Match> => page.evaluate(k => JSON.parse(localStorage.getItem(k)!).match, key)
async function center(locator: Locator): Promise<Point> {
  const r = await locator.boundingBox()
  if (!r) throw new Error('Controle de toque não visível')
  return { x: r.x + r.width / 2, y: r.y + r.height / 2, id: 1 }
}
async function touch(cdp: CDPSession, type: string, points: Point[]) {
  await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points })
}
async function setup(page: Page) {
  const match = createMatch(() => .25, { first: 'player' })
  Object.assign(match.sides.player, { hand: ['L06'], energy: 10, capacity: 10, reserve: 0, wear: 0, turns: 3 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(({ key, match }) => localStorage.setItem(key, JSON.stringify({ match, difficulty: 'normal' })), { key, match })
  await page.goto('/')
  await page.getByRole('button', { name: 'Continuar partida' }).tap()
  await expect(page.locator('[data-hand-drag]')).toHaveCount(1)
  const cdp = await page.context().newCDPSession(page)
  return { match, cdp }
}

test.beforeEach(({ browserName }) => {
  test.skip(browserName !== 'chromium', 'CDP tests native multi-contact touch; WebKit does not expose this transport.')
})

for (const source of ['preview', 'hand'] as const) {
  test(`${source}: segundo dedo solto não interrompe o arrasto touch principal`, async ({ page }) => {
    const { cdp } = await setup(page)
    const hand = page.locator('.hand-cards .ag-hand-card')
    if (source === 'preview') await hand.tap()
    const card = source === 'preview' ? page.locator('.card-preview') : hand
    const first = await center(card)
    const second = { ...first, x: first.x + 20, id: 2 }
    await touch(cdp, 'touchStart', [first])
    await touch(cdp, 'touchStart', [first, second])
    const moving = { ...first, y: first.y - 22 }
    await touch(cdp, 'touchMove', [moving, second])
    // For touchEnd, CDP receives the contacts being released, not those retained.
    await touch(cdp, 'touchEnd', [second])
    if (source === 'preview') await expect(card).toHaveClass(/dragging/)
    else await expect(page.locator('.hand-drag-ghost')).toHaveCount(1)
    const target = await center(page.locator('[data-combat-anchor="player-0"]'))
    await touch(cdp, 'touchMove', [target])
    await touch(cdp, 'touchEnd', [])
    await expect.poll(async () => (await save(page)).sides.player.board[0]?.card).toBe('L06')
  })

  test(`${source}: pointercancel secundário não cancela o dono do gesto touch`, async ({ page }) => {
    const { cdp } = await setup(page)
    const hand = page.locator('.hand-cards .ag-hand-card')
    if (source === 'preview') await hand.tap()
    const card = source === 'preview' ? page.locator('.card-preview') : hand
    const first = await center(card)
    await touch(cdp, 'touchStart', [first])
    await touch(cdp, 'touchMove', [{ ...first, y: first.y - 22 }])
    // CDP touchCancel cancels every contact. Dispatch just the secondary
    // PointerEvent here; the primary gesture remains native, active CDP touch.
    await card.dispatchEvent('pointercancel', { pointerId: 999, pointerType: 'touch', isPrimary: false, bubbles: true })
    if (source === 'preview') await expect(card).toHaveClass(/dragging/)
    const target = await center(page.locator('[data-combat-anchor="player-1"]'))
    await touch(cdp, 'touchMove', [target])
    await touch(cdp, 'touchEnd', [])
    await expect.poll(async () => (await save(page)).sides.player.board[1]?.card).toBe('L06')
  })

  test(`${source}: cancelamento touch primário não joga e permite novo arrasto`, async ({ page }) => {
    const { match, cdp } = await setup(page)
    const hand = page.locator('.hand-cards .ag-hand-card')
    if (source === 'preview') await hand.tap()
    const card = source === 'preview' ? page.locator('.card-preview') : hand
    const first = await center(card)
    await touch(cdp, 'touchStart', [first])
    await touch(cdp, 'touchMove', [{ ...first, y: first.y - 25 }])
    await touch(cdp, 'touchCancel', [])
    await expect(page.locator('.hand-drag-ghost')).toHaveCount(0)
    await expect(card).not.toHaveClass(/dragging/)
    expect(await save(page)).toEqual(match)
    const fresh = await center(card)
    const target = await center(page.locator('[data-combat-anchor="player-2"]'))
    await touch(cdp, 'touchStart', [fresh])
    await touch(cdp, 'touchMove', [target])
    await touch(cdp, 'touchEnd', [])
    await expect.poll(async () => (await save(page)).sides.player.board[2]?.card).toBe('L06')
  })
}

test('prévia aceita destino abaixo e lateral ao dedo, sem rota de mouse', async ({ page }) => {
  const { cdp } = await setup(page)
  await page.locator('.hand-cards .ag-hand-card').tap()
  const preview = page.locator('.card-preview')
  await expect.poll(() => preview.evaluate(element => element.getAnimations().length)).toBe(0)
  const first = await center(preview)
  first.x -= 45
  first.y -= 55
  const target = await center(page.locator('[data-combat-anchor="player-3"]'))
  expect(target.y).toBeGreaterThan(first.y)
  expect(target.x).toBeGreaterThan(first.x)
  await touch(cdp, 'touchStart', [first])
  await touch(cdp, 'touchMove', [{ ...first, x: first.x + 20 }])
  await touch(cdp, 'touchMove', [target])
  await touch(cdp, 'touchEnd', [])
  await expect.poll(async () => (await save(page)).sides.player.board[3]?.card).toBe('L06')
})
