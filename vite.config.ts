import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// Public files keep their stable URLs. Discover only actual card illustrations,
// without importing or duplicating the files in the JavaScript bundle.
function cardArtPaths(): string[] {
  return ['heroes', 'characters', 'spells', 'weapons', 'worlds'].flatMap(directory => {
    try {
      return readdirSync(`public/aethra/${directory}`, { withFileTypes: true })
        .filter(entry => entry.isFile() && /^[HLFAC]\d{2}\.(png|webp)$/i.test(entry.name))
        .map(entry => `/aethra/${directory}/${entry.name}`)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
      throw error
    }
  }).sort()
}

function offlineAssets(): Plugin {
  const artFiles = (directory: string): string[] => readdirSync(`public/${directory}`, { withFileTypes: true })
    .flatMap(entry => entry.isDirectory() ? artFiles(`${directory}/${entry.name}`) : [`${directory}/${entry.name}`])
  return {
    name: 'nexus-offline',
    apply: 'build',
    generateBundle(_options, bundle) {
      const publicFiles = ['cards.jpg', 'arena.svg', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png',
        'aethra-arena.svg', 'aethra-icon.svg', 'aethra-icon-192.png', 'aethra-icon-512.png', ...artFiles('aethra').sort()]
      // Keep initial offline support small as the illustration library grows.
      // New card art is cached when first viewed; the original portraits stay eager.
      const cardPaths = new Set([
        ...cardArtPaths().filter(path => !/\/H0[12]\.png$/.test(path)),
        ...publicFiles.filter(path => /^aethra\/frames\/(hero|spell|neutral)-[a-z]+\.png$/.test(path)).map(path => `/${path}`),
      ])
      const files = [...[...Object.keys(bundle), ...publicFiles].map((file) => `/${file}`).filter(path => !cardPaths.has(path)), '/']
      const version = createHash('sha256')
      version.update(Object.keys(bundle).join('|'))
      version.update(readFileSync('index.html'))
      for (const file of publicFiles) version.update(readFileSync(`public/${file}`))
      const build = version.digest('hex').slice(0, 16)
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: `
const CACHE = ${JSON.stringify('nexus-' + build)};
const FILES = ${JSON.stringify(files)};
const CARD_ART = ${JSON.stringify([...cardPaths])};
async function navigate(request) {
  const online = await fetch(request).catch(() => undefined);
  if (online && online.status < 500) return online;
  const cached = await caches.match('/', { cacheName: CACHE });
  return cached || online || Response.error();
}
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES)));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(key => key.startsWith('nexus-') && key !== CACHE).map(key => caches.delete(key)))
  ).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (event.request.mode === 'navigate') {
    event.respondWith(navigate(event.request));
  } else if (CARD_ART.includes(url.pathname)) {
    event.respondWith(caches.open(CACHE).then(async cache => {
      const hit = await cache.match(url.pathname);
      if (hit) return hit;
      const response = await fetch(event.request);
      if (response.ok) {
        try { await cache.put(url.pathname, response.clone()); } catch { /* Storage may be full. */ }
      }
      return response;
    }));
  } else if (FILES.includes(url.pathname)) {
    event.respondWith(caches.open(CACHE).then(cache => cache.match(url.pathname)).then(hit => hit || fetch(event.request)));
  }
});
`,
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), offlineAssets()],
  define: { __AETHRA_CARD_ART_PATHS__: JSON.stringify(cardArtPaths()) },
  build: { target: ['safari16', 'chrome107'] },
})
