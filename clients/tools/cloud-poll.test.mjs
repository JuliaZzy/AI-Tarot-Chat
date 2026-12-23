import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { setTimeout as sleep } from 'node:timers/promises'

const require = createRequire(import.meta.url)
const config = require('../../miniprogram/config.js')
const api = require('../../miniprogram/utils/api.js')
const done = result => ({ status: 'done', result })

function cloud(t, respond) {
  const requests = []
  let token = 'token'
  globalThis.wx = {
    getStorageSync: () => token,
    setStorageSync: (_, value) => { token = value },
    removeStorageSync: () => { token = '' },
    login: ({ success }) => success({ code: 'test' }),
    request() { assert.fail('must not use public HTTPS') },
    cloud: {
      init() {},
      callContainer(options) {
        requests.push(options)
        queueMicrotask(() => respond(options, requests.length))
      },
    },
  }
  t.after(() => { delete globalThis.wx })
  return requests
}

test('cloud reading polls one job, retaining the cursor across idle and duplicate snapshots', async t => {
  const states = [
    { status: 'pending' },
    { status: 'pending', revision: 1, sections: ['第一张'] },
    { status: 'pending', revision: 1, sections: ['第一张'] },
    { status: 'pending', revision: 3, sections: ['第一张', '第二张', '整体'] },
    done({ content: '完整结果' }),
  ]
  const requests = cloud(t, (opts, n) => {
    if (n === 1) opts.success({ statusCode: 202, data: { job_id: 'id' } })
    else opts.success({ statusCode: 200, data: JSON.stringify(states.shift()) })
  })
  const sections = []
  const task = api.readingStream({ drawId: 'draw' }, parts => sections.push(parts))
  assert.deepEqual(await task.done, { content: '完整结果' })
  assert.deepEqual(sections, [['第一张'], ['第一张', '第二张', '整体']])
  assert.equal(requests[0].data.staged, true)
  assert.deepEqual(requests.map(o => o.path), ['/client-jobs',
    ...[0, 0, 1, 1, 3].map(i => '/client-jobs/id/wait?after=' + i)])
  for (const o of requests.slice(1)) {
    assert.equal(o.header.Authorization, 'Bearer token')
    assert.equal(o.header['X-WX-SERVICE'], config.cloudService)
    assert.equal(o.method, 'GET')
    assert.equal(o.timeout, 15000)
  }
})

test('recommend and resume use internal calls and log transport without user text', async t => {
  const timings = []
  t.mock.method(console, 'info', (_, data) => timings.push(data))
  const results = [{ status: 'need_clarification', rec_id: 'rec', question: '选项？' },
    { status: 'ok', recommendations: [{ spread_id: 'two_choice' }] }]
  const reqs = cloud(t, (o, n) => {
    if (o.method === 'POST') o.success({ statusCode: 202, data: { job_id: 'j' + n } })
    else o.success({ statusCode: 200, data: done(results.shift()) })
  })
  const first = await api.post('/spreads/recommend', { question: '怎么选' })
  const final = await api.post('/spreads/recommend/' + first.rec_id + '/resume', { answer: '去或留' })
  assert.equal(final.recommendations[0].spread_id, 'two_choice')
  assert.deepEqual(reqs.map(r => r.path), ['/client-jobs', '/client-jobs/j1/wait?after=0',
    '/client-jobs', '/client-jobs/j3/wait?after=0'])
  assert.equal(reqs[2].data.resource_id, 'rec')
  assert.ok(timings.every(row => row.transport === 'poll' && row.submit_ms + row.poll_ms === row.elapsed_ms))
  assert.doesNotMatch(JSON.stringify(timings), /怎么选|去或留/)
})

test('follow-up retries a network failure, then reauthenticates without resubmitting or replaying', async t => {
  t.mock.method(console, 'error', () => {})
  const calls = cloud(t, (o, n) => {
    if (n === 1) o.success({ statusCode: 202, data: { job_id: 'j' } })
    if (n === 2) o.success({ statusCode: 200, data: { status: 'pending', partial: '你好。\n', revision: 2 } })
    if (n === 3) o.fail({ errCode: 102002 })
    if (n === 4) o.success({ statusCode: 401 })
    if (n === 5) o.success({ statusCode: 200, data: { access_token: 'renewed' } })
    if (n === 6) o.success({ statusCode: 200, data: done({ content: '你好。\n再见。' }) })
  })
  const texts = []
  await api.followStream('s', { question: '继续' }, ({ text }) => texts.push(text)).done
  assert.deepEqual(texts, ['你好。', '你好。\n\n再见。'])
  assert.deepEqual(calls.map(r => r.path), ['/client-jobs', '/client-jobs/j/wait?after=0',
    '/client-jobs/j/wait?after=2', '/client-jobs/j/wait?after=2', '/auth/wechat', '/client-jobs/j/wait?after=2'])
  assert.equal(calls[5].header.Authorization, 'Bearer renewed')
})

test('cancel manual reading ignores an in-flight response and never issues another poll', async t => {
  const calls = cloud(t, o => {
    if (o.method === 'POST') o.success({ statusCode: 202, data: { job_id: 'm' } })
  })
  const task = api.readingStream({ manual: { question: '试试' } }, () => assert.fail('late event'))
  await sleep(0)
  assert.equal(calls[0].data.operation, 'manual_reading')
  task.cancel()
  await assert.rejects(task.done, /已取消/)
  calls[1].success({ statusCode: 200, data: { status: 'pending', revision: 1, sections: ['晚到'] } })
  await sleep(0)
  assert.equal(calls.length, 2)
})

test('history subscribes to an existing task and propagates terminal errors', async t => {
  const calls = cloud(t, o => o.success({ statusCode: 200, data: { status: 'error', detail: '生成失败', code: 503 } }))
  await assert.rejects(api.readingStream({ jobId: 'old' }, () => {}).done, { message: '生成失败', code: 503 })
  assert.deepEqual(calls.map(o => o.path), ['/client-jobs/old/wait?after=0'])
})
