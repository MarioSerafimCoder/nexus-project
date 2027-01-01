import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

function offlineAssets(): Plugin {
  const artFiles = (directory: string): string[] => readdirSync(`public/${directory}`, { withFileTypes: true })
    .flatMap(entry => entry.isDirectory() ? artFiles(`${directory}/${entry.name}`) : [`${directory}/${entry.name}`])
  return {
    name: 'nexus-offline',
    apply: 'build',
    generateBundle(_options, bundle) {
      const publicFiles = ['cards.jpg', 'arena.svg', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png',
        'aethra-arena.svg', 'aethra-icon.svg', 'aethra-icon-192.png', 'aethra-icon-512.png', ...artFiles('aethra').sort()]
      const files = [...[...Object.keys(bundle), ...publicFiles].map((file) => `/${file}`), '/']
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
    event.respondWith(fetch(event.request).catch(() => caches.open(CACHE).then(cache => cache.match('/'))));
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
  build: { target: ['safari16', 'chrome107'] },
})
