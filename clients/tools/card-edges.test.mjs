import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const require = createRequire(import.meta.url)
const { COLORS, LEGACY } = require('../../miniprogram/utils/card-edge-colors.js')
const { edgeFill } = require('../../miniprogram/utils/card-edges.js')

test('every registered card has valid edge colors, including legacy Marseille URLs', () => {
  const counts = {}
  for (const [key, colors] of Object.entries(COLORS)) {
    const deck = key.split('/')[0]
    counts[deck] = (counts[deck] || 0) + 1
    assert.match(colors[0], /^#[a-f0-9]{6}$/)
    assert.match(colors[1], /^#[a-f0-9]{6}$/)
    assert.ok(edgeFill(`/decks/${key.replace('/', '/cards/')}`))
  }
  assert.deepEqual(counts, {
    'rider-waite': 78, marseille: 78, soimoi: 78, 'visconti-sforza': 73,
    'sola-busca': 78, vieville: 78, 'oswald-wirth': 22, etteilla: 75, 'tarot-nouveau': 78,
  })
  for (const [filename, key] of Object.entries(LEGACY)) {
    assert.equal(edgeFill(`/cards/${encodeURIComponent(filename)}`), edgeFill(`/decks/${key.replace('/', '/cards/')}`))
  }
})

test('cloud and HTTP URLs use the same per-card colors and reject unknown sources', () => {
  const path = '/decks/visconti-sforza/cards/wands_10'
  const expected = edgeFill(path)
  assert.ok(expected.includes('to right'))
  assert.equal(edgeFill(`cloud:${path}`), expected)
  assert.equal(edgeFill(`https://example.test/api${path}?v=2#preview`), expected)
  for (const src of ['', null, '/decks/missing/cards/the_fool', '/cards/missing.jpg', '%broken']) {
    assert.equal(edgeFill(src), '')
  }
})

test('changing decks updates the fill immediately and ignores a stale image download', async () => {
  let component
  const downloads = []
  vm.runInNewContext(readFileSync(new URL('../../miniprogram/components/card-face/card-face.js', import.meta.url), 'utf8'), {
    Component: (definition) => { component = definition },
    require: (name) => name.endsWith('/card-edges') ? { edgeFill } : {
      cached: () => '',
      localize: (src) => new Promise((resolve) => downloads.push({ src, resolve })),
    },
  })
  component.properties = { src: '/decks/visconti-sforza/cards/wands_10' }
  component.setData = (patch) => Object.assign(component.data, patch)
  component.observers.src.call(component, component.properties.src)
  component.properties.src = '/decks/rider-waite/cards/the_fool'
  component.observers.src.call(component, component.properties.src)
  assert.equal(component.data.edgeStyle, edgeFill(component.properties.src))
  downloads[0].resolve('old-file.jpg')
  await Promise.resolve()
  assert.equal(component.data.localSrc, '')
  downloads[1].resolve('current-file.jpg')
  await Promise.resolve()
  assert.equal(component.data.localSrc, 'current-file.jpg')
  component.methods.onError.call(component)
  assert.equal(component.data.failed, true)
})
