import { expect, test } from '@playwright/test'

test('miniaturas do acervo ocupam a janela e o herói escolhido fica identificado', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.getByRole('button', { name: 'Deck', exact: false }).first().click()
  const art = page.getByTestId('deck-card-grid').locator('.ag-collection-art').first()
  const image = art.locator('img.aethra-portrait')
  await expect(image).toBeVisible()
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true)
  const sizes = await art.evaluate(el => {
    const box = el.getBoundingClientRect()
    const image = el.querySelector('img')!.getBoundingClientRect()
    return { width: box.width, height: box.height, imageWidth: image.width, imageHeight: image.height }
  })
  expect(sizes.imageWidth).toBeGreaterThanOrEqual(sizes.width - 2)
  expect(sizes.imageHeight).toBeGreaterThanOrEqual(sizes.height - 2)
  await page.locator('.ad-hero-settings summary').click()
  await page.getByRole('button', { name: 'Cinético', exact: true }).click()
  await expect(page.locator('.ad-hero-settings summary')).toContainText('Vetor de Marcha')
})

test('telas do lobby não transbordam em 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/')
  for (const name of ['Deck', 'Opções e regras', 'Jogar partida']) {
    await page.getByRole('button', { name: name === 'Deck' ? /Deck/ : name }).first().click()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
    await page.getByRole('button', { name: /Voltar/ }).click()
  }
})
