import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

function homePage(window) {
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
  })
  page.setData = (patch) => Object.assign(page.data, patch)
  page.onLoad()
  page.openAsk()
  return page
}

test('native question editor fits between the menu and keyboard and resets on blur', () => {
  const page = homePage()
  assert.equal(page.data.editorTop, 80)
  page.onEditorFocus({ detail: { height: 300 } })
  assert.equal(page.data.keyboardInset, 300)
  assert.equal(page.data.compactEditor, true)
  page.onEditorKeyboard({ detail: { height: 350 } })
  assert.equal(page.data.keyboardInset, 350)
  page.onEditorBlur()
  assert.equal(page.data.keyboardInset, 0)
  assert.equal(page.data.compactEditor, false)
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
  assert.equal(page.data.keyboardInset, 300)
  visualViewport.offsetTop = 0
  listeners.get('scroll')()
  assert.equal(page.data.keyboardInset, 344)
  window.innerHeight = visualViewport.height = 320
  listeners.get('resize')()
  assert.equal(page.data.keyboardInset, 0)
  assert.equal(page.data.compactEditor, true)
  page.onUnload()
  assert.equal(listeners.size, 0)
})
