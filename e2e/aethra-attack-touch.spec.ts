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

  test('soltar sobre o histórico aberto não ataca a unidade coberta', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const match = matchWithAttacker()
    match.sides.opponent.board[3] = { card: 'L06', health: 2, ready: false, modifiers: [] }
    const history = [{ kind: 'play', turn: 1, title: 'Lacaio adversário', detail: 'O Lacaio entrou na quarta posição',
      effects: ['O Lacaio ocupa a quarta posição', 'A próxima ação pode escolher outro alvo'] }]
    await page.addInitScript(({ key, match, history }) => {
      localStorage.setItem(key, JSON.stringify({ match, difficulty: 'normal', history }))
    }, { key, match, history })
    await page.goto('/')
    await page.getByRole('button', { name: 'Continuar partida' }).tap()
    const historyButton = page.locator('.ag-opponent-history > summary')
    await historyButton.tap()
    const cdp = await page.context().newCDPSession(page)
    const attacker = anchor(page, 'player-0')
    const target = anchor(page, 'opponent-3')
    const [unit, panel] = await Promise.all([target.boundingBox(), page.locator('.ag-opponent-history ol').boundingBox()])
    if (!unit || !panel) throw new Error('Unidade ou histórico fora da tela')
    const to = {
      x: (Math.max(unit.x, panel.x) + Math.min(unit.x + unit.width, panel.x + panel.width)) / 2,
      y: (Math.max(unit.y, panel.y) + Math.min(unit.y + unit.height, panel.y + panel.height)) / 2,
      id: 1,
    }
    expect(await page.evaluate(({ x, y }) => Boolean(document.elementFromPoint(x, y)?.closest('.ag-opponent-history ol')), to)).toBe(true)
    const from = await point(attacker)
    await touch(cdp, 'touchStart', [from])
    await touch(cdp, 'touchMove', [{ ...from, y: from.y - 18 }])
    await touch(cdp, 'touchMove', [to])
    await touch(cdp, 'touchEnd', [])
    expect(await saved(page)).toEqual(match)
    await historyButton.press('Enter')
    await expect(page.locator('.ag-opponent-history')).not.toHaveAttribute('open', '')
    const exposed = await point(target)
    expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('[data-combat-anchor]')?.getAttribute('data-combat-anchor'), exposed)).toBe('opponent-3')
    await drag(cdp, attacker, target, async () => {
      await expect(attacker).toHaveAttribute('data-attack-dragging', 'true')
    })
    await expect.poll(async () => (await saved(page)).sides.opponent.board[3]).toBeNull()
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

test('interromper a página cancela a mira e permite atacar por toque', async ({ page, browserName }) => {
  test.skip(browserName !== 'webkit', 'Auditoria de interrupção no WebKit com perfil de iPhone.')
  const match = matchWithAttacker()
  match.sides.opponent.board[0] = { card: 'L06', health: 2, ready: false, modifiers: [] }
  await resume(page, match)
  const attacker = anchor(page, 'player-0')
  const target = anchor(page, 'opponent-0')
  const from = await point(attacker)
  const to = await point(target)
  // WebKit exposes actual taps but no touch-move transport. Run the shared
  // pointer handlers with mouse input, then resume with a touchscreen tap.
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 3 })
  await expect(page.locator('.ag-attack-guide')).toBeVisible()
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })))
  await expect(page.locator('.ag-attack-guide')).toHaveCount(0)
  await page.mouse.up()
  expect(await saved(page)).toEqual(match)
  await attacker.tap()
  await expect(target).toHaveClass(/target/)
  await target.tap()
  await expect.poll(async () => (await saved(page)).sides.opponent.board[0]).toBeNull()
})

for (const source of ['mão', 'prévia'] as const) {
  test(`interromper o arrasto de carta da ${source} preserva a carta na mão`, async ({ page, browserName }) => {
    test.skip(browserName !== 'webkit', 'Auditoria de interrupção no WebKit com perfil de iPhone.')
    const match = matchWithAttacker()
    match.sides.player.hand = ['L06']
    match.sides.player.energy = 10
    await resume(page, match)
    if (source === 'prévia') await page.locator('.ag-hand-card').tap()
    const card = page.locator(source === 'mão' ? '.ag-hand-card' : '.card-preview')
    const from = await point(card)
    const to = await point(anchor(page, 'player-2'))
    const dragging = page.locator(source === 'mão' ? '.hand-drag-ghost' : '.card-preview.dragging')
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(to.x, to.y, { steps: 3 })
    await expect(dragging).toBeVisible()
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })))
    await expect(dragging).toHaveCount(0)
    await page.mouse.up()
    expect(await saved(page)).toEqual(match)
    if (source === 'mão') await card.tap()
    await page.locator('.card-preview').tap()
    await anchor(page, 'player-2').tap()
    await expect.poll(async () => (await saved(page)).sides.player.board[2]?.card).toBe('L06')
  })
}

test('girar o iPhone durante a mira cancela o arrasto', async ({ page, browserName }) => {
  test.skip(browserName !== 'webkit', 'Auditoria de rotação no WebKit com perfil de iPhone.')
  const match = matchWithAttacker()
  await resume(page, match)
  const from = await point(anchor(page, 'player-0'))
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x, from.y - 25)
  const guide = page.locator('.ag-attack-guide')
  await expect(guide).toBeVisible()
  const portrait = page.viewportSize()!
  await page.setViewportSize({ width: portrait.height, height: portrait.width })
  await expect(guide).toHaveCount(0)
  await page.mouse.up()
  expect(await saved(page)).toEqual(match)
})
