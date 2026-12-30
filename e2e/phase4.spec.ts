import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import type { PlaytestRun } from '../src/playtest.ts'

const matchKey = 'nexus-match-v1'
const ledgerKey = 'nexus-playtest-v1'
const linkKey = 'nexus-playtest-match-v1'

async function seedLedger(page: Page, runs: PlaytestRun[] = []) {
  await page.addInitScript(({ key, runs }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ version: 1, order: 0, runs }))
  }, { key: ledgerKey, runs })
}

test('teste de equilíbrio registra conclusão, nota, exportação e restaura o ensaio', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await seedLedger(page)
  await page.goto('/?edition=nexus')
  await page.getByRole('button', { name: 'Testes', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Teste de equilíbrio' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Exportar CSV' })).toBeDisabled()
  await dialog.getByRole('button', { name: 'Iniciar partida de teste' }).click()
  await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), ledgerKey))
    .toMatchObject({ runs: [{ condition: 'current', first: 'player', status: 'running' }] })

  // Prepare a winning position in the saved match, then use the normal attack control.
  await page.evaluate((key) => {
    const match = JSON.parse(localStorage.getItem(key)!)
    match.active = 'player'
    match.sides.player.board[0] = { card: 'scout', health: 2, ready: true }
    match.sides.opponent.board = [null, null, null, null]
    match.sides.opponent.health = 1
    localStorage.setItem(key, JSON.stringify(match))
  }, matchKey)
  await page.reload()
  await page.getByRole('button', { name: 'Continuar partida' }).click()
  await page.locator('[data-combat-anchor="player-0"]').click()
  await page.locator('[data-combat-anchor="opponent-core"]').click()
  await expect(page.getByText('Vitória!', { exact: true })).toBeVisible()
  await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), ledgerKey))
    .toMatchObject({ runs: [{ status: 'completed', winner: 'player' }] })

  await page.getByRole('button', { name: 'Avaliar partida' }).click()
  await expect(dialog.getByText('1 concluídas · 0 abandonadas')).toBeVisible()
  await dialog.getByRole('button', { name: 'Justiça 4 de 5' }).click()
  await expect(dialog.getByRole('button', { name: 'Justiça 4 de 5' })).toHaveAttribute('aria-pressed', 'true')
  const downloadPromise = page.waitForEvent('download')
  await dialog.getByRole('button', { name: 'Exportar CSV' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toBe('nexus-playtest.csv')
  const path = await download.path()
  expect(path).not.toBeNull()
  const csv = await readFile(path!, 'utf8')
  expect(csv).toContain('justica_1_a_5')
  expect(csv).toContain('"current","player","completed","player"')
  expect(csv).toMatch(/,"4"$/)

  await dialog.getByRole('button', { name: 'Fechar teste de equilíbrio' }).click()
  await page.reload()
  await page.getByRole('button', { name: 'Testes', exact: true }).click()
  await expect(dialog.getByRole('button', { name: 'Justiça 4 de 5' })).toHaveAttribute('aria-pressed', 'true')
  await dialog.getByRole('button', { name: 'Iniciar partida de teste' }).click()
  await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), ledgerKey))
    .toMatchObject({ runs: [{ status: 'completed', rating: 4 }, { condition: 'second-card', first: 'opponent', status: 'running' }] })
  const saved = await page.evaluate(({ matchKey, linkKey }) => ({
    match: JSON.parse(localStorage.getItem(matchKey) ?? 'null'), link: localStorage.getItem(linkKey),
  }), { matchKey, linkKey })
  expect(saved.match.first).toBe('opponent')
  expect(saved.link).toBeTruthy()
})

test('substituir um ensaio registra abandono e jogar normalmente preserva a regra padrão', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await seedLedger(page)
  await page.goto('/?edition=nexus')
  const open = () => page.getByRole('button', { name: 'Testes', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Teste de equilíbrio' })
  await open()
  await dialog.getByRole('button', { name: 'Iniciar partida de teste' }).click()
  await open()
  await expect(dialog.getByText('Iniciar o teste substituirá a partida em andamento.')).toBeVisible()
  await dialog.getByRole('button', { name: 'Substituir partida e iniciar teste' }).click()
  await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), ledgerKey))
    .toMatchObject({ runs: [{ status: 'abandoned' }, { condition: 'second-card', first: 'opponent', status: 'running' }] })
  await page.getByRole('button', { name: 'Reiniciar', exact: true }).click()
  await page.getByRole('dialog', { name: 'Reiniciar a partida?' }).getByRole('button', { name: 'Reiniciar', exact: true }).click()
  await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), ledgerKey))
    .toMatchObject({ runs: [{ status: 'abandoned' }, { status: 'abandoned' }] })
  const saved = await page.evaluate(({ matchKey, linkKey }) => ({
    match: JSON.parse(localStorage.getItem(matchKey) ?? 'null'), link: localStorage.getItem(linkKey),
  }), { matchKey, linkKey })
  expect(saved.match.active).toBe('player')
  expect(saved.match.first).toBeUndefined()
  expect(saved.match.openingBonus).toBeUndefined()
  expect(saved.link).toBeNull()
})

test('quando a IA começa, o humano recebe a compra extra ao chegar seu turno', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await seedLedger(page, [{ id: 'previous', condition: 'current', first: 'player', status: 'abandoned', started: 1, ended: 2 }])
  await page.goto('/?edition=nexus')
  await page.getByRole('button', { name: 'Testes', exact: true }).click()
  await page.getByRole('dialog', { name: 'Teste de equilíbrio' }).getByRole('button', { name: 'Iniciar partida de teste' }).click()
  await expect.poll(() => page.evaluate((key) => {
    const match = JSON.parse(localStorage.getItem(key) ?? 'null')
    return match && { first: match.first, active: match.active, bonus: match.openingBonus ?? null, cards: match.sides.player.hand.length }
  }, matchKey), { timeout: 20_000 }).toEqual({ first: 'opponent', active: 'player', bonus: null, cards: 6 })
  await expect(page.locator('.hand-card')).toHaveCount(6)
})

test('o acesso aos testes cabe em uma tela móvel estreita', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/?edition=nexus')
  const button = page.getByRole('button', { name: 'Testes', exact: true })
  const bounds = await button.boundingBox()
  expect(bounds).not.toBeNull()
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(320)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await button.click()
  await expect(page.getByRole('dialog', { name: 'Teste de equilíbrio' })).toBeVisible()
})
