import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

function pageWith(post, count = 1, reducedMotion = false) {
  let page
  let now = 0
  let nextTimer = 0
  const timers = new Map()
  const renders = []
  const warmed = []
  const errors = []
  const routes = []
  const scrolls = []
  const app = { globalData: { ritual: {} } }
  const wx = {
    pageScrollTo(options) { scrolls.push(options) },
    getSystemInfoSync: () => ({ windowHeight: 844 }),
    getImageInfo: ({ src }) => warmed.push(src),
    createSelectorQuery() {
      return {
        in() { return this },
        select(selector) { this.table = selector === '.scatter'; return this },
        selectViewport() { return this },
        scrollOffset() { return this },
        boundingClientRect() { return this },
        exec(done) {
          if (this.table) return done([{ bottom: 1144 }, { scrollTop: 0 }])
          done([{ left: 30, top: 400, width: 24, height: 36 }, { left: 60, top: 120, width: 50, height: 75 }])
        },
      }
    },
  }
  vm.runInNewContext(readFileSync(new URL('../../miniprogram/pages/draw/draw.js', import.meta.url), 'utf8'), {
    require: (name) => ({
      '../../utils/navigation': { open: (options) => routes.push(options) },
      '../../utils/api': { post, fail: (message) => errors.push(message) },
      '../../utils/deck': { face: (id) => `/cards/${id}.png` },
      '../../utils/images': { localize: (src) => Promise.resolve(src) },
    }[name] || {}),
    Page: (definition) => { page = definition },
    getApp: () => app,
    matchMedia: () => ({ matches: reducedMotion }),
    setTimeout: (done, delay) => { const id = ++nextTimer; timers.set(id, { done, at: now + delay }); return id },
    clearTimeout: (id) => timers.delete(id),
    wx,
  })
  page.setData = (patch, done) => { Object.assign(page.data, patch); renders.push({ now, ...patch }); done?.() }
  Object.assign(page.data, {
    mode: 'online', shuffled: true, drawId: 'draw1', drawToken: 't0',
    slots: Array.from({ length: count }, (_, i) => ({ positionId: `p${i}`, index: `${i + 1}`, name: '牌位', card: null })),
    tableCards: Array.from({ length: 78 }, (_, i) => ({ n: i + 1, taken: false })),
  })
  page.resetPicks()
  const advance = (ms) => {
    const end = now + ms
    while (true) {
      const next = [...timers].filter(([, timer]) => timer.at <= end).sort((a, b) => a[1].at - b[1].at)[0]
      if (!next) break
      timers.delete(next[0])
      now = next[1].at
      next[1].done()
    }
    now = end
  }
  const land = (number, slot) => page.onFlyerEnd({ currentTarget: { dataset: { id: `${number}-${slot}` } } })
  return { page, advance, land, renders, warmed, errors, app, routes, scrolls }
}

const card = (id) => ({ card_id: id, name: '星星', orientation: 'upright' })
const spread = { id: 'single_card', positions: [{ id: 'card', name_zh: '牌面' }] }
const ritual = { spreadId: spread.id, drawId: 'draw1', cut: true }

test('deal holds picks until the last back arrives and preserves reversed faces', async () => {
  const requests = []
  const { page, advance, land } = pageWith(async (_url, body) => {
    requests.push(body.numbers[0])
    return { state: 'picked', cards: [{ ...card('star'), orientation: 'reversed' }] }
  })
  page.applySpread([spread], ritual)
  const cards = page.data.tableCards
  assert.equal(cards.length, 78)
  assert.equal(new Set(cards.map((c) => c.z)).size, 78)
  assert.ok(cards.every((c, i) => c.n === i + 1 && !c.taken && !('rotate' in c)))
  const landed = (z) => page.onDealEnd({ target: { dataset: { n: cards.find((c) => c.z === z).n } } })
  advance(1200)
  landed(2)
  await page.pickCard(17)
  assert.equal(page.data.dealing, true)
  assert.equal(page.data.flyers.length, 0)
  assert.deepEqual(requests, [])
  landed(1)
  assert.equal(page.data.dealing, false)
  page.applySpread([spread], ritual)
  assert.equal(page.data.tableCards, cards, 'cache refresh keeps the finished layout')
  await page.pickCard(17)
  await page._pickChain
  assert.deepEqual(requests, [17])
  assert.equal(page.data.flyers.length, 1)
  land(17, 0)
  advance(2000)
  assert.equal(page.data.slots[0].card.orientation, 'reversed')
  assert.equal(page.data.slots[0].flipped, true)
})

test('a reserved significator never deals or flies, even without animationend', async () => {
  const { page, advance, scrolls } = pageWith(() => assert.fail('reserved card picked'))
  page.applySpread([spread], { ...ritual, significator: card('moon') })
  const cards = page.data.tableCards
  assert.equal(cards[0].taken, true)
  assert.equal(cards[0].dealStyle, undefined)
  assert.equal(cards.filter((c) => c.dealStyle).length, 77)
  advance(100)
  assert.ok(scrolls[0].scrollTop >= 300, 'bring an offscreen stack into view before dealing')
  advance(2300)
  assert.equal(page.data.dealing, false)
  await page.pickCard(1)
  assert.equal(page.data.flyers.length, 0)
})

test('switching modes cancels the active deal and unloading cancels its replacement', async () => {
  const { page, app, advance, renders } = pageWith(() => {})
  app.globalData.ritual = { ...ritual }
  page.applySpread([spread], ritual)
  advance(1000)
  await page.applyMode('offline')
  assert.equal(page.data.dealing, false)
  assert.equal(page.data.tableCards.length, 0)
  await page.applyMode('online')
  advance(1300)
  assert.equal(page.data.dealing, true)
  page.onUnload()
  const count = renders.length
  advance(3000)
  assert.equal(renders.length, count)
})

test('reduced motion makes the upright layout immediately pickable', async () => {
  const { page } = pageWith(async () => ({ state: 'picking' }), 1, true)
  page.applySpread([spread], ritual)
  assert.equal(page.data.dealing, false)
  await page.pickCard(7)
  assert.equal(page.data.flyers.length, 1)
})

test('online interpretation opens the reading page immediately with no request or modal on the draw page', async () => {
  let requests = 0
  const { page, app, routes, renders } = pageWith(() => { requests++ })
  page.data.slots[0].card = card('star')
  Object.assign(page.data, { complete: true, spread: { name_zh: '单张牌' }, question: '看什么', sessionId: 'session' })
  await page.interpret()
  await page.interpret()
  assert.equal(requests, 0)
  assert.equal(routes.length, 1)
  assert.equal(routes[0].url, '/pages/reading/reading')
  assert.equal(app.globalData.readingView.beginReading, true)
  assert.equal(app.globalData.readingView.cards[0].name, '星星')
  assert.equal(renders.some((patch) => patch.waitLabel), false)
})

test('a slow pick response preserves the landed back and hands it to the slot atomically', async () => {
  let respond
  const { page, advance, land, renders } = pageWith(() => new Promise((resolve) => { respond = resolve }))
  await page.pickCard(1)
  advance(1000)
  assert.equal(page.data.flyers.length, 1)
  assert.equal(page.data.slots[0].card, null)
  respond({ state: 'picked', cards: [card('star')] })
  await page._pickChain
  const handoff = renders.find((patch) => patch.slots?.[0].card)
  assert.equal(handoff.flyers.length, 0)
  assert.equal(page.data.flyers.length, 0)
  assert.equal(page.data.revealing, true)
  land(1, 0)
  assert.equal(page._landed, 1)
})

test('reveal overlaps gathering and flip, preloads faces and exposes the action when the turn ends', async () => {
  const { page, advance, land, warmed } = pageWith(async () => ({ state: 'picked', cards: [card('star')] }))
  await page.pickCard(1)
  await page._pickChain
  await Promise.resolve()
  assert.deepEqual(warmed, ['/cards/star.png'])
  land(1, 0)
  assert.equal(page.data.gather, true)
  assert.equal(page.data.revealing, true)
  assert.equal(page.data.slots[0].flipped, false)
  advance(649)
  assert.equal(page.data.slots[0].flipped, false)
  advance(1)
  assert.equal(page.data.slots[0].flipped, true)
  assert.equal(page.data.slots[0].turning, true)
  assert.equal(page.data.complete, false)
  advance(1349)
  assert.equal(page.data.pillOn, false)
  advance(1)
  assert.equal(page.data.complete, true)
  assert.equal(page.data.slots[0].named, true)
  assert.equal(page.data.pillOn, true)
})

test('rapid picks landing out of order reveal once and keep the token sequence', async () => {
  const requests = []
  const { page, land, advance } = pageWith(async (_url, body) => {
    requests.push(body)
    return { token: `t${requests.length}`, state: requests.length === 3 ? 'picked' : 'picking', cards: [card('a'), card('b'), card('c')] }
  }, 3)
  await Promise.all([page.pickCard(1), page.pickCard(2), page.pickCard(3)])
  await page._pickChain
  assert.deepEqual(requests.map((body) => body.token), ['t0', 't1', 't2'])
  land(3, 2)
  land(1, 0)
  assert.equal(page.data.revealing, false)
  land(2, 1)
  assert.equal(page.data.revealing, true)
  assert.equal(page._landed, 3)
  advance(2000)
  assert.equal(page._landed, 3)
  assert.equal(page.data.slots.filter((slot) => slot.named).length, 3)
})

test('failed picks restore the table card and never start revealing', async () => {
  const { page, advance, land, errors } = pageWith(async () => { throw new Error('连接失败') })
  await page.pickCard(1)
  await page._pickChain
  advance(1000)
  land(1, 0)
  assert.deepEqual(errors, ['连接失败'])
  assert.equal(page.data.flyers.length, 0)
  assert.equal(page.data.tableCards[0].taken, false)
  assert.equal(page.data.revealing, false)
  assert.equal(page._slotMap.size, 0)
})

test('a failed flight timer cannot complete a retry of the same card', async () => {
  let rejectFirst
  let attempts = 0
  const { page, advance, land } = pageWith(() => {
    if (++attempts === 1) return new Promise((_resolve, reject) => { rejectFirst = reject })
    return Promise.resolve({ state: 'picked', cards: [card('star')] })
  })
  await page.pickCard(1)
  advance(32)
  rejectFirst(new Error('连接失败'))
  await page._pickChain
  advance(100)
  await page.pickCard(1)
  await page._pickChain
  advance(800)
  assert.equal(page.data.flyers.length, 1)
  assert.equal(page.data.slots[0].card, null)
  land(1, 0)
  assert.equal(page._landed, 1)
  assert.equal(page.data.revealing, true)
})

test('switching to manual opens immediately and omits the unpersisted online session', async () => {
  const { page, app, routes } = pageWith(() => assert.fail('draw page must not submit a job'))
  app.globalData.ritual = { drawId: 'draw1', drawSessionId: 'reserved' }
  Object.assign(page.data, {
    sessionId: 'reserved', spreadId: 'single_card', question: '看什么',
    spread: { name_zh: '单张牌', positions: [{ id: 'card', name_zh: '牌面' }] },
  })
  await page.applyMode('offline')
  page.commitSlots([{ ...page.data.slots[0], card: card('the_star') }])
  page.interpret()
  assert.equal(routes[0].url, '/pages/reading/reading')
  const view = app.globalData.readingView
  assert.equal(view.beginReading, true)
  assert.equal(view.drawId, '')
  assert.equal(view.sessionId, '')
  assert.deepEqual(JSON.parse(JSON.stringify(view.manual)), {
    question: '看什么', spread_id: 'single_card',
    cards: [{ position: 'card', card_id: 'the_star', orientation: 'upright' }],
  })
})
