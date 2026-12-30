import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const svg = readFileSync(new URL('../public/aethra-icon.svg', import.meta.url), 'utf8')
const browser = await chromium.launch()
try {
  for (const size of [192, 512]) {
    const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 })
    await page.setContent(`<style>html,body{margin:0;width:100%;height:100%;overflow:hidden}svg{display:block;width:100%;height:100%}</style>${svg}`)
    await page.screenshot({ path: fileURLToPath(new URL(`../public/aethra-icon-${size}.png`, import.meta.url)), omitBackground: true })
    await page.close()
  }
} finally {
  await browser.close()
}
