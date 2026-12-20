import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

function preferences(id) {
  const storage = new Map([['deckId', id]])
  const module = {}
  vm.runInNewContext(readFileSync(new URL('../../miniprogram/utils/deck.js', import.meta.url), 'utf8'), {
    module,
    require: () => ({ media: (url) => url }),
    wx: {
      getStorageSync: (key) => storage.get(key),
      setStorageSync: (key, value) => storage.set(key, value),
    },
  })
  return { deck: module.exports, storage }
}

for (const id of ['visconti-sforza', 'oswald-wirth', 'etteilla']) {
  test(`${id} falls back before any catalog request and cannot replace an active deck`, () => {
    const { deck, storage } = preferences(id)
    assert.equal(deck.face('the_fool'), '/decks/rider-waite/cards/the_fool')
    assert.equal(storage.get('deckId'), 'rider-waite')
    assert.equal(deck.choose('marseille', 78), true)
    assert.equal(deck.choose(id), false)
    assert.equal(storage.get('deckId'), 'marseille')
  })
}

test('an incomplete catalog entry cannot be selected or used as the fallback', () => {
  const { deck, storage } = preferences('partial')
  const rows = [{ id: 'partial', cards: 77 }, { id: 'rider-waite', cards: 78 }]
  assert.equal(deck.current(rows), 'rider-waite')
  assert.equal(deck.choose('partial', 77), false)
  assert.equal(storage.get('deckId'), 'rider-waite')
})

test('the deck list puts previews last while preserving order within each group', () => {
  const { deck } = preferences('marseille')
  let page
  vm.runInNewContext(readFileSync(new URL('../../miniprogram/pages/decks/decks.js', import.meta.url), 'utf8'), {
    Page: (definition) => { page = definition },
    require: (name) => name.endsWith('/deck') ? deck : { media: (url) => url },
  })
  page.setData = (patch) => Object.assign(page.data, patch)
  page.showDecks([
    { id: 'rider-waite', cards: 78 }, { id: 'visconti-sforza', cards: 73 },
    { id: 'marseille', cards: 78 }, { id: 'oswald-wirth', cards: 22 },
    { id: 'etteilla', cards: 75 }, { id: 'tarot-nouveau', cards: 78 },
  ])
  assert.deepEqual(page.data.decks.map((item) => item.id), [
    'rider-waite', 'marseille', 'tarot-nouveau', 'visconti-sforza', 'oswald-wirth', 'etteilla',
  ])
  assert.equal(page.data.deckId, 'marseille')
})
