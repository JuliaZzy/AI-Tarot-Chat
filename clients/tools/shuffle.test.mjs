import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

function pageWith(post) {
  let page
  const errors = []
  const app = { globalData: { ritual: { question: '今天注意什么', spreadId: 'single_card' } } }
  vm.runInNewContext(readFileSync(new URL('../../miniprogram/pages/shuffle/shuffle.js', import.meta.url), 'utf8'), {
    require: (name) => name.endsWith('/api') ? { post, fail: (message) => errors.push(message) } : {},
    Page: (definition) => { page = definition },
    getApp: () => app,
    setTimeout: () => 1,
    clearTimeout: () => {},
    wx: {},
  })
  page.setData = (patch) => Object.assign(page.data, patch)
  return { page, errors }
}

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
