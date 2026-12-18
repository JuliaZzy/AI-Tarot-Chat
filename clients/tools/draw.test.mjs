import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

function pageWith(post, count = 1) {
  let page
  let now = 0
  let nextTimer = 0
  const timers = new Map()
  const renders = []
  const warmed = []
  const errors = []
  const app = { globalData: { ritual: {} } }
  const wx = {
    pageScrollTo() {},
    getImageInfo: ({ src }) => warmed.push(src),
    createSelectorQuery() {
      return {
        in() { return this },
        select() { return this },
        boundingClientRect() { return this },
        exec(done) { done([{ left: 30, top: 400, width: 24, height: 36 }, { left: 60, top: 120, width: 50, height: 75 }]) },
      }
    },
  }
  vm.runInNewContext(readFileSync(new URL('../../miniprogram/pages/draw/draw.js', import.meta.url), 'utf8'), {
    require: (name) => ({
      '../../utils/api': { post, fail: (message) => errors.push(message) },
      '../../utils/deck': { face: (id) => `/cards/${id}.png` },
      '../../utils/images': { localize: (src) => Promise.resolve(src) },
    }[name] || {}),
    Page: (definition) => { page = definition },
    getApp: () => app,
    setTimeout: (done, delay) => { const id = ++nextTimer; timers.set(id, { done, at: now + delay }); return id },
    clearTimeout: (id) => timers.delete(id),
    wx,
  })
  page.setData = (patch, done) => { Object.assign(page.data, patch); renders.push({ now, ...patch }); done?.() }
  Object.assign(page.data, {
    mode: 'online', shuffled: true, drawId: 'draw1', drawToken: 't0',
    slots: Array.from({ length: count }, (_, i) => ({ positionId: `p${i}`, index: `${i + 1}`, name: '牌位', card: null })),
    tableCards: Array.from({ length: 78 }, (_, i) => ({ n: i + 1, taken: false, rotate: 3 })),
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
  return { page, advance, land, renders, warmed, errors }
}

const card = (id) => ({ card_id: id, name: '星星', orientation: 'upright' })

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
