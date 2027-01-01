import { expect, test } from '@playwright/test'
import type { CDPSession, Locator, Page } from '@playwright/test'
import { createMatch, type Match } from '../src/game/aethra/engine.ts'

const key = 'aethra-match-v1'
type Point = { x: number; y: number; id: number }
const saved = (page: Page): Promise<Match> => page.evaluate(k => JSON.parse(localStorage.getItem(k)!).match, key)
const anchor = (page: Page, name: string) => page.locator(`[data-combat-anchor="${name}"]`)
async function point(locator: Locator): Promise<Point> {
  const box = await locator.boundingBox()
  if (!box) throw new Error('Controle de ataque não visível')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 }
}
async function touch(cdp: CDPSession, type: string, touchPoints: Point[]) {
  await cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
}
async function drag(cdp: CDPSession, source: Locator, target: Locator, during?: () => Promise<void>) {
  const from = await point(source), to = await point(target)
  await touch(cdp, 'touchStart', [from])
  await touch(cdp, 'touchMove', [{ ...from, y: from.y - 18 }])
  await during?.()
  await touch(cdp, 'touchMove', [to])
  await touch(cdp, 'touchEnd', [])
}
function matchWithAttacker(): Match {
  const match = createMatch(() => .25, { first: 'player' })
  match.sides.player.hand = []
  match.sides.player.board[0] = { card: 'L09', health: 3, ready: true, modifiers: [] }
  return match
}
async function resume(page: Page, match: Match) {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(({ key, match }) => localStorage.setItem(key, JSON.stringify({ match, difficulty: 'normal' })), { key, match })
  await page.goto('/')
  await page.getByRole('button', { name: 'Continuar partida' }).tap()
  await expect(page.locator('.aethra-game')).toBeVisible()
}

test.describe('ataque por arrasto touch nativo Chromium', () => {
  test.beforeEach(({ browserName }) => {
    test.skip(browserName !== 'chromium', 'CDP is Chromium-only; this does not claim native Safari multi-touch coverage.')
  })

  test('unidade contra unidade em outra coluna aplica dano e retaliação; atacante gasto não ataca novamente', async ({ page }) => {
    const match = matchWithAttacker()
    match.sides.opponent.board[2] = { card: 'L06', health: 2, ready: true, modifiers: [] }
    await resume(page, match)
    const cdp = await page.context().newCDPSession(page)
    await drag(cdp, anchor(page, 'player-0'), anchor(page, 'opponent-2'), async () => {
      await expect(anchor(page, 'player-0')).toHaveAttribute('data-attack-dragging', 'true')
      await expect(anchor(page, 'opponent-0')).not.toHaveAttribute('data-attack-dragging', 'true')
      await expect(page.locator('[data-attack-dragging="true"]')).toHaveCount(1)
    })
    await expect.poll(async () => (await saved(page)).sides).toMatchObject({
      player: { board: [{ card: 'L09', health: 2, ready: false }, null, null, null] },
      opponent: { board: [null, null, null, null] },
    })
    await expect(page.locator('.combat-fx')).toHaveCount(0)
    const after = await saved(page)
    await drag(cdp, anchor(page, 'player-0'), anchor(page, 'opponent-core'))
    expect(await saved(page)).toEqual(after)
  })

  test('coluna livre permite soltar o atacante no Herói', async ({ page }) => {
    await resume(page, matchWithAttacker())
    const cdp = await page.context().newCDPSession(page)
    await drag(cdp, anchor(page, 'player-0'), anchor(page, 'opponent-core'))
    await expect.poll(async () => (await saved(page)).sides).toMatchObject({
      player: { board: [{ card: 'L09', health: 3, ready: false }, null, null, null] }, opponent: { health: 15 },
    })
  })

  test('Herói bloqueado pela coluna não recebe ataque; novo arrasto contra a unidade funciona', async ({ page }) => {
    const match = matchWithAttacker()
    match.sides.opponent.board[0] = { card: 'L06', health: 2, ready: false, modifiers: [] }
    await resume(page, match)
    const cdp = await page.context().newCDPSession(page)
    await drag(cdp, anchor(page, 'player-0'), anchor(page, 'opponent-core'))
    expect(await saved(page)).toEqual(match)
    await drag(cdp, anchor(page, 'player-0'), anchor(page, 'opponent-0'))
    await expect.poll(async () => (await saved(page)).sides.opponent.board[0]).toBeNull()
  })

  test('destino aliado e cancelamento não alteram a partida nem travam o próximo gesto', async ({ page }) => {
    const match = matchWithAttacker()
    match.sides.player.board[1] = { card: 'L06', health: 2, ready: false, modifiers: [] }
    await resume(page, match)
    const cdp = await page.context().newCDPSession(page)
    const attacker = anchor(page, 'player-0')
    await drag(cdp, attacker, anchor(page, 'player-1'))
    expect(await saved(page)).toEqual(match)
    const from = await point(attacker)
    await touch(cdp, 'touchStart', [from])
    await touch(cdp, 'touchMove', [{ ...from, y: from.y - 24 }])
    await touch(cdp, 'touchCancel', [])
    expect(await saved(page)).toEqual(match)
    await drag(cdp, attacker, anchor(page, 'opponent-core'))
    await expect.poll(async () => (await saved(page)).sides.opponent.health).toBe(15)
  })

  test('soltar o segundo dedo mantém o atacante do primeiro dedo', async ({ page }) => {
    await resume(page, matchWithAttacker())
    const cdp = await page.context().newCDPSession(page)
    const from = await point(anchor(page, 'player-0'))
    const secondary = { ...from, x: from.x + 10, id: 2 }
    await touch(cdp, 'touchStart', [from])
    await touch(cdp, 'touchStart', [from, secondary])
    await touch(cdp, 'touchMove', [{ ...from, y: from.y - 22 }, secondary])
    // touchEnd lists the contact being released; the primary remains active.
    await touch(cdp, 'touchEnd', [secondary])
    await touch(cdp, 'touchMove', [await point(anchor(page, 'opponent-core'))])
    await touch(cdp, 'touchEnd', [])
    await expect.poll(async () => (await saved(page)).sides.opponent.health).toBe(15)
  })

  test('fora do turno do jogador, arrasto não executa ataques', async ({ page }) => {
    const match = matchWithAttacker()
    match.active = 'opponent'
    // Freeze only timers so the AI cannot advance the seeded turn mid-assertion.
    await page.clock.install({ time: new Date('2026-12-31T12:00:00Z') })
    await page.clock.pauseAt(new Date('2026-12-31T12:00:01Z'))
    await resume(page, match)
    const cdp = await page.context().newCDPSession(page)
    await drag(cdp, anchor(page, 'player-0'), anchor(page, 'opponent-core'))
    expect(await saved(page)).toEqual(match)
  })
})

test('toques no atacante e no alvo continuam funcionando no celular', async ({ page }) => {
  const match = matchWithAttacker()
  match.sides.opponent.board[0] = { card: 'L06', health: 2, ready: false, modifiers: [] }
  await resume(page, match)
  await anchor(page, 'player-0').tap()
  await expect(anchor(page, 'opponent-0')).toHaveClass(/target/)
  await anchor(page, 'opponent-0').tap()
  await expect.poll(async () => (await saved(page)).sides.opponent.board[0]).toBeNull()
})
