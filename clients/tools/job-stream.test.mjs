import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { setTimeout as sleep } from 'node:timers/promises'
import { streamJob } from '../src/utils/job-stream.js'

const require = createRequire(import.meta.url)
// Explicitly exercise the optional public SSE transport in these tests.
const config = require('../../miniprogram/config.js')
const previous = config.cloudJobTransport
config.cloudJobTransport = 'sse'
const api = require('../../miniprogram/utils/api.js')
config.cloudJobTransport = previous
const frame = (state) => 'event: state\r\ndata: ' + JSON.stringify(state)
  .replace(/[^\x00-\x7f]/g, (s) => '\\u' + s.charCodeAt(0).toString(16).padStart(4, '0')) + '\r\n\r\n'
const partial = (text, revision, reset = 0) => ({ status: 'pending', partial: text, revision, reset })
const done = (content) => ({ status: 'done', result: { content } })

function setup() {
  const connections = []
  const paints = []
  const first = Promise.withResolvers()
  const task = streamJob(Promise.resolve({ job_id: 'same' }), (path, handlers) => {
    assert.equal(path, '/client-jobs/same/events')
    connections.push(handlers)
    return () => handlers.close(0)
  }, async () => {}, ({ text }) => {
    paints.push(text)
    first.resolve(text)
  })
  return { connections, paints, task, first: first.promise }
}

test('WeChat buffers split frames and only paints a complete paragraph', async (t) => {
  const urls = []
  const paints = []
  let onChunk, aborted = false
  globalThis.wx = {
    getStorageSync: () => 'test-token',
    cloud: {
      init() {},
      callContainer(options) {
        urls.push(options.path)
        assert.equal(options.method, 'POST')
        options.success({ statusCode: 202, data: { job_id: 'abc' } })
      },
    },
    request(options) {
      urls.push(new URL(options.url).pathname)
      assert.equal(options.enableChunked, true)
      assert.equal(options.header.Authorization, 'Bearer test-token')
      return { onChunkReceived(cb) { onChunk = cb }, abort() { aborted = true; options.fail({}) } }
    },
  }
  t.after(() => { delete globalThis.wx })
  const task = api.followStream('s', { question: '继续' }, ({ text }) => paints.push(text))
  await sleep(0)
  const wire = ': ping\r\n\r\n' + frame(partial('你🌙', 1))
  for (const byte of Buffer.from(wire)) onChunk({ data: Uint8Array.of(byte).buffer })
  assert.deepEqual(paints, [])
  onChunk({ data: frame(done('你🌙好。')) })
  assert.deepEqual(await task.done, { content: '你🌙好。' })
  assert.deepEqual(paints, ['你🌙好。'])
  assert.deepEqual(urls, ['/client-jobs', '/client-jobs/abc/events'])
  assert.equal(aborted, true)
})

test('real rewrite pauses the old bubble and missing reset on done never clears or replays it', async () => {
  const { task, connections, paints, first } = setup()
  await sleep(0)
  const connection = connections[0]
  connection.chunk(frame(partial('已经写完的一段。\n\n旧稿尚未完成', 1)))
  assert.equal(await first, '已经写完的一段。')
  connection.chunk(frame(partial('', 2, 1)) + frame(partial('新的回答', 3, 1)))
  await sleep(90)
  connection.chunk(frame(done('新的回答')))
  assert.deepEqual(await task.done, { content: '新的回答' })
  assert.deepEqual(paints, ['已经写完的一段。'])
})

test('reconnection resumes the same job, ignoring stale snapshots and late packets', async () => {
  const { task, connections, paints, first } = setup()
  await sleep(0)
  connections[0].chunk(frame(partial('你好。\n下一', 2)))
  await first
  connections[0].close(0)
  await sleep(550)
  assert.equal(connections.length, 2)
  connections[0].chunk(frame(done('过时的内容')))
  connections[1].chunk(frame(partial('错\n', 1)) + frame(partial('你好。\n下一段', 3)) + frame(done('你好。\n下一段。')))
  assert.deepEqual(await task.done, { content: '你好。\n下一段。' })
  assert.deepEqual(paints, ['你好。', '你好。\n\n下一段。'])
})

test('failure does not emit empty content and cancellation stops the display clock', async () => {
  const { task, connections, paints, first } = setup()
  await sleep(0)
  connections[0].chunk(frame(partial('你好。\n', 1)))
  await first
  connections[0].chunk(frame({ status: 'error', detail: '无法保存' }))
  await assert.rejects(task.done, /无法保存/)
  assert.deepEqual(paints, ['你好。'])
  const next = setup()
  await sleep(0)
  next.connections[0].chunk(frame(done('已显示一段。\n尚未显示的下一段。')))
  next.task.cancel()
  await assert.rejects(next.task.done, /已取消/)
  await sleep(90)
  assert.deepEqual(next.paints, ['已显示一段。'])
})

test('recommendation and clarification use the same SSE flow without polling or logging questions', async (t) => {
  const submissions = []
  const paths = []
  const timings = []
  const clarification = { status: 'need_clarification', rec_id: 'rec1', question: '具体想问什么？' }
  const recommendation = { status: 'ok', recommendations: [{ spread_id: 'relationship', reason: '看双方' }] }
  t.mock.method(console, 'info', (label, data) => timings.push(data))
  globalThis.wx = {
    getStorageSync: () => 'token',
    cloud: {
      init() {},
      callContainer(options) {
        assert.equal(options.path, '/client-jobs')
        assert.equal(options.method, 'POST')
        submissions.push(options.data)
        options.success({ statusCode: 202, data: { job_id: 'job' + submissions.length } })
      },
    },
    request(options) {
      paths.push(new URL(options.url).pathname)
      const result = paths.length === 1 ? clarification : recommendation
      const data = frame({ status: 'pending' }) + frame({ status: 'done', result })
      queueMicrotask(() => options.success({ statusCode: 200, data }))
      return { abort() {} }
    },
  }
  t.after(() => { delete globalThis.wx })
  assert.deepEqual(await api.post('/spreads/recommend', { question: '帮我看看' }), clarification)
  assert.deepEqual(await api.post('/spreads/recommend/rec1/resume', { answer: '我和他的关系' }), recommendation)
  assert.deepEqual(paths, ['/client-jobs/job1/events', '/client-jobs/job2/events'])
  assert.deepEqual(submissions.map((job) => job.operation), ['recommend', 'resume'])
  assert.equal(submissions[1].resource_id, 'rec1')
  assert.deepEqual(timings.map((row) => row.status), ['need_clarification', 'ok'])
  assert.ok(timings.every((row) => row.submit_ms + row.sse_ms === row.elapsed_ms))
  assert.doesNotMatch(JSON.stringify(timings), /帮我看看|我和他的关系|具体想问什么|看双方/)
})

test('first reading receives its final result by SSE with no status polling', async (t) => {
  const paths = []
  globalThis.wx = {
    getStorageSync: () => 'token',
    cloud: {
      init() {},
      callContainer(options) {
        paths.push(options.path)
        assert.equal(options.data.operation, 'reading')
        options.success({ statusCode: 202, data: { job_id: 'reading' } })
      },
    },
    request(options) {
      paths.push(new URL(options.url).pathname)
      queueMicrotask(() => options.success({ statusCode: 200, data: frame(done('整段解读')) }))
      return { abort() {} }
    },
  }
  t.after(() => { delete globalThis.wx })
  const result = await api.post('/readings', { draw_id: 'draw' })
  assert.equal(result.content, '整段解读')
  assert.deepEqual(paths, ['/client-jobs', '/client-jobs/reading/events'])
})

test('an expired login reattaches once to the same task and decodes actual UTF-8 split across frames', async () => {
  let refreshed = 0
  const paths = []
  const paints = []
  const task = streamJob(Promise.resolve({ job_id: 'original' }), (path, handlers) => {
    paths.push(path)
    if (!refreshed) handlers.close(401)
    else {
      const bytes = Buffer.from('event: state\ndata: ' + JSON.stringify(done('你好')) + '\n\n')
      for (const byte of bytes) handlers.chunk(Uint8Array.of(byte))
    }
    return () => {}
  }, async () => { refreshed++ }, ({ text }) => paints.push(text))
  assert.equal((await task.done).content, '你好')
  assert.deepEqual(paints, ['你好'])
  assert.equal(refreshed, 1)
  assert.deepEqual(paths, ['/client-jobs/original/events', '/client-jobs/original/events'])
})

test('initialization, cache unavailability and cloud timeouts retry silently with one submission id', async (t) => {
  const ids = []
  const warnings = []
  const masks = []
  const originalTimer = globalThis.setTimeout
  t.mock.method(console, 'warn', (...args) => warnings.push(args))
  t.mock.method(console, 'error', () => {})
  t.mock.method(globalThis, 'setTimeout', (fn, ms) => originalTimer(fn, ms <= 5000 ? 0 : ms))
  globalThis.wx = {
    getStorageSync: () => 'token',
    showLoading: (opts) => masks.push(opts),
    hideLoading: () => masks.push('hide'),
    cloud: {
      init() {},
      callContainer(options) {
        ids.push(options.data.request_id)
        if (ids.length === 1) options.success({ statusCode: 503, data: { detail: '服务正在初始化，请稍后重试' } })
        else if (ids.length === 2) options.success({ statusCode: 503, data: { detail: '缓存连接暂时不可用，请稍后再试' } })
        else if (ids.length === 3) options.fail({ errCode: 102002 })
        else options.success({ statusCode: 202, data: { job_id: 'once' } })
      },
    },
    request(options) {
      queueMicrotask(() => options.success({ statusCode: 200, data: frame(done('完成')) }))
      return { abort() {} }
    },
  }
  t.after(() => { delete globalThis.wx })
  const result = await api.post('/readings', { draw_id: 'draw' })
  assert.equal(result.content, '完成')
  assert.equal(warnings.length, 3)
  assert.equal(ids.length, 4)
  assert.ok(ids[0].length >= 8)
  assert.equal(new Set(ids).size, 1)
  assert.deepEqual(masks, [])
})

test('online reading dispatches complete sections without a typewriter or duplicate revisions', async (t) => {
  let onChunk, created
  globalThis.wx = {
    getStorageSync: () => 'token',
    cloud: {
      init() {},
      callContainer(options) {
        created = options.data
        options.success({ statusCode: 202, data: { job_id: 'online' } })
      },
    },
    request(options) {
      assert.equal(new URL(options.url).pathname, '/client-jobs/online/events')
      return { onChunkReceived(cb) { onChunk = cb }, abort() {} }
    },
  }
  t.after(() => { delete globalThis.wx })
  const snapshots = []
  const task = api.readingStream({ drawId: 'draw1' }, (parts) => snapshots.push(parts))
  await sleep(0)
  assert.equal(created.staged, true)
  assert.equal(created.payload.draw_id, 'draw1')
  const part = (revision, sections) => frame({ status: 'pending', revision, sections })
  const first = part(1, ['第一张'])
  const second = part(2, ['第一张', '完整的整体'])
  onChunk({ data: first + first + second + first })
  assert.deepEqual(snapshots, [['第一张'], ['第一张', '完整的整体']])
  onChunk({ data: frame(done('最终答案')) })
  assert.equal((await task.done).content, '最终答案')
})

test('a burst of paragraphs stays paced across completion without leaking a partial line', async (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'] })
  const { task, connections, paints } = setup()
  await Promise.resolve()
  const connection = connections[0]
  connection.chunk(frame(partial('第一段还在写', 1)))
  assert.deepEqual(paints, [])
  connection.chunk(frame(partial('第一段。\r\n\r\n第二段。\n第三', 2)))
  assert.deepEqual(paints, ['第一段。'])
  connection.chunk(frame(done('第一段。\n\n第二段。\n第三段。')))
  t.mock.timers.tick(419)
  assert.deepEqual(paints, ['第一段。'])
  t.mock.timers.tick(1)
  assert.deepEqual(paints, ['第一段。', '第一段。\n\n第二段。'])
  t.mock.timers.tick(420)
  await task.done
  assert.deepEqual(paints, ['第一段。', '第一段。\n\n第二段。', '第一段。\n\n第二段。\n\n第三段。'])
})

test('manual reading sends a single job and leaving only closes the subscription', async (t) => {
  const manual = { question: '看什么', spread_id: 'single_card', cards: [{ position: 'card' }] }
  const submissions = []
  let closed = 0
  globalThis.wx = {
    getStorageSync: () => 'token',
    cloud: {
      init() {},
      callContainer(options) {
        submissions.push(options.data)
        options.success({ statusCode: 202, data: { job_id: 'manual' } })
      },
    },
    request(options) {
      assert.equal(new URL(options.url).pathname, '/client-jobs/manual/events')
      return { onChunkReceived() {}, abort() { closed++ } }
    },
  }
  t.after(() => { delete globalThis.wx })
  const task = api.readingStream({ manual }, () => {})
  await sleep(0)
  task.cancel()
  await assert.rejects(task.done, /已取消/)
  assert.equal(closed, 1)
  assert.equal(submissions.length, 1)
  assert.equal(submissions[0].operation, 'manual_reading')
  assert.equal(submissions[0].staged, true)
  assert.deepEqual(submissions[0].payload, manual)
})

test('resuming a reading from history only subscribes to the original job', async (t) => {
  const paths = []
  globalThis.wx = {
    getStorageSync: () => 'token',
    cloud: { init() {}, callContainer() { assert.fail('must not start a second job') } },
    request(options) {
      paths.push(new URL(options.url).pathname)
      queueMicrotask(() => options.success({ statusCode: 200, data: frame(done('已保存')) }))
      return { abort() {} }
    },
  }
  t.after(() => { delete globalThis.wx })
  const result = await api.readingStream({ drawId: 'draw1', jobId: 'original' }, () => {}).done
  assert.deepEqual(paths, ['/client-jobs/original/events'])
  assert.equal(result.content, '已保存')
})

test('a silent follow-up reconnects after missing heartbeats without submitting again', async (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'] })
  const { task, connections, paints } = setup()
  await Promise.resolve()
  connections[0].chunk(frame(partial('第一段。\n第二段。\n', 2)))
  t.mock.timers.tick(8000)
  connections[0].chunk(': ping\r\n\r\n')
  t.mock.timers.tick(19999)
  assert.equal(connections.length, 1)
  t.mock.timers.tick(1)
  assert.equal(connections.length, 2)
  connections[0].chunk(frame(done('过时的回答。')))
  connections[1].chunk(frame(done('第一段。\n第二段。\n第三段。')))
  assert.equal((await task.done).content, '第一段。\n第二段。\n第三段。')
  assert.deepEqual(paints, ['第一段。', '第一段。\n\n第二段。', '第一段。\n\n第二段。\n\n第三段。'])
  t.mock.timers.tick(230000)
  assert.equal(connections.length, 2)
})
