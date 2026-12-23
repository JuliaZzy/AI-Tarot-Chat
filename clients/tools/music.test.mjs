import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const config = require('../../miniprogram/config.js')
const musicModule = require.resolve('../../miniprogram/utils/music.js')

test('WeChat downloads music in internal cloud ranges and reuses the complete local file', async (t) => {
  const data = Uint8Array.from({ length: 2705635 }, (_, i) => i % 251).buffer
  const path = '/user/hypnotic-piano.mp3'
  const requests = []
  const played = []
  const files = new Map()

  globalThis.wx = {
    env: { USER_DATA_PATH: '/user' },
    getDeviceInfo: () => ({ platform: 'devtools' }),
    getFileSystemManager: () => ({
      access(options) {
        if (files.has(options.path)) options.success()
        else options.fail()
      },
      writeFile(options) {
        files.set(options.filePath, options.data)
        options.success()
      },
    }),
    cloud: {
      init() {},
      callContainer(options) {
        requests.push(options)
        if (requests.length === 1) {
          options.success({ statusCode: 503, header: { 'Retry-After': '0.001' }, data: new ArrayBuffer(0) })
          return
        }
        const [, start, end] = /bytes=(\d+)-(\d+)/.exec(options.header.Range).map(Number)
        const chunk = data.slice(start, end + 1)
        options.success({
          statusCode: 206, data: chunk,
          header: { 'content-range': `bytes ${start}-${start + chunk.byteLength - 1}/${data.byteLength}` },
        })
      },
    },
    createInnerAudioContext: () => ({
      onCanplay() {}, onEnded() {}, onError() {},
      play() { played.push(this.src) },
    }),
  }
  t.mock.method(console, 'warn', () => {})
  t.after(() => { delete globalThis.wx })

  const music = require(musicModule)
  await Promise.all([music.start(), music.start()])
  assert.equal(requests.length, 7)
  for (const request of requests) {
    assert.equal(request.path, '/music/hypnotic-piano.mp3')
    assert.equal(request.header['X-WX-SERVICE'], config.cloudService)
    assert.equal(request.responseType, 'arraybuffer')
  }
  assert.deepEqual(files.get(path), data)
  assert.deepEqual(played, [path])

  delete require.cache[musicModule]
  await require(musicModule).start()
  assert.equal(requests.length, 7)
  assert.deepEqual(played, [path, path])
})
