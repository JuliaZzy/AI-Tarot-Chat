import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const detailKey = 'history:detail:draw1:token'
const detail = {
  id: 'draw1', session_id: 'session1', question: '接下来可以做什么？', spread_name: '单张牌',
  significator: { card_id: 'the_star', name: '星星', orientation: 'reversed' },
  cards: [{ card_id: 'cups_01', name: '圣杯一', position: '建议', orientation: 'upright', hint: '下一步' }],
  reading: { id: 'reading1', content: '原来的解读' },
  followups: [{ id: 'f1', question: '为什么？', content: '原来的追问回复' }],
}

function historyPage(deckId, saved) {
  const storage = new Map([
    ['access_token', 'token'], ['deckId', deckId], ['history:list:token', { revision: 'r1' }],
    [detailKey, saved],
  ])
  const wx = {
    getStorageSync: (key) => storage.get(key),
    setStorageSync: (key, value) => storage.set(key, value),
  }
  const requests = []
  const api = {
    media: (path) => 'cloud:' + path,
    async get(path) { requests.push(path); return detail },
    fail(message) { assert.fail(message) },
  }
  const module = {}
  vm.runInNewContext(readFileSync(new URL('../../miniprogram/utils/deck.js', import.meta.url), 'utf8'), {
    module, wx, require: () => api,
  })
  const deck = module.exports
  const app = { globalData: {} }
  let page
  vm.runInNewContext(readFileSync(new URL('../../miniprogram/pages/history/history.js', import.meta.url), 'utf8'), {
    wx, getApp: () => app, Page: (definition) => { page = definition },
    require: (name) => ({
      '../../utils/deck': deck, '../../utils/api': api,
      '../../utils/navigation': { open() {} }, '../../utils/tab-slide': { watch() {} },
    })[name],
  })
  page.setData = (patch) => Object.assign(page.data, patch)
  async function open() {
    app.globalData.readingView = null
    await page.open({ currentTarget: { dataset: { id: detail.id } } })
    return app.globalData.readingView
  }
  return { deck, storage, requests, open }
}

function assertFaces(view, deckId) {
  assert.equal(view.cards[0].image, `cloud:/decks/${deckId}/cards/the_star`)
  assert.equal(view.cards[1].image, `cloud:/decks/${deckId}/cards/cups_01`)
}

test('reopening a cached reading uses the selected deck for the significator and spread without refetching', async () => {
  const { deck, open, requests, storage } = historyPage('marseille')
  const original = await open()
  assertFaces(original, 'marseille')
  deck.choose('soimoi')
  const reopened = await open()
  assertFaces(reopened, 'soimoi')
  assertFaces(original, 'marseille')
  assert.equal(reopened.content, detail.reading.content)
  assert.deepEqual(reopened.followups, detail.followups)
  assert.equal(reopened.cards[0].position, '指示牌')
  assert.equal(reopened.cards[0].orientation, 'reversed')
  assert.equal(reopened.cards[1].hint, '下一步')
  assert.ok(storage.get(detailKey).view.cards.every((card) => card.card_id && !card.image))
  assert.deepEqual(requests, ['/history/draws/draw1'])
})

for (const id of ['visconti-sforza', 'oswald-wirth', 'etteilla']) {
  test(`a legacy ${id} cache opens offline with default faces and preserves the original text`, async () => {
    const saved = { revision: 'r1', view: {
      content: '本地解读', followups: detail.followups, readingId: 'local',
      cards: [
        { position: '指示牌', image: `cloud:/decks/${id}/cards/the_star` },
        { position: '建议', image: `https://example.test/api/decks/${id}/cards/cups_01?v=1` },
      ],
    } }
    const { deck, storage, requests, open } = historyPage(id, saved)
    const view = await open()
    assertFaces(view, 'rider-waite')
    assert.equal(storage.get('deckId'), 'rider-waite')
    assert.equal(view.content, '本地解读')
    assert.equal(view.readingId, 'local')
    assert.deepEqual(view.followups, detail.followups)
    deck.choose('marseille')
    assertFaces(await open(), 'marseille')
    assert.deepEqual(requests, [])
  })
}

test('unrecoverable or outdated history entries refresh once and then reuse the saved detail', async () => {
  for (const saved of [
    { revision: 'r1', view: { content: '旧解读', cards: [{ image: 'unknown.jpg' }] } },
    { revision: 'r0', view: { content: '旧解读', cards: [{ card_id: 'the_moon' }] } },
  ]) {
    const { open, requests } = historyPage('marseille', saved)
    assertFaces(await open(), 'marseille')
    assert.equal((await open()).content, detail.reading.content)
    assert.deepEqual(requests, ['/history/draws/draw1'])
  }
})
