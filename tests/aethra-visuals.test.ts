import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { CARDS } from '../src/game/aethra/cards.ts'
import { BRAND_VISUALS, CARD_VISUALS, TIMBRE_VISUALS, cardVisual, timbreVisual } from '../src/aethra-visuals.ts'
import type { ArtAsset } from '../src/aethra-visuals.ts'

function validAsset(asset: ArtAsset) {
  assert.match(asset.src, /^\/aethra\/[a-zA-Z0-9_./-]+$/)
  assert.ok(!asset.src.split('/').includes('..'), 'asset cannot escape the Aethra directory')
  assert.ok(['contain', 'cover'].includes(asset.fit))
  assert.equal(typeof asset.position, 'string')
  assert.ok(asset.position.trim().length > 0)
  assert.deepEqual(Object.keys(asset).sort(), ['fit', 'position', 'src'], 'visual metadata must not carry gameplay stats')
}

test('registry covers every Timbre and registered card IDs exist in the catalog', () => {
  const timbres = [...new Set(Object.values(CARDS).map(card => card.timbre))].sort()
  assert.deepEqual(Object.keys(TIMBRE_VISUALS).sort(), timbres)
  assert.equal(new Set(Object.values(TIMBRE_VISUALS).map(visual => visual.key)).size, timbres.length)
  for (const timbre of timbres) {
    const visual = timbreVisual(timbre)
    assert.equal(visual, TIMBRE_VISUALS[timbre])
    assert.match(visual.key, /^[a-z][a-z0-9-]*$/)
    assert.match(visual.accent, /^#[0-9a-f]{6}$/i)
    if (timbre === 'Neutro') assert.equal(visual.frame, null)
    else { assert.ok(visual.frame); validAsset(visual.frame) }
  }
  assert.ok(Object.keys(CARD_VISUALS).length > 0)
  for (const [id, asset] of Object.entries(CARD_VISUALS)) {
    assert.ok(Object.hasOwn(CARDS, id), `unknown registered card ID: ${id}`)
    assert.equal(cardVisual(id), asset)
    validAsset(asset)
  }
})

test('missing art falls back without changing catalog, rules or card values', () => {
  const before = JSON.stringify(CARDS)
  const missing = Object.keys(CARDS).find(id => !Object.hasOwn(CARD_VISUALS, id))
  if (missing) assert.equal(cardVisual(missing), undefined)
  assert.equal(cardVisual('__unknown-card__'), undefined)
  assert.equal(cardVisual('__proto__'), undefined)
  assert.equal(cardVisual('toString'), undefined)
  for (const card of Object.values(CARDS)) {
    cardVisual(card.id)
    timbreVisual(card.timbre)
  }
  assert.equal(JSON.stringify(CARDS), before)
  for (const asset of Object.values(BRAND_VISUALS)) validAsset(asset)
  assert.deepEqual(Object.keys(BRAND_VISUALS).sort(), ['arena', 'cardBack', 'logo'])
})

test('registered assets are present in the public directory', () => {
  const assets = [
    ...Object.values(CARD_VISUALS), ...Object.values(BRAND_VISUALS),
    ...Object.values(TIMBRE_VISUALS).flatMap(visual => visual.frame ? [visual.frame] : []),
  ]
  const missing = assets.filter(asset => !existsSync(new URL('../public' + asset.src, import.meta.url)))
  assert.deepEqual(missing.map(asset => asset.src), [], 'registered artwork must be available to the browser')
})
