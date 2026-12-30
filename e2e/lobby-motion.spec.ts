import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

// Include pseudo-elements, which carry the lobby's decorative motion.
async function lobbyMotion(page: Page) {
  return page.locator('.player-lobby').evaluate((lobby) => {
    const elements = [lobby, ...lobby.querySelectorAll('*')]
    return elements.flatMap((element) => ['', '::before', '::after'].flatMap((pseudo) => {
      const style = getComputedStyle(element, pseudo || null)
      if (style.animationName === 'none') return []
      const durations = style.animationDuration.split(',').map((duration) => {
        const value = duration.trim()
        return parseFloat(value) * (value.endsWith('ms') ? 1 : 1000)
      })
      return durations.some((duration) => duration > 1) ? [`${element.className}${pseudo}: ${style.animationName}`] : []
    }))
  })
}

test('o lobby tem movimento ambiente e mantém os controles navegáveis', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/?edition=nexus')
  await expect(page.getByRole('heading', { name: 'Central de comando' })).toBeVisible()
  await expect(page.locator('.pl-hero-art')).toHaveCSS('animation-name', /pl-hero-drift/)
  await expect.poll(async () => (await lobbyMotion(page)).length).toBeGreaterThan(0)

  const play = page.getByRole('button', { name: /Jogar partida/ })
  await play.focus()
  await expect(play).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Jogar partida' })).toBeVisible()
  await page.getByRole('radio', { name: /Difícil/ }).click()
  await expect(page.getByRole('radio', { name: /Difícil/ })).toBeChecked()
  await page.getByRole('button', { name: 'Voltar ao lobby' }).click()
  await page.getByRole('button', { name: /Deck Montar/ }).click()
  await expect(page.getByRole('heading', { name: 'Acervo e deck' })).toBeVisible()
})

test('preferência do sistema reduz a animação do lobby', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?edition=nexus')
  await expect(page.getByRole('button', { name: /Jogar partida/ })).toBeVisible()
  expect(await lobbyMotion(page)).toEqual([])
  await page.getByRole('button', { name: /Opções Preferências/ }).click()
  await expect(page.getByRole('checkbox', { name: /Reduzir animações/ })).toBeVisible()
  expect(await lobbyMotion(page)).toEqual([])
})

test('opção de reduzir animações também desativa o movimento ambiente', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/?edition=nexus')
  await page.getByRole('button', { name: /Opções Preferências/ }).click()
  await page.getByRole('checkbox', { name: /Reduzir animações/ }).check()
  await page.getByRole('button', { name: 'Voltar ao lobby' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-reduced-motion', 'true')
  expect(await lobbyMotion(page)).toEqual([])
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-reduced-motion', 'true')
  expect(await lobbyMotion(page)).toEqual([])
})

test('controles do lobby não geram rolagem horizontal em tela estreita', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/?edition=nexus')
  for (const name of [/Jogar partida/, /Deck Montar/, /Opções Preferências/]) {
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
    await page.getByRole('button', { name }).click()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
    await page.getByRole('button', { name: 'Voltar ao lobby' }).click()
  }
})

test('hover oferece feedback visual quando há ponteiro preciso', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/?edition=nexus')
  const finePointer = await page.evaluate(() => matchMedia('(hover: hover) and (pointer: fine)').matches)
  test.skip(!finePointer, 'Hover disponível apenas com ponteiro preciso')
  const play = page.getByRole('button', { name: /Jogar partida/ })
  const before = await play.evaluate((element) => getComputedStyle(element).borderColor)
  await play.hover()
  await expect.poll(() => play.evaluate((element) => getComputedStyle(element).borderColor)).not.toBe(before)
})

test('hover não desloca controles com movimento reduzido', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?edition=nexus')
  const finePointer = await page.evaluate(() => matchMedia('(hover: hover) and (pointer: fine)').matches)
  test.skip(!finePointer, 'Hover disponível apenas com ponteiro preciso')
  const play = page.getByRole('button', { name: /Jogar partida/ })
  const before = await play.evaluate((element) => getComputedStyle(element).transform)
  await play.hover()
  await expect(play).toHaveCSS('transform', before)
  await play.click()
  await expect(page.getByRole('heading', { name: 'Jogar partida' })).toBeVisible()
})

test('a arte acompanha o mouse e retorna ao sair quando há ponteiro preciso', async ({ page }) => {
  await page.goto('/?edition=nexus')
  const finePointer = await page.evaluate(() => matchMedia('(hover: hover) and (pointer: fine)').matches)
  test.skip(!finePointer, 'Paralaxe disponível apenas com ponteiro preciso')
  const hero = page.locator('.pl-hero')
  const bounds = await hero.boundingBox()
  expect(bounds).not.toBeNull()
  await page.mouse.move(bounds!.x + bounds!.width * .8, bounds!.y + bounds!.height * .7)
  await expect.poll(() => hero.evaluate((element) => (element as HTMLElement).style.getPropertyValue('--pl-pointer-x'))).not.toBe('')
  await page.mouse.move(0, 0)
  await expect.poll(() => hero.evaluate((element) => (element as HTMLElement).style.getPropertyValue('--pl-pointer-x'))).toBe('')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.mouse.move(bounds!.x + bounds!.width * .8, bounds!.y + bounds!.height * .7)
  expect(await hero.evaluate((element) => (element as HTMLElement).style.getPropertyValue('--pl-pointer-x'))).toBe('')
})
