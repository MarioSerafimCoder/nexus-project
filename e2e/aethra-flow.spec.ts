import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'
import { createMatch, defaultDeck, getCard, type Match } from '../src/game/aethra/engine.ts'

const matchKey = 'aethra-match-v1'

async function activate(locator: Locator) {
  if (test.info().project.use.hasTouch) await locator.tap()
  else await locator.click()
}

function attackMatch(): Match {
  const match = createMatch(() => .25, { first: 'opponent' })
  match.sides.opponent.hand = []
  match.sides.opponent.board = ['L06', 'L07', null, null].map(card => card
    ? { card, health: getCard(card).health!, ready: true, modifiers: [] } : null)
  return match
}

async function resume(page: Page, match: Match) {
  await page.addInitScript(({ key, state }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ match: state, difficulty: 'normal' }))
  }, { key: matchKey, state: match })
  await page.goto('/')
  await activate(page.getByRole('button', { name: 'Continuar partida' }))
}

function savedMatch(page: Page): Promise<Match> {
  return page.evaluate(key => JSON.parse(localStorage.getItem(key)!).match, matchKey)
}

test.beforeEach(async ({ page }) => {
  // Reading time must remain available even when motion is disabled.
  await page.emulateMedia({ reducedMotion: 'reduce' })
})

async function traceAttacks(page: Page) {
  await page.addInitScript(() => {
    const trace: { source: string; target: string | null; time: number }[] = []
    ;(window as Window & { aethraFlowTrace?: typeof trace }).aethraFlowTrace = trace
    new MutationObserver(() => {
      const source = document.querySelector<HTMLElement>('.ag-foe-source')?.dataset.combatAnchor
      const target = document.querySelector<HTMLElement>('.ag-foe-target')?.dataset.combatAnchor ?? null
      if (source && trace.at(-1)?.source !== source) trace.push({ source, target, time: performance.now() })
    }).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] })
  })
}

async function attackInterval(page: Page) {
  const trace = await page.evaluate(() => (window as Window & {
    aethraFlowTrace?: { source: string; target: string | null; time: number }[]
  }).aethraFlowTrace ?? [])
  const first = trace[0]
  const second = trace.find(event => event.source !== first?.source)
  expect(first).toBeDefined()
  expect(second).toBeDefined()
  expect(first?.target).toBe('player-core')
  expect(second?.target).toBe('player-core')
  return second!.time - first!.time
}

test('a IA explica cada ataque em sequência e mantém o histórico na vez do jogador', async ({ page }) => {
  await traceAttacks(page)
  await resume(page, attackMatch())
  const feed = page.getByRole('region', { name: 'Ações da IA' })
  await expect(feed).toHaveCSS('position', 'absolute')
  await expect(page.locator('.ag-foe-source')).toBeAttached()
  await expect(page.locator('.ag-foe-target')).toHaveAttribute('data-combat-anchor', 'player-core')
  await expect(page.getByRole('button', { name: 'Encerrar turno' })).toBeEnabled({ timeout: 15_000 })
  const saved = await savedMatch(page)
  expect(saved.active).toBe('player')
  expect(saved.sides.player.health).toBe(15)
  expect(await attackInterval(page)).toBeGreaterThanOrEqual(750)

  const history = feed.locator('details.ag-opponent-history')
  await activate(history.locator('summary'))
  await expect(history).toContainText('Histórico da IA')
  await expect(history).toContainText(getCard('L06').name)
  await expect(history).toContainText(getCard('L07').name)
})

test('ritmo rápido com animação preserva tempo de leitura', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.addInitScript(profile => localStorage.setItem('aethra-profile-v1', JSON.stringify(profile)), {
    hero: 'H01', secondary: 'Cinético', deck: defaultDeck(), reducedMotion: false, speed: 'fast', autoEnd: false,
  })
  await traceAttacks(page)
  await resume(page, attackMatch())
  await expect(page.getByRole('button', { name: 'Encerrar turno' })).toBeEnabled({ timeout: 15_000 })
  expect(await attackInterval(page)).toBeGreaterThanOrEqual(400)
  expect((await savedMatch(page)).sides.player.health).toBe(15)
})

test('pausar a IA impede a próxima ação e retomar conclui o turno', async ({ page }) => {
  await resume(page, attackMatch())
  const feed = page.getByRole('region', { name: 'Ações da IA' })
  await expect(page.locator('.ag-foe-source')).toBeAttached()
  await activate(feed.getByRole('button', { name: 'Pausar IA' }))
  await expect(feed.getByRole('button', { name: 'Retomar IA' })).toBeVisible()
  const paused = await savedMatch(page)
  await page.waitForTimeout(1700)
  expect((await savedMatch(page)).sides.player.health).toBe(paused.sides.player.health)
  await activate(feed.getByRole('button', { name: 'Retomar IA' }))
  await expect(page.getByRole('button', { name: 'Encerrar turno' })).toBeEnabled({ timeout: 15_000 })
  expect((await savedMatch(page)).sides.player.health).toBe(15)
  const history = page.getByRole('region', { name: 'Ações da IA' }).locator('details.ag-opponent-history')
  await activate(history.locator('summary'))
  await expect(history).toContainText(getCard('L06').name)
})

test('pausa e histórico ficam acima dos alvos em 320×568', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const match = attackMatch()
  const history = [{ kind: 'attack', turn: 1, title: 'A IA atacou', detail: 'Alvo: Herói', effects: [] }]
  await page.addInitScript(state => localStorage.setItem('aethra-match-v1', JSON.stringify(state)),
    { match, history, difficulty: 'normal' })
  await page.goto('/')
  await activate(page.getByRole('button', { name: 'Continuar partida' }))
  const pause = page.getByRole('button', { name: 'Pausar IA' })
  const tools = page.locator('.ag-opponent-tools')
  const field = page.locator('.battlefield')
  const toolBox = await tools.boundingBox(), fieldBox = await field.boundingBox()
  expect(toolBox && fieldBox).toBeTruthy()
  if (!toolBox || !fieldBox) throw new Error('Layout indisponível')
  expect(toolBox.y + toolBox.height).toBeLessThanOrEqual(fieldBox.y)
  await activate(pause)
  const historyButton = page.locator('.ag-opponent-history summary')
  await activate(historyButton)
  await expect(page.locator('.ag-opponent-history ol')).toBeVisible()
  await activate(historyButton)
  await activate(page.getByRole('button', { name: 'Retomar IA' }))
})

test('retomar uma partida salva não repete ataques já resolvidos', async ({ page }) => {
  const match = attackMatch()
  match.sides.opponent.board[1]!.ready = false
  match.sides.player.health = 16
  await resume(page, match)
  await expect(page.locator('.ag-foe-source')).toBeAttached()
  await expect.poll(async () => (await savedMatch(page)).sides.player.health).toBe(15)
  await page.reload()
  await activate(page.getByRole('button', { name: 'Continuar partida' }))
  await expect(page.getByRole('button', { name: 'Encerrar turno' })).toBeEnabled({ timeout: 15_000 })
  expect((await savedMatch(page)).sides.player.health).toBe(15)
})

test('fechar a leitura do cenário deixa a posição aliada disponível para tocar', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const match = createMatch(() => .25, { first: 'player' })
  match.scenario = { card: 'C05', owner: 'player', expiresOn: 3 }
  match.sides.player.hand = ['L06']
  match.sides.player.energy = 6
  match.sides.player.capacity = 6
  await resume(page, match)

  await activate(page.getByRole('button', { name: /Terraço de Claridade/ }))
  const scenario = page.getByRole('dialog')
  await expect(scenario.locator('.preview-copy')).toContainText('Terraço de Claridade')
  await expect(scenario.locator('.preview-copy')).toContainText('Expira no início do segundo turno')
  await activate(scenario.getByRole('button', { name: 'Fechar', exact: true }))
  await expect(scenario).toHaveCount(0)

  await activate(page.locator('.ag-hand-card'))
  await activate(page.locator('.card-preview'))
  await activate(page.locator('[data-combat-anchor="player-2"]'))
  await expect.poll(async () => (await savedMatch(page)).sides.player.board[2]?.card).toBe('L06')
})

test('a IA explica uma ação sem dano', async ({ page }) => {
  const match = createMatch(() => .25, { first: 'opponent' })
  match.sides.opponent.hand = ['A01']
  match.sides.opponent.energy = 8
  match.sides.opponent.capacity = 8
  await resume(page, match)
  await expect(page.getByRole('button', { name: 'Encerrar turno' })).toBeEnabled({ timeout: 15_000 })
  expect((await savedMatch(page)).sides.opponent.weapon?.card).toBe('A01')
  const history = page.getByRole('region', { name: 'Ações da IA' }).locator('details.ag-opponent-history')
  await activate(history.locator('summary').first())
  await expect(history).toContainText('A IA equipou ' + getCard('A01').name)
})
