import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { getCard } from '../src/game/aethra/cards.ts'
import { defaultDeck, DECK_SIZE, MAX_COPIES } from '../src/game/aethra/decks.ts'

async function openDeck(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => { localStorage.removeItem('aethra-profile-v1') })
  await page.goto('/')
  await page.getByRole('button', { name: /Deck/ }).first().click()
  await expect(page.getByRole('heading', { name: 'Acervo e deck' })).toBeVisible()
}

function cardIn(page: Page, grid: 'deck-card-grid' | 'current-deck-grid', id: string) {
  return page.getByTestId(grid).locator('button[data-card-id="' + id + '"]')
}

for (const viewport of [
  { width: 320, height: 640 },
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
]) {
  test('grade e faixa de deck cabem em ' + viewport.width + 'px', async ({ page }) => {
    await page.setViewportSize(viewport)
    await openDeck(page)
    const grid = page.getByTestId('deck-card-grid')
    const current = page.getByTestId('current-deck-grid')
    await expect(grid).toBeVisible()
    await expect(current.locator('button[data-card-id]')).toHaveCount(DECK_SIZE)
    await expect(grid.locator('button[data-card-id]').first()).toBeVisible()
    const image = grid.locator('img.aethra-portrait').first()
    await expect(image).toBeVisible()
    await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true)

    const layout = await grid.evaluate(element => {
      const bounds = element.getBoundingClientRect()
      const cards = [...element.querySelectorAll('button[data-card-id]')].slice(0, 8)
        .map(card => card.getBoundingClientRect())
      return {
        display: getComputedStyle(element).display,
        columns: new Set(cards.filter(card => Math.abs(card.top - cards[0]!.top) < 2).map(card => Math.round(card.left))).size,
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        cardsInside: cards.every(card => card.left >= bounds.left - 1 && card.right <= bounds.right + 1),
      }
    })
    expect(layout.display).toBe('grid')
    expect(layout.columns).toBeGreaterThanOrEqual(2)
    expect(layout.overflow).toBeLessThanOrEqual(1)
    expect(layout.cardsInside).toBe(true)
  })
}

test('adicionar, remover, desfazer e respeitar os limites do deck', async ({ page }) => {
  await openDeck(page)
  const current = page.getByTestId('current-deck-grid')
  const copies = (id: string) => cardIn(page, 'current-deck-grid', id)
  const catalog = (id: string) => cardIn(page, 'deck-card-grid', id)
  await expect(copies('A02')).toHaveCount(1)
  await expect(copies('L01')).toHaveCount(MAX_COPIES)
  await expect(copies('L06')).toHaveCount(1)

  await copies('A02').click()
  await expect(current.locator('button[data-card-id]')).toHaveCount(DECK_SIZE - 1)
  await expect(page.getByRole('status').last()).toBeVisible()
  await page.getByRole('button', { name: 'Desfazer' }).click()
  await expect(copies('A02')).toHaveCount(1)

  await copies('A02').click()
  await catalog('L01').click()
  await expect(page.getByRole('status').filter({ hasText: /Limite de 2/ })).toBeVisible()
  await expect(copies('L01')).toHaveCount(MAX_COPIES)
  await expect(current.locator('button[data-card-id]')).toHaveCount(DECK_SIZE - 1)
  await catalog('L03').click()
  await expect(page.getByRole('status').filter({ hasText: /incompatível/ })).toBeVisible()
  await expect(copies('L03')).toHaveCount(0)
  await expect(current.locator('button[data-card-id]')).toHaveCount(DECK_SIZE - 1)
  await catalog('L06').click()
  await expect(copies('L06')).toHaveCount(2)
  await expect(current.locator('button[data-card-id]')).toHaveCount(DECK_SIZE)
  await catalog('A02').click()
  await expect(page.getByRole('status').filter({ hasText: /Deck cheio/ })).toBeVisible()
  await expect(copies('A02')).toHaveCount(0)

  await page.getByRole('tab', { name: /Deck atual/ }).click()
  await expect(page.getByTestId('current-deck-grid').locator('button[data-card-id]')).toHaveCount(DECK_SIZE)
  await expect(copies('L06')).toHaveCount(2)
  await copies('L06').first().click()
  await expect(copies('L06')).toHaveCount(1)
  await page.getByRole('button', { name: 'Desfazer' }).click()
  await expect(copies('L06')).toHaveCount(2)
  await page.getByRole('button', { name: 'Salvar deck' }).click()
  await expect(page.getByRole('heading', { name: 'Duelo de Timbres' })).toBeVisible()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('aethra-profile-v1') ?? 'null')?.deck))
    .toEqual(expect.arrayContaining(['L06', 'L06']))
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('aethra-profile-v1')!).deck as string[])
  expect(saved).toHaveLength(DECK_SIZE)
  expect(saved).not.toContain('A02')
})

test('busca, filtros e ordenação atualizam a coleção', async ({ page }) => {
  await openDeck(page)
  const filters = page.getByRole('button', { name: 'Filtros' })
  if (await filters.isVisible()) await filters.click()
  const grid = page.getByTestId('deck-card-grid')
  const cards = grid.locator('button[data-card-id]')
  await page.getByLabel('Filtrar por tipo').selectOption('unit')
  await page.getByLabel('Filtrar por timbre').selectOption('Neutro')
  await expect(cards.first()).toBeVisible()
  const ids = await cards.evaluateAll(elements => elements.map(el => el.getAttribute('data-card-id')!))
  expect(ids.every(id => getCard(id).kind === 'unit' && getCard(id).timbre === 'Neutro')).toBe(true)

  await page.getByLabel('Ordenar por').selectOption('name')
  const names = (await cards.evaluateAll(elements => elements.map(el => el.getAttribute('data-card-id')!)))
    .map(id => getCard(id).name)
  expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'pt-BR')))

  const search = page.getByRole('searchbox', { name: 'Buscar carta' })
  await search.fill(getCard('L06').name)
  await expect(cards).toHaveCount(1)
  await expect(cardIn(page, 'deck-card-grid', 'L06')).toBeVisible()
  await search.fill('carta inexistente')
  await expect(cards).toHaveCount(0)
  await expect(page.getByText(/Nenhuma carta encontrada/)).toBeVisible()
})

test('limpar invalida o deck e padrão restaura a seleção', async ({ page }) => {
  await openDeck(page)
  await page.getByRole('button', { name: 'Limpar' }).click()
  await expect(page.getByRole('button', { name: 'Salvar deck' })).toBeDisabled()
  await expect(page.getByTestId('current-deck-grid').locator('button[data-card-id]')).toHaveCount(0)
  await page.getByRole('button', { name: 'Padrão' }).click()
  await expect(page.getByTestId('current-deck-grid').locator('button[data-card-id]')).toHaveCount(defaultDeck().length)
  await expect(page.getByRole('button', { name: 'Salvar deck' })).toBeEnabled()
})


test('detalhes mostram efeitos e permitem editar a carta com teclado', async ({ page }) => {
  await openDeck(page)
  const card = getCard('F01')
  const details = page.getByRole('button', { name: 'Detalhes de ' + card.name })
  await details.click()
  const dialog = page.getByRole('dialog', { name: card.name })
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText(card.text)
  await expect(dialog).toContainText('2 no deck')
  await dialog.getByRole('button', { name: 'Remover', exact: true }).press('Enter')
  await expect(dialog).toContainText('1 no deck')
  await dialog.getByRole('button', { name: 'Adicionar', exact: true }).press('Enter')
  await expect(dialog).toContainText('2 no deck')
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(details).toBeFocused()
})

test('selecionar herói e Timbre permite desfazer a alteração', async ({ page }) => {
  await openDeck(page)
  await page.getByText('Herói e Timbres', { exact: false }).click()
  const hero = page.getByRole('button', { name: 'Cinético', exact: true })
  await hero.click()
  await expect(hero).toHaveAttribute('aria-pressed', 'true')
  await page.getByLabel('Timbre secundário').selectOption('Luminoso')
  await expect(page.getByLabel('Timbre secundário')).toHaveValue('Luminoso')
  await page.getByRole('button', { name: 'Desfazer' }).click()
  await expect(page.getByLabel('Timbre secundário')).not.toHaveValue('Luminoso')
  await expect(hero).toHaveAttribute('aria-pressed', 'true')
})


test('voltar com alterações oferece continuar ou descartar', async ({ page }) => {
  await openDeck(page)
  await page.getByRole('button', { name: 'Limpar' }).click()
  await page.getByRole('button', { name: /← Voltar/ }).click()
  const dialog = page.getByRole('dialog', { name: 'Descartar alterações?' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Continuar editando' })).toBeFocused()
  await dialog.getByRole('button', { name: 'Continuar editando' }).click()
  await expect(page.getByRole('heading', { name: 'Acervo e deck' })).toBeVisible()
  await page.getByRole('button', { name: /← Voltar/ }).click()
  await dialog.getByRole('button', { name: 'Descartar e voltar' }).click()
  await expect(page.getByRole('heading', { name: 'Duelo de Timbres' })).toBeVisible()
  await page.getByRole('button', { name: /Deck/ }).first().click()
  await expect(page.getByTestId('current-deck-grid').locator('button[data-card-id]')).toHaveCount(DECK_SIZE)
})
