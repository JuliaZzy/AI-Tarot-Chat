import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import * as reading from '../src/utils/reading.js'
const { readingStages } = reading

test('reading wait staggers characters without dots and cancels a pending line swap on exit', (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout'] })
  let component
  vm.runInNewContext(readFileSync(new URL('../../miniprogram/components/ritual-wait/ritual-wait.js', import.meta.url), 'utf8'), {
    Component: (definition) => { component = definition },
    setInterval, clearInterval, setTimeout, clearTimeout,
  })
  const wait = {
    ...component.methods,
    data: { ...component.data, wave: true },
    setData(patch) { Object.assign(this.data, patch) },
  }
  component.lifetimes.attached.call(wait)
  const { letters, shown } = wait.data
  assert.ok(letters.length > 1)
  assert.equal(letters.map(({ char }) => char).join(''), shown)
  assert.doesNotMatch(shown, /[.…·]/)
  assert.ok(letters.every(({ delay }, i) => !i || delay > letters[i - 1].delay))
  t.mock.timers.tick(4000)
  assert.equal(wait.data.phase, 'out')
  component.lifetimes.detached.call(wait)
  t.mock.timers.tick(5000)
  assert.equal(wait.data.letters, letters)

  wait.data.label = '正在思考'
  component.lifetimes.attached.call(wait)
  t.mock.timers.tick(5000)
  assert.equal(wait.data.shown, '正在思考')
  assert.equal(wait.data.phase, 'in')
  component.lifetimes.detached.call(wait)
})

function readingPage(browserWindow, nativeWindow, api = {}) {
  let page
  let scrolls = 0
  const listeners = new Map()
  const viewport = browserWindow?.visualViewport
  if (viewport) {
    viewport.addEventListener = (name, callback) => listeners.set(name, callback)
    viewport.removeEventListener = (name, callback) => {
      if (listeners.get(name) === callback) listeners.delete(name)
    }
  }
  vm.runInNewContext(readFileSync(new URL('../../miniprogram/pages/reading/reading.js', import.meta.url), 'utf8'), {
    require: (name) => ({
      '../../utils/api': api,
      '../../utils/reading': reading,
      '../../utils/markdown': { toNodes: (text) => [text] },
    }[name]),
    Page: (definition) => { page = definition },
    getApp: () => ({ globalData: { readingView: {} } }),
    setTimeout: () => 1,
    clearTimeout: () => {},
    window: browserWindow,
    wx: {
      getWindowInfo: () => ({ ...nativeWindow }),
      nextTick: (callback) => callback(),
      pageScrollTo: () => { scrolls += 1 },
      createSelectorQuery: () => {
        const query = {
          in: () => query,
          select: () => query,
          boundingClientRect: (callback) => { callback({ height: 120 }); return query },
          exec: () => {},
        }
        return query
      },
    },
  })
  page.setData = (patch) => {
    for (const [path, value] of Object.entries(patch)) {
      const keys = path.replace(/\[(\d+)\]/g, '.$1').split('.')
      const target = keys.slice(0, -1).reduce((data, key) => data[key], page.data)
      target[keys.at(-1)] = value
    }
  }
  page.data.hasReading = true
  return { page, listeners, scrolls: () => scrolls }
}

test('native keyboard lifts the composer and resets when dismissed', () => {
  const { page, scrolls } = readingPage()
  page.onComposerFocus({ detail: { height: 300 } })
  assert.equal(page.data.composerFocused, true)
  assert.equal(page.data.keyboardInset, 300)
  assert.equal(page.data.composerHeight, 120)
  assert.equal(scrolls(), 0, 'Focusing the fixed composer must not scroll the reading')
  page.onComposerKeyboard({ detail: { height: 340 } })
  assert.equal(page.data.keyboardInset, 340)
  page.onComposerBlur()
  assert.equal(page.data.keyboardInset, 0)
  page.onComposerKeyboard({ detail: { height: 0 } })
  assert.equal(page.data.composerFocused, false)
  assert.equal(page.data.keyboardInset, 0)
})

test('native composer only lifts by the keyboard height left after the host resizes', () => {
  const size = { windowWidth: 390, windowHeight: 844 }
  const { page } = readingPage(undefined, size)
  page.show = () => {}
  page.onLoad()
  page.onComposerFocus({ detail: { height: 300 } })
  assert.equal(page.data.keyboardInset, 300)
  size.windowHeight = 644
  page.onResize({ size: { ...size } })
  assert.equal(page.data.keyboardInset, 100)
  size.windowHeight = 544
  page.onResize({ size: { ...size } })
  page.onComposerKeyboard({ detail: { height: 300 } })
  assert.equal(page.data.keyboardInset, 0)
  page.onComposerKeyboard({ detail: { height: 340 } })
  assert.equal(page.data.keyboardInset, 40)
  page.onComposerBlur()
  assert.equal(page.data.keyboardInset, 0)
})

test('a native resize arriving before focus does not cause a second lift', () => {
  const size = { windowWidth: 390, windowHeight: 844 }
  const { page } = readingPage(undefined, size)
  page.show = () => {}
  page.onLoad()
  size.windowHeight = 544
  page.onResize({ size: { ...size } })
  page.onComposerFocus({ detail: { height: 300 } })
  assert.equal(page.data.keyboardInset, 0)
})

test('web keyboard accounts for viewport panning and layout resizing without a double lift', () => {
  const browserWindow = { innerHeight: 844, visualViewport: { height: 544, offsetTop: 40 } }
  const { page, listeners } = readingPage(browserWindow)
  page.show = () => {}
  page.onLoad()
  page.onComposerFocus({ detail: {} })
  assert.equal(page.data.keyboardInset, 260)
  page.onComposerKeyboard({ detail: { height: 300 } })
  assert.equal(page.data.keyboardInset, 260)
  browserWindow.innerHeight = 544
  browserWindow.visualViewport.offsetTop = 0
  listeners.get('resize')()
  assert.equal(page.data.keyboardInset, 0)
  page.onUnload()
  assert.equal(listeners.size, 0)
})

test('long drafts grow to five lines and whitespace cannot be sent', () => {
  const { page } = readingPage()
  page.onFollow({ detail: { value: ' \n ' } })
  assert.equal(page.data.canSend, false)
  page.onFollow({ detail: { value: '我现在可以先做什么？' } })
  assert.equal(page.data.canSend, true)
  page.onComposerLineChange({ detail: { lineCount: 12 } })
  assert.equal(page.data.composerLines, 5)
  page.onComposerLineChange({ detail: { lineCount: 1 } })
  assert.equal(page.data.composerLines, 2)
})

test('overall opens once at the top and later corrections preserve a manual fold', () => {
  const { page, scrolls } = readingPage()
  page.toggleOverall()
  assert.equal(page.data.overallOpen, false)
  page.onPageScroll({ scrollTop: 0 })
  page.setOverall('整体')
  assert.equal(page.data.overallOpen, true)
  page.toggleOverall()
  page.setOverall('校验后的整体')
  assert.equal(page.data.overallOpen, false)
  assert.equal(scrolls(), 0)
})

test('opening a card or scrolling keeps the summary closed until tapped, without moving the page', () => {
  for (const action of ['card', 'scroll']) {
    const { page, scrolls } = readingPage()
    page.data.cards = [{ open: false }]
    if (action === 'card') page.toggleCard({ currentTarget: { dataset: { index: 0 } } })
    else page.onPageScroll({ scrollTop: 12 })
    page.setOverall('生成完成')
    assert.equal(page.data.overallOpen, false)
    assert.equal(page.data.overall, '生成完成')
    page.toggleOverall()
    assert.equal(page.data.overallOpen, true)
    assert.equal(page.data.cards[0].open, action === 'card')
    assert.equal(scrolls(), 0)
  }
})

test('a saved reading opens the summary with every individual card folded', () => {
  const { page, scrolls } = readingPage()
  page.show({ cards: [{ index: '01', open: true }], content: '## 解牌\n### 01\n甲\n## 整体\n整体' })
  assert.equal(page.data.overallOpen, true)
  assert.equal(page.data.cards[0].open, false)
  assert.equal(scrolls(), 0)
})

test('sending, adding followup paragraphs and finalizing never scroll to the end', async () => {
  let publish
  const result = Promise.withResolvers()
  const { page, scrolls } = readingPage(undefined, undefined, {
    followStream(sessionId, payload, onEvent) {
      publish = (text) => onEvent({ type: 'text', text })
      return { done: result.promise }
    },
  })
  Object.assign(page.data, { sessionId: 's1', followQuestion: '下一步呢？' })
  const completion = page.sendFollow()
  publish('第一段')
  page.onPageScroll({ scrollTop: 90 })
  publish('第一段\n\n第二段')
  assert.equal(page.data.followups[0].paragraphs.length, 2)
  result.resolve({ content: '第一段\n\n第二段' })
  await completion
  assert.equal(page.data.followups[0].pending, false)
  assert.equal(scrolls(), 0)
})

test('late completion drains a burst one block at a time and never redraws unchanged cards', (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'] })
  const paints = []
  const result = { content: '## 解牌\n### 01\n甲\n### 02\n乙\n## 整体\n整体\n## 建议与反思\n- 建议' }
  let finished = false
  const flow = readingStages([{}, {}], (index, text) => paints.push([index, text]), () => { finished = true })
  flow.update(['甲'])
  flow.update(['甲', '乙', '整体'])
  assert.deepEqual(paints, [[0, '甲']])
  t.mock.timers.tick(360)
  assert.equal(paints[1][1], '乙')
  flow.complete(result)
  t.mock.timers.tick(360)
  assert.equal(finished, false)
  t.mock.timers.tick(360)
  assert.equal(finished, true)
  assert.deepEqual(paints, [[0, '甲'], [1, '乙'], [2, '整体'], [3, '建议']])
})

test('final notes stay paired with the correct card when the significator section comes last', (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'] })
  const paints = []
  const cards = [{ position: '指示牌' }, { position: '现状' }]
  const flow = readingStages(cards, (index, text) => paints.push([index, text]), () => {})
  flow.update(['主题'])
  flow.complete({ content: '## 解牌\n### 02\n当前处境\n### 01\n主题\n## 整体\n总结' })
  t.mock.timers.tick(360)
  assert.deepEqual(paints, [[0, '主题'], [1, '当前处境']])
  flow.stop()
})

test('validated rewrite patches the visible card once and discards the queued summary', (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'] })
  const paints = []
  const flow = readingStages([{}], (index, text) => paints.push([index, text]), () => {})
  flow.update(['旧牌', '旧整体'])
  flow.complete({ content: '## 解牌\n### 01\n新牌\n## 整体\n新整体\n## 建议与反思\n- 建议' })
  t.mock.timers.tick(360)
  assert.deepEqual(paints, [[0, '旧牌'], [0, '新牌'], [1, '新整体']])
  flow.stop()
  t.mock.timers.tick(360)
  assert.equal(paints.length, 3)
})

test('a plain care message is readable immediately, without empty headings or fake cards', () => {
  const paints = []
  const flow = readingStages([{}], (_, text) => paints.push(text), () => paints.push('done'))
  flow.complete({ content: '我在听。' })
  assert.deepEqual(paints, ['我在听。', 'done'])
})

test('history ignores an old empty cache and caches only the saved reading', async () => {
  let page
  const app = { globalData: {} }
  const detailKey = 'history:detail:draw1:token'
  const storage = new Map([
    ['access_token', 'token'],
    ['history:list:token', { revision: 'r1' }],
    [detailKey, { revision: 'r1', view: { content: '' } }],
  ])
  const detail = { id: 'draw1', session_id: 's1', job_id: 'active', reading: null }
  const requests = []
  const dependencies = {
    watch() {}, open() {},
    async get(url) { requests.push(url); return detail },
    fail(message) { assert.fail(message) },
  }
  vm.runInNewContext(readFileSync(new URL('../../miniprogram/pages/history/history.js', import.meta.url), 'utf8'), {
    require: () => dependencies,
    Page: (definition) => { page = definition },
    getApp: () => app,
    wx: { getStorageSync: (key) => storage.get(key), setStorageSync: (key, value) => storage.set(key, value) },
  })
  page.setData = (patch) => Object.assign(page.data, patch)
  const tap = { currentTarget: { dataset: { id: 'draw1' } } }
  await page.open(tap)
  assert.equal(app.globalData.readingView.jobId, 'active')
  assert.equal(storage.get(detailKey).view.jobId, undefined)
  detail.reading = { id: 'r', content: '已保存' }
  await page.open(tap)
  assert.equal(app.globalData.readingView.jobId, '')
  assert.equal(app.globalData.readingView.content, '已保存')
  app.globalData.readingView = null
  await page.open(tap)
  assert.equal(app.globalData.readingView.content, '已保存')
  assert.deepEqual(requests, ['/history/draws/draw1', '/history/draws/draw1'])
})
