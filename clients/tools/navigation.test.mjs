import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

function navigator() {
  let current = { route: 'pages/mine/mine', options: {} }
  const calls = []
  const module = { exports: {} }
  vm.runInNewContext(readFileSync(new URL('../../miniprogram/utils/navigation.js', import.meta.url), 'utf8'), {
    module,
    getCurrentPages: () => [current],
    wx: {
      redirectTo: (options) => calls.push(options),
      navigateBack: (options) => calls.push({ nativeBack: true, ...options }),
    },
  })
  return { nav: module.exports, calls, at: (route, options = {}) => { current = { route, options } } }
}

test('nested pages enter and return without native push/pop slides', () => {
  const { nav, calls, at } = navigator()
  nav.open({ url: '/pages/decks/decks' })
  calls.at(-1).success({})
  at('pages/decks/decks')
  nav.open({ url: '/pages/deck/deck?id=rider-waite' })
  calls.at(-1).success({})
  nav.back()
  assert.equal(calls.at(-1).url, '/pages/decks/decks')
  calls.at(-1).success({})
  nav.back()
  assert.equal(calls.at(-1).url, '/pages/mine/mine')
})

test('failed navigation leaves the return trail intact and preserves query parameters', () => {
  const { nav, calls, at } = navigator()
  at('pages/deck/deck', { id: 'a b' })
  nav.open({ url: '/pages/facts/facts' })
  calls.at(-1).success({})
  nav.back({ fail() {} })
  assert.equal(calls.at(-1).url, '/pages/deck/deck?id=a%20b')
  calls.at(-1).fail()
  nav.back()
  assert.equal(calls.at(-1).url, '/pages/deck/deck?id=a%20b')
  nav.reset()
  nav.back()
  assert.equal(calls.at(-1).nativeBack, true)
})
