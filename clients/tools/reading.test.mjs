import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

function readingPage(browserWindow) {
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
    require: () => ({}),
    Page: (definition) => { page = definition },
    getApp: () => ({ globalData: { readingView: {} } }),
    setTimeout: () => 1,
    clearTimeout: () => {},
    window: browserWindow,
    wx: {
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
  page.setData = (patch) => Object.assign(page.data, patch)
  page.data.hasReading = true
  return { page, listeners, scrolls: () => scrolls }
}

test('native keyboard lifts the composer and resets when dismissed', () => {
  const { page, scrolls } = readingPage()
  page.onComposerFocus({ detail: { height: 300 } })
  assert.equal(page.data.composerFocused, true)
  assert.equal(page.data.keyboardInset, 300)
  assert.equal(page.data.composerHeight, 120)
  assert.ok(scrolls() > 0)
  page.onComposerKeyboard({ detail: { height: 340 } })
  assert.equal(page.data.keyboardInset, 340)
  page.onComposerBlur()
  page.onComposerKeyboard({ detail: { height: 0 } })
  assert.equal(page.data.composerFocused, false)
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
