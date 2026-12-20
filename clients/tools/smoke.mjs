import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-proxy-server', '--autoplay-policy=no-user-gesture-required'] })
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
await page.route(/\/(?:api\/)?(?:auth|spreads|draws|readings|client-jobs|sessions|decks|cards|music|history|memory)(?:[/?]|$)/, async (route) => {
  const url = new URL(route.request().url())
  const response = await route.fetch({ url: (process.env.UI_TEST_API || 'http://127.0.0.1:18003') + url.pathname.replace(/^\/api/, '') + url.search })
  await route.fulfill({ response })
})
try {
  await page.goto(process.argv[2] || process.env.UI_TEST_URL || 'http://127.0.0.1:5176/')
  await page.locator('.ask-seal').waitFor()
  await page.locator('.ask-seal').tap()
  await page.locator('textarea').fill('我想了解这段关系接下来会如何发展')
  await page.locator('.dialog-actions .btn-primary').tap()
  await page.waitForURL('**/pages/spread/spread', { timeout: 20000 })
  await page.locator('.spread-card').first().waitFor()
  mkdirSync('artifacts', { recursive: true })
  await page.screenshot({ path: 'artifacts/mobile-spread.png', fullPage: true })
  await page.locator('.spread-card').first().tap()
  await page.waitForURL('**/pages/shuffle/shuffle')
  await page.locator('.pair .btn-secondary').tap()
  await page.locator('.pair .btn-primary:not([disabled="true"])').waitFor()
  await page.locator('.pair .btn-primary').tap()
  await page.waitForURL('**/pages/focus/focus')
  await page.getByText('我念好了', { exact: true }).tap()
  await page.waitForURL('**/pages/draw/draw', { timeout: 30000 })
  await page.locator('.deck-pane').first().locator('.slot-face').first().waitFor()
  const slots = page.locator('.deck-pane').first().locator('.slot-face')
  const count = await slots.count()
  for (let index = 0; index < count; index++) {
    const cardId = await page.locator('.table-card:not(.taken)').evaluateAll((cards) =>
      cards.sort((a, b) => Number(b.style.zIndex) - Number(a.style.zIndex))[0].id)
    await page.locator(`#${cardId}`).tap()
  }
  await page.locator('.interpret-pill.show').tap()
  await page.waitForURL('**/pages/reading/reading', { timeout: 20000 })
  await page.locator('.page').waitFor()
  await page.locator('.composer-dock').waitFor()
  assert.equal(await page.getByText('开启新占卜', { exact: true }).count(), 0)
  await page.locator('.composer-input textarea').fill('   ')
  await page.locator('.composer .send[disabled]').waitFor()
  await page.locator('.composer-input textarea').fill('我现在可以先做什么？')
  await page.locator('.composer .send:not([disabled])').waitFor()
  const composer = await page.locator('.composer').boundingBox()
  const send = await page.locator('.composer .send').boundingBox()
  assert.ok(send.width < 50 && send.x > composer.x && send.x + send.width < composer.x + composer.width, 'Send icon stays compact and inside the input box')
  await page.evaluate(() => {
    Object.defineProperties(window.visualViewport, {
      height: { configurable: true, get: () => window.innerHeight - 300 },
      offsetTop: { configurable: true, value: 0 },
    })
    window.visualViewport.dispatchEvent(new Event('resize'))
  })
  await page.waitForFunction(() => {
    const dock = document.querySelector('.composer-dock').getBoundingClientRect()
    return dock.bottom <= window.innerHeight - 299
  })
  await page.screenshot({ path: 'artifacts/mobile-reading-keyboard.png' })
  await page.evaluate(() => {
    delete window.visualViewport.height
    delete window.visualViewport.offsetTop
    window.visualViewport.dispatchEvent(new Event('resize'))
  })
  await page.screenshot({ path: 'artifacts/mobile-reading.png', fullPage: true })
  await page.locator('.composer .send').tap()
  await page.waitForFunction(() => document.querySelector('.composer-input textarea').value === '')
  await page.locator('.bubble.mine').getByText('我现在可以先做什么？', { exact: true }).waitFor()
  await page.locator('.bubble.theirs .rich').waitFor()
  await page.locator('.caret').waitFor({ state: 'hidden' })
  await page.locator('.composer-input textarea').fill('能具体说说第一步吗？')
  await page.locator('.composer .send').tap()
  await page.waitForFunction(() => document.querySelector('.composer-input textarea').value === '')
  await page.locator('.turn').nth(1).locator('.bubble.theirs .rich').waitFor()
  await page.locator('.caret').waitFor({ state: 'hidden' })
  assert.equal(await page.locator('.turn').count(), 2)
  await page.waitForFunction(() => {
    const bubbles = document.querySelectorAll('.bubble.theirs')
    return bubbles[bubbles.length - 1].getBoundingClientRect().bottom <= document.querySelector('.composer-dock').getBoundingClientRect().top
  })
  await page.screenshot({ path: 'artifacts/mobile-followup-chat.png' })
  await page.locator('.bar .icon:not(.ghost)').first().tap()
  await page.locator('.dock [data-key="archive"]').tap()
  await page.locator('.record').first().waitFor()
  await page.locator('.record').first().tap()
  await page.getByText('我现在可以先做什么？', { exact: true }).waitFor()
  await page.locator('.bar .icon:not(.ghost)').first().tap()
  await page.locator('.dock [data-key="self"]').tap()
  await page.getByText('牌面', { exact: true }).waitFor()
  for (const [label, route] of [['牌面', 'decks'], ['记在心里的事', 'facts'], ['过往会话', 'episodes']]) {
    await page.getByText(label, { exact: true }).tap()
    await page.waitForURL(`**/pages/${route}/${route}`)
    const content = page.locator('.flow.page-enter')
    assert.equal(await content.evaluate((el) => getComputedStyle(el).animationName), 'rise-in')
    await content.evaluate((el) => Promise.all(el.getAnimations().map((animation) => animation.finished)))
    await page.locator('.bar .icon:not(.ghost):visible').first().tap()
    assert.equal(await page.locator('.flow.page-leave').evaluate((el) => getComputedStyle(el).animationName), 'slide-out')
    await page.waitForURL('**/pages/mine/mine')
  }
  await page.locator('.sheet .row').first().tap()
  await page.waitForURL('**/pages/decks/decks')
  await page.locator('.deck-card').first().waitFor()
  const secondDeck = page.locator('.deck-card').nth(1)
  await secondDeck.locator('.check').tap()
  await secondDeck.locator('.check.on').waitFor()
  assert.equal(await page.locator('.deck-card .deck-lock').count(), 3)
  for (const [id, count] of [['visconti-sforza', 73], ['oswald-wirth', 22], ['etteilla', 75]]) {
    const row = page.locator(`.deck-card[data-id="${id}"]`)
    assert.equal(await row.locator('.check-box').count(), 0)
    await row.locator('.deck-lock').tap()
    await page.waitForURL(`**/pages/deck/deck?id=${id}`)
    await page.locator('.head .deck-lock').waitFor()
    assert.equal(await page.locator('.head .check-box').count(), 0)
    await page.waitForLoadState('networkidle')
    assert.equal(await page.locator('.cell .img').count(), count)
    await page.locator('.bar .icon:not(.ghost):visible').first().tap()
    await page.waitForURL('**/pages/decks/decks')
    await secondDeck.locator('.check.on').waitFor()
  }
  await page.setViewportSize({ width: 1440, height: 1000 })
  const width = await page.locator('uni-page-body').evaluate((element) => element.getBoundingClientRect().width)
  assert.ok(width <= 480, `Desktop must retain phone UI: ${width}`)
  await page.screenshot({ path: 'artifacts/desktop-phone-layout.png', fullPage: true })
  await secondDeck.tap()
  await page.waitForURL('**/pages/deck/deck?id=*')
  await page.locator('.cell').first().waitFor()
  assert.equal(await page.locator('.cell').count(), 78)
  await page.waitForLoadState('networkidle')
  assert.equal(await page.locator('.cell .fallback').count(), 0, 'All 78 card faces must load')
  assert.deepEqual(errors, [])
  console.log('UI passed: home, recommendation, shuffle, cut, focus, draw, reading, followup, history, deck selection and desktop phone layout')
} catch (error) {
  console.log('UI errors:', errors)
  console.log('PAGE:', await page.locator('body').innerText())
  mkdirSync('artifacts', { recursive: true })
  await page.screenshot({ path: 'artifacts/failure.png', fullPage: true })
  throw error
} finally {
  await page.unrouteAll({ behavior: 'wait' })
  await browser.close()
}
