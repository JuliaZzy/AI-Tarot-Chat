import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const config = require('../../miniprogram/config.js')
const musicModule = require.resolve('../../miniprogram/utils/music.js')

test('WeChat downloads large background music over HTTPS and reuses the local file', async (t) => {
  const data = new ArrayBuffer(2705635)
  const path = '/user/hypnotic-piano.mp3'
  const requests = []
  const played = []
  const files = new Map()
  let cloudCalls = 0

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
        cloudCalls++
        options.fail({ errCode: -1 })
      },
    },
    request(options) {
      requests.push(options)
      if (requests.length === 1) {
        options.success({ statusCode: 503, header: { 'Retry-After': '0.001' }, data: new ArrayBuffer(0) })
      } else {
        options.success({ statusCode: 200, header: { 'Content-Type': 'audio/mpeg' }, data })
      }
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
  assert.equal(cloudCalls, 0)
  assert.equal(requests.length, 2)
  for (const request of requests) {
    assert.equal(request.url, config.streamBaseUrl + '/music/hypnotic-piano.mp3')
    assert.equal(request.responseType, 'arraybuffer')
  }
  assert.equal(files.get(path), data)
  assert.deepEqual(played, [path])

  delete require.cache[musicModule]
  await require(musicModule).start()
  assert.equal(requests.length, 2)
  assert.deepEqual(played, [path, path])
})
