import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

function homePage(window, globals = {}) {
  let page
  const dependencies = {
    reset() {}, prepare() {}, watch() {},
    post: async () => ({ status: 'need_clarification', question: '哪一方面？', rec_id: 'test' }),
  }
  vm.runInNewContext(readFileSync(new URL('../../miniprogram/pages/home/home.js', import.meta.url), 'utf8'), {
    Page: (definition) => { page = definition },
    require: () => dependencies,
    window,
    setTimeout: (callback) => callback(),
    clearTimeout() {},
    wx: {
      getWindowInfo: () => ({ windowHeight: 740, windowWidth: 390 }),
      getMenuButtonBoundingClientRect: () => ({ bottom: 80 }),
    },
    ...globals,
  })
  page.setData = (patch) => Object.assign(page.data, patch)
  page.onLoad()
  page.openAsk()
  return page
}

test('question titles use the Beijing hour and include the evening title only from 20 through 5', () => {
  const daytime = ['此刻想问什么', '说说你的心事', '最近在烦什么', '想聊点什么', '写下你的疑问', '心中所问']
  const nighttime = ['今晚想问什么', ...daytime]
  for (const [time, titles] of [
    ['19:59', daytime],
    ['20:00', nighttime],
    ['05:59', nighttime],
    ['06:00', daytime],
  ]) {
    const now = Date.parse('2026-12-22T' + time + ':00+08:00')
    let random = 0
    const math = Object.create(Math, { random: { value: () => random } })
    const page = homePage(undefined, { Date: class extends Date { static now() { return now } }, Math: math })
    for (let index = 0; index < titles.length; index++) {
      random = (index + 0.5) / titles.length
      page.closeModal()
      page.openAsk()
      assert.equal(page.data.askTitle, titles[index], time)
    }
  }
})

test('question title stays fixed during editing and is selected again when reopened', () => {
  let now = Date.parse('2026-12-22T23:00:00+08:00')
  let random = 0
  let selections = 0
  const math = Object.create(Math, { random: { value: () => { selections++; return random } } })
  const page = homePage(undefined, { Date: class extends Date { static now() { return now } }, Math: math })
  assert.equal(page.data.askTitle, '今晚想问什么')
  now = Date.parse('2026-12-23T08:00:00+08:00')
  random = 0.99
  page.openAsk()
  page.onPromptInput({ detail: { value: '测试' } })
  page.onEditorFocus({ detail: { height: 300 } })
  page.toggleEditor()
  page.toggleEditor()
  assert.equal(page.data.askTitle, '今晚想问什么')
  assert.equal(selections, 1)
  page.closeModal()
  page.openAsk()
  assert.equal(page.data.askTitle, '心中所问')
  assert.equal(selections, 2)
})

test('native question editor fits between the menu and keyboard and resets on blur', () => {
  const page = homePage()
  assert.equal(page.data.editorTop, 80)
  assert.equal(page.data.editorBottom, 740)
  page.onEditorFocus({ detail: { height: 300 } })
  assert.equal(page.data.editorBottom, 440)
  page.onEditorKeyboard({ detail: { height: 350 } })
  assert.equal(page.data.editorBottom, 390)
  page.onEditorBlur()
  assert.equal(page.data.editorBottom, 740)
})

test('native question editor does not subtract the keyboard twice when the host resizes', () => {
  let windowHeight = 740
  const getWindowInfo = () => ({ windowHeight, windowWidth: 390 })
  const page = homePage(undefined, { wx: { getWindowInfo, getMenuButtonBoundingClientRect: () => ({ bottom: 80 }) } })
  windowHeight = 440
  page.onResize({ size: getWindowInfo() })
  assert.equal(page.data.editorBottom, 440)
  page.onEditorFocus({ detail: { height: 300 } })
  assert.equal(page.data.editorBottom, 440)
  page.onEditorKeyboard({ detail: { height: 340 } })
  assert.equal(page.data.editorBottom, 400)
  windowHeight = 400
  page.onResize({ size: getWindowInfo() })
  assert.equal(page.data.editorBottom, 400)
  page.onEditorBlur()
  windowHeight = 740
  page.onResize({ size: getWindowInfo() })
  assert.equal(page.data.editorBottom, 740)
})

test('expanding and collapsing preserve multiline drafts separately for each step', async () => {
  const page = homePage()
  const question = '最近在考虑换工作。\n该怎么准备？'
  page.onPromptInput({ detail: { value: question } })
  page.toggleEditor()
  assert.equal(page.data.editorExpanded, true)
  assert.equal(page.data.editorFocused, true)
  page.toggleEditor()
  assert.equal(page.data.question, question)
  assert.equal(page.data.hasPrompt, true)
  await page.recommend()
  assert.equal(page.data.step, 'clarify')
  assert.equal(page.data.hasPrompt, false)
  page.toggleEditor()
  page.onPromptInput({ detail: { value: '面试准备' } })
  page.toggleEditor()
  assert.equal(page.data.clarifyAnswer, '面试准备')
  assert.equal(page.data.question, question)
  page.closeModal()
  page.openAsk()
  assert.equal(page.data.editorExpanded, false)
  assert.equal(page.data.question, question)
  assert.equal(page.data.clarifyAnswer, '')
})

test('web editor tracks panning and resized layouts without counting the keyboard twice', () => {
  const listeners = new Map()
  const visualViewport = {
    height: 500, offsetTop: 44,
    addEventListener: (name, fn) => listeners.set(name, fn),
    removeEventListener: (name, fn) => { if (listeners.get(name) === fn) listeners.delete(name) },
  }
  const window = { innerWidth: 390, innerHeight: 844, visualViewport }
  const page = homePage(window)
  page.onEditorKeyboard({ detail: { height: 344 } })
  assert.equal(page.data.editorTop, 44)
  assert.equal(page.data.editorBottom, 544)
  visualViewport.offsetTop = 0
  listeners.get('scroll')()
  assert.equal(page.data.editorBottom, 500)
  window.innerHeight = visualViewport.height = 320
  listeners.get('resize')()
  assert.equal(page.data.editorBottom, 320)
  page.onUnload()
  assert.equal(listeners.size, 0)
})
