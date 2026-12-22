import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

function pageWith(post, { manualMotion = false } = {}) {
  let page
  let nextTimer = 0
  const timers = new Map()
  const errors = []
  const app = { globalData: { ritual: { question: '今天注意什么', spreadId: 'single_card' } } }
  vm.runInNewContext(readFileSync(new URL('../../miniprogram/pages/shuffle/shuffle.js', import.meta.url), 'utf8'), {
    require: (name) => name.endsWith('/api') ? { post, fail: (message) => errors.push(message) } : {},
    Page: (definition) => { page = definition },
    getApp: () => app,
    setTimeout: (done) => {
      const id = ++nextTimer
      if (manualMotion) timers.set(id, done)
      else queueMicrotask(done)
      return id
    },
    clearTimeout: (id) => timers.delete(id),
    wx: { redirectTo() {} },
  })
  page.setData = (patch, done) => { Object.assign(page.data, patch); done?.() }
  const step = () => {
    const [id, done] = timers.entries().next().value
    timers.delete(id)
    done()
  }
  return { page, errors, step, app }
}

test('a late online draw cannot switch a manual session back to online', async () => {
  let finish
  const { page, app } = pageWith(() => new Promise((resolve) => { finish = resolve }))
  page.bootstrap()
  page.enterOffline()
  finish({ draw_id: 'unused', session_id: 'reserved', state: 'shuffled' })
  await page._prepare
  const ritual = app.globalData.ritual
  assert.equal(ritual.mode, 'offline')
  assert.equal(ritual.drawId, undefined)
  assert.equal(ritual.drawSessionId, undefined)
})

test('first shuffle uses the prepared deck; later shuffles make a new request', async () => {
  const calls = []
  const { page } = pageWith(async (url, payload) => {
    calls.push({ url, payload })
    return { draw_id: 'draw1', session_id: 'session1', state: 'shuffled' }
  })
  page.bootstrap()
  await page._prepare
  assert.equal(page.data.shuffled, false)
  await page.shuffle()
  assert.equal(calls.length, 1)
  assert.equal(calls[0].payload.shuffle, true)
  assert.equal(page.data.shuffled, true)
  assert.equal(page.data.shuffling, false)
  await page.shuffle()
  assert.equal(calls[1].url, '/draws/draw1/shuffle')
})

test('fast responses keep shuffle locked until the last animated card settles', async () => {
  const calls = []
  const { page, step } = pageWith(async (url) => {
    calls.push(url)
    return { draw_id: 'draw1', session_id: 'session1', state: 'shuffled' }
  }, { manualMotion: true })
  page.bootstrap()
  await page._prepare
  const pending = page.shuffle()
  await Promise.resolve()
  assert.equal(page.data.shuffling, true)
  assert.equal(page.data.shuffled, false)
  await page.shuffle()
  assert.equal(calls.length, 1)
  assert.equal(page.data.deckPose, 'split')
  step()
  assert.equal(page.data.deckPose, 'riffle')
  step()
  assert.equal(page.data.deckPose, 'square')
  assert.equal(page.data.shuffling, true)
  step()
  step()
  await pending
  assert.equal(page.data.deckPose, '')
  assert.equal(page.data.shuffling, false)
  assert.equal(page.data.shuffled, true)
})

test('leaving during a shuffle releases the animation wait without updating the page', async () => {
  const { page } = pageWith(async () => ({ draw_id: 'draw1', state: 'shuffled' }), { manualMotion: true })
  page.bootstrap()
  await page._prepare
  const pending = page.shuffle()
  page.onUnload()
  await pending
  assert.equal(page.data.shuffled, false)
})

test('a tap during preparation waits visibly and repeated taps do not queue requests', async () => {
  let finish
  const calls = []
  const { page } = pageWith((url) => {
    calls.push(url)
    return new Promise((resolve) => { finish = resolve })
  })
  page.bootstrap()
  const pending = page.shuffle()
  await page.shuffle()
  assert.equal(page.data.shuffling, true)
  assert.equal(page.data.shuffled, false)
  assert.match(page.data.note, /请稍候/)
  finish({ draw_id: 'draw1', session_id: 'session1', state: 'shuffled' })
  await pending
  assert.equal(calls.length, 1)
  assert.equal(page.data.shuffled, true)
})

test('older servers use an explicit shuffle and a failed shuffle can be retried', async () => {
  let attempts = 0
  const { page, errors } = pageWith(async (url) => {
    if (url === '/draws') return { draw_id: 'draw1', session_id: 'session1', state: 'created' }
    if (++attempts === 1) throw new Error('连接失败')
    return { state: 'shuffled' }
  })
  page.bootstrap()
  await page.shuffle()
  assert.equal(page.data.shuffling, false)
  assert.equal(page.data.shuffled, false)
  assert.deepEqual(errors, ['连接失败'])
  await page.shuffle()
  assert.equal(attempts, 2)
  assert.equal(page.data.shuffled, true)
})
