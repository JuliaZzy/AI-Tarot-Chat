import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const question = '我在这家公司已经工作了很多年，和同事相处也很愉快。但现在有个外地的机会，我该走还是留？'
const summary = '我该留在原公司还是接受外地的工作？'

function focusPage(focus, result, source = question) {
  let page
  const calls = []
  const app = { globalData: { ritual: { question: source, focus, spreadId: 'single_card', cut: true } } }
  vm.runInNewContext(readFileSync(new URL('../../miniprogram/pages/focus/focus.js', import.meta.url), 'utf8'), {
    require: () => ({
      async post(url, body) {
        calls.push([url, body.question])
        return result
      },
    }),
    getApp: () => app,
    Page: (definition) => { page = definition },
    setInterval: () => 1,
    clearInterval() {},
  })
  page.setData = (patch) => Object.assign(page.data, patch)
  return { page, app, calls }
}

test('only a manual spread with a long question requests a focus summary once', async () => {
  const { page, app, calls } = focusPage(question, { focus: summary })
  const pending = page.onLoad()
  assert.equal(page.data.focus, '')
  assert.equal(page.data.settling, true)
  await pending
  assert.deepEqual(calls, [['/spreads/focus', question]])
  assert.equal(page.data.focus, summary)
  assert.equal(page.data.settling, false)
  assert.equal(app.globalData.ritual.question, question)
})

test('recommendations use the intent summary without requesting focus', async () => {
  const { page, app, calls } = focusPage(question, null)
  app.globalData.ritual.intent = { short_question: summary }
  await page.onLoad()
  assert.deepEqual(calls, [])
  assert.equal(page.data.focus, summary)
})

test('invalid legacy recommendations never trigger an extra model call or show a prefix', async () => {
  const { page, app, calls } = focusPage(question.slice(0, 20), null)
  app.globalData.ritual.recommendations = [{ spread_id: 'single_card' }]
  await page.onLoad()
  assert.deepEqual(calls, [])
  assert.equal(page.data.focus, question)
})

test('valid summaries, short questions and complete clarifications need no new request', async () => {
  for (const [source, focus] of [[question, summary], ['明天会怎样', '明天会怎样'], ['帮我看看', '帮我看看；我想看我们的关系']]) {
    const { page, calls } = focusPage(focus, null, source)
    await page.onLoad()
    assert.deepEqual(calls, [])
    assert.equal(page.data.focus, focus)
  }
})

test('a late summary cannot overwrite the next question', async () => {
  const { page, app } = focusPage(question, { focus: summary })
  const pending = page.onLoad()
  page.onUnload()
  app.globalData.ritual = { question: '下一个问题' }
  await pending
  assert.equal(app.globalData.ritual.focus, undefined)
})
