import { readdir, readFile, mkdir, writeFile, access } from 'node:fs/promises'
import { basename, extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

// Run locally with an input directory containing files named H03.png, L01.png, etc.
// Existing project art and source files are never modified.
const publicRoot = fileURLToPath(new URL('../public/aethra/', import.meta.url))
const groups = {
  H: { count: 5, folder: 'heroes', max: [900, 1350], alpha: true },
  L: { count: 15, folder: 'characters', max: [720, 1080], alpha: true },
  F: { count: 5, folder: 'spells', max: [768, 1024], alpha: false },
  A: { count: 5, folder: 'weapons', max: [720, 1080], alpha: true },
  C: { count: 5, folder: 'worlds', max: [1280, 800], alpha: false },
}
const supported = new Set(['.png', '.jpg', '.jpeg', '.webp', '.avif'])
const args = process.argv.slice(2)
const help = 'Uso: node scripts/import-aethra-art.mjs --input <pasta> [--dry-run]\nArquivos: H03.png, L01.png, F01.png, A01.png, C01.png (também JPG, WebP, AVIF).'

async function exists(path) {
  try { await access(path); return true } catch (error) {
    if (error.code === 'ENOENT') return false
    throw error
  }
}

async function convert(page, source, max) {
  const data = (await readFile(source)).toString('base64')
  return page.evaluate(async ({ data, max }) => {
    const bytes = Uint8Array.from(atob(data), ch => ch.charCodeAt(0))
    const bitmap = await createImageBitmap(new Blob([bytes]))
    try {
      const scale = Math.min(1, max[0] / bitmap.width, max[1] / bitmap.height)
      const width = Math.max(1, Math.round(bitmap.width * scale))
      const height = Math.max(1, Math.round(bitmap.height * scale))
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      if (!ctx) throw new Error('Canvas indisponível')
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(bitmap, 0, 0, width, height)
      const pixels = ctx.getImageData(0, 0, width, height).data
      let transparent = 0
      let visible = 0
      for (let i = 3; i < pixels.length; i += 4) {
        if (pixels[i] < 250) transparent++
        if (pixels[i] > 8) visible++
      }
      const encoded = canvas.toDataURL('image/webp', 0.9)
      if (!encoded.startsWith('data:image/webp;base64,')) throw new Error('WebP indisponível')
      return { width, height, transparent: transparent / (width * height), visible: visible / (width * height), encoded: encoded.split(',')[1] }
    } finally { bitmap.close() }
  }, { data, max })
}

async function main() {
  if (args.includes('--help') || args.includes('-h')) { console.log(help); return }
  const index = args.indexOf('--input')
  if (index < 0 || !args[index + 1] || args[index + 1].startsWith('--') || args.some((arg, i) => i !== index && i !== index + 1 && arg !== '--dry-run')) {
    console.error(help); process.exitCode = 1; return
  }
  const input = resolve(args[index + 1])
  const files = await readdir(input, { withFileTypes: true })
  const candidates = new Map()
  for (const file of files) {
    if (!file.isFile() || !supported.has(extname(file.name).toLowerCase())) continue
    const id = basename(file.name, extname(file.name)).toUpperCase()
    const match = /^([HLFAC])(\d{2})$/.exec(id)
    if (!match || +match[2] < 1 || +match[2] > groups[match[1]].count) continue
    const list = candidates.get(id) ?? []
    list.push(join(input, file.name))
    candidates.set(id, list)
  }
  if (!candidates.size) { console.error('Nenhuma imagem com ID válido encontrada.'); process.exitCode = 1; return }
  const browser = await chromium.launch()
  let errors = 0
  try {
    const page = await browser.newPage()
    for (const [id, sources] of [...candidates].sort(([a], [b]) => a.localeCompare(b))) {
      try {
        if (sources.length !== 1) throw new Error('mais de um arquivo de origem para o mesmo ID')
        const group = groups[id[0]]
        const folder = join(publicRoot, group.folder)
        const destination = join(folder, `${id}.webp`)
        const old = await Promise.all([...supported].map(ext => exists(join(folder, `${id}${ext}`))))
        if (old.some(Boolean)) { console.log(`${id}: ignorado, já existe arte no projeto`); continue }
        const result = await convert(page, sources[0], group.max)
        if (result.visible < 0.01) throw new Error('imagem vazia')
        if (group.alpha && result.transparent < 0.01) throw new Error('transparência insuficiente para figura isolada; prepare o recorte antes de importar')
        const buffer = Buffer.from(result.encoded, 'base64')
        if (!args.includes('--dry-run')) {
          await mkdir(folder, { recursive: true })
          await writeFile(destination, buffer, { flag: 'wx' })
        }
        console.log(`${id}: ${result.width}×${result.height}, ${Math.round(buffer.length / 1024)} KiB, alfa ${(result.transparent * 100).toFixed(1)}% → ${destination}${args.includes('--dry-run') ? ' (simulação)' : ''}`)
      } catch (error) {
        errors++
        console.error(`${id}: ${error.message}`)
      }
    }
  } finally { await browser.close() }
  if (errors) process.exitCode = 1
}

main().catch(error => { console.error(error.message); process.exitCode = 1 })
