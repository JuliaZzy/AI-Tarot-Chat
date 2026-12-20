import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { setTimeout as sleep } from 'node:timers/promises'
import { streamJob } from '../src/utils/job-stream.js'

const require = createRequire(import.meta.url)
const api = require('../../miniprogram/utils/api.js')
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

test('WeChat uses one authenticated event stream and drains split frames one character at a time', async (t) => {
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
  const wire = ': ping\r\n\r\n' + frame(partial('你🌙', 1)) + frame(done('你🌙好。'))
  for (const byte of Buffer.from(wire)) onChunk({ data: Uint8Array.of(byte).buffer })
  assert.deepEqual(paints, [])
  assert.deepEqual(await task.done, { content: '你🌙好。' })
  assert.deepEqual(paints, ['你', '你🌙', '你🌙好', '你🌙好。'])
  assert.deepEqual(urls, ['/client-jobs', '/client-jobs/abc/events'])
  assert.equal(aborted, true)
})

test('real rewrite pauses the old bubble and missing reset on done never clears or replays it', async () => {
  const { task, connections, paints, first } = setup()
  await sleep(0)
  const connection = connections[0]
  connection.chunk(frame(partial('旧稿尚未完成', 1)))
  assert.equal(await first, '旧')
  connection.chunk(frame(partial('', 2, 1)) + frame(partial('新的回答', 3, 1)))
  await sleep(90)
  connection.chunk(frame(done('新的回答')))
  assert.deepEqual(await task.done, { content: '新的回答' })
  assert.deepEqual(paints, ['旧'])
})

test('reconnection resumes the same job, ignoring stale snapshots and late packets', async () => {
  const { task, connections, paints, first } = setup()
  await sleep(0)
  connections[0].chunk(frame(partial('你好', 2)))
  await first
  connections[0].close(0)
  await sleep(550)
  assert.equal(connections.length, 2)
  connections[0].chunk(frame(done('过时的内容')))
  connections[1].chunk(frame(partial('错', 1)) + frame(partial('你好啊', 3)) + frame(done('你好啊')))
  assert.deepEqual(await task.done, { content: '你好啊' })
  assert.deepEqual(paints, ['你', '你好', '你好啊'])
})

test('failure does not emit empty content and cancellation stops the display clock', async () => {
  const { task, connections, paints, first } = setup()
  await sleep(0)
  connections[0].chunk(frame(partial('你好', 1)))
  await first
  connections[0].chunk(frame({ status: 'error', detail: '无法保存' }))
  await assert.rejects(task.done, /无法保存/)
  assert.deepEqual(paints, ['你'])
  const next = setup()
  await sleep(0)
  next.connections[0].chunk(frame(done('已有回答，尚未显示')))
  next.task.cancel()
  await assert.rejects(next.task.done, /已取消/)
  await sleep(90)
  assert.deepEqual(next.paints, [])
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
  assert.deepEqual(paints, ['你', '你好'])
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
