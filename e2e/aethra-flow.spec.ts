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
    const trace: { text: string; time: number }[] = []
    ;(window as Window & { aethraFlowTrace?: typeof trace }).aethraFlowTrace = trace
    new MutationObserver(() => {
      const text = document.querySelector('.ag-opponent-current')?.textContent?.trim() ?? ''
      if (text.includes('A IA atacou') && trace.at(-1)?.text !== text) trace.push({ text, time: performance.now() })
    }).observe(document, { childList: true, subtree: true, characterData: true })
  })
}

async function attackInterval(page: Page) {
  const trace = await page.evaluate(() => (window as Window & {
    aethraFlowTrace?: { text: string; time: number }[]
  }).aethraFlowTrace ?? [])
  const first = trace.find(event => event.text.includes('A IA atacou'))
  const second = trace.find(event => event.text.includes('A IA atacou') && event.text !== first?.text)
  expect(first).toBeDefined()
  expect(second).toBeDefined()
  return second!.time - first!.time
}

test('a IA explica cada ataque em sequência e mantém o histórico na vez do jogador', async ({ page }) => {
  await traceAttacks(page)
  await resume(page, attackMatch())
  const feed = page.getByRole('region', { name: 'Ações da IA' })
  const current = feed.locator('.ag-opponent-current')
  await expect(current).toContainText('A IA atacou')
  await expect(current).toContainText(/Alvo:.*herói/i)
  await expect(current).toContainText(/PV|vida/i)
  const first = await current.textContent()

  // The first action should stay readable while the second is pending.
  await page.waitForTimeout(600)
  expect(await current.textContent()).toBe(first)
  await expect(page.getByRole('button', { name: 'Encerrar turno' })).toBeEnabled({ timeout: 15_000 })
  const saved = await savedMatch(page)
  expect(saved.active).toBe('player')
  expect(saved.sides.player.health).toBe(15)
  expect(await attackInterval(page)).toBeGreaterThanOrEqual(1200)

  const history = feed.locator('details')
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
  expect(await attackInterval(page)).toBeGreaterThanOrEqual(750)
  expect((await savedMatch(page)).sides.player.health).toBe(15)
})

test('pausar a IA impede a próxima ação e retomar conclui o turno', async ({ page }) => {
  await resume(page, attackMatch())
  const feed = page.getByRole('region', { name: 'Ações da IA' })
  await expect(feed.locator('.ag-opponent-current')).toContainText('A IA atacou')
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

test('retomar uma partida salva não repete ataques já resolvidos', async ({ page }) => {
  const match = attackMatch()
  match.sides.opponent.board[1]!.ready = false
  match.sides.player.health = 16
  await resume(page, match)
  const current = page.getByRole('region', { name: 'Ações da IA' }).locator('.ag-opponent-current')
  await expect(current).toContainText('A IA atacou')
  await expect.poll(async () => (await savedMatch(page)).sides.player.health).toBe(15)
  await page.reload()
  await activate(page.getByRole('button', { name: 'Continuar partida' }))
  await expect(page.getByRole('button', { name: 'Encerrar turno' })).toBeEnabled({ timeout: 15_000 })
  expect((await savedMatch(page)).sides.player.health).toBe(15)
})

test('a IA explica uma ação sem dano', async ({ page }) => {
  const match = createMatch(() => .25, { first: 'opponent' })
  match.sides.opponent.hand = ['A01']
  match.sides.opponent.energy = 8
  match.sides.opponent.capacity = 8
  await resume(page, match)
  const current = page.getByRole('region', { name: 'Ações da IA' }).locator('.ag-opponent-current')
  await expect(current).toContainText('A IA equipou')
  await expect(current).toContainText(getCard('A01').name)
  await expect(current).toContainText(/durabilidade|equipamento|arma/i)
  await expect(page.getByRole('button', { name: 'Encerrar turno' })).toBeEnabled({ timeout: 15_000 })
  expect((await savedMatch(page)).sides.opponent.weapon?.card).toBe('A01')
})
