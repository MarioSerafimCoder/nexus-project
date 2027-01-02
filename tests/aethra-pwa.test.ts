import assert from 'node:assert/strict'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { build } from 'vite'

test('a PWA recupera a navegação do cache durante falhas de rede e HTTP 503', async () => {
  const buildResult = await build({ logLevel: 'silent', build: { write: false } })
  const outputs = Array.isArray(buildResult) ? buildResult : [buildResult]
  const worker = outputs.flatMap(output => 'output' in output ? output.output : [])
    .find(asset => asset.type === 'asset' && asset.fileName === 'sw.js')
  assert(worker && worker.type === 'asset' && typeof worker.source === 'string')

  type NavigateEvent = { request: { url: string; mode: string; method: string }
    respondWith: (response: Promise<Response>) => void }
  let listener: ((event: NavigateEvent) => void) | undefined
  let network: Response | undefined
  let cached: Response | undefined = new Response('Lobby salvo')
  const cache = cached
  const unavailable = new Response('Serviço indisponível', { status: 503 })
  runInNewContext(worker.source, {
    self: {
      location: { origin: 'https://aethra.test' },
      addEventListener(type: string, callback: typeof listener) {
        if (type === 'fetch') listener = callback
      },
    },
    URL,
    Response,
    fetch: async () => {
      if (!network) throw new TypeError('Offline')
      return network
    },
    caches: {
      match: async (path: string, options: { cacheName: string }) => {
        assert.equal(path, '/')
        assert.match(options.cacheName, /^nexus-/)
        return cached
      },
    },
  })
  function navigate(response?: Response) {
    network = response
    return new Promise<Response>(resolve => {
      assert(listener)
      listener({ request: { url: 'https://aethra.test/', mode: 'navigate', method: 'GET' }, respondWith: resolve })
    })
  }

  assert.equal(await navigate(unavailable), cache)
  assert.equal(await navigate(), cache)
  const notFound = new Response('Página ausente', { status: 404 })
  assert.equal(await navigate(notFound), notFound)
  const online = new Response('Lobby atualizado')
  assert.equal(await navigate(online), online)
  cached = undefined
  assert.equal(await navigate(unavailable), unavailable)
  assert.equal((await navigate()).type, 'error')
})
