import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--no-proxy-server', '--autoplay-policy=no-user-gesture-required'] })
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
await page.route(/\/(?:api\/)?(?:auth|spreads|draws|readings|client-jobs|sessions|decks|music)(?:[/?]|$)/, async (route) => {
  const url = new URL(route.request().url())
  const response = await route.fetch({ url: (process.env.UI_TEST_API || 'http://127.0.0.1:18003') + url.pathname.replace(/^\/api/, '') + url.search })
  if (process.env.MOTION_SPREAD && /\/client-jobs\//.test(url.pathname)) {
    const body = await response.json()
    if (body.result?.recommendations?.length) {
      body.result.recommendations = [{ spread_id: process.env.MOTION_SPREAD, reason: '动画回归测试' }]
      await route.fulfill({ response, json: body })
      return
    }
  }
  await route.fulfill({ response })
})
mkdirSync('artifacts', { recursive: true })
try {
  await page.goto(process.env.UI_TEST_URL || 'http://127.0.0.1:5178/')
  await page.locator('.ask-seal').tap()
  await page.locator('textarea').fill('我想了解这段关系接下来会如何发展')
  await page.locator('.dialog-actions .btn-primary').tap()
  await page.waitForURL('**/pages/spread/spread', { timeout: 20000 })
  if (process.env.MOTION_SPREAD) await page.locator(`.spread-card[data-id="${process.env.MOTION_SPREAD}"]`).tap()
  else await page.locator('.spread-card').first().tap()
  await page.waitForURL('**/pages/shuffle/shuffle')
  await page.locator('.deck .i9').waitFor()
  await page.evaluate(() => {
    window.deckFrames = []
    const sample = () => {
      const deck = document.querySelector('.deck')
      if (!deck) return
      const xy = (selector) => { const m = new DOMMatrixReadOnly(getComputedStyle(deck.querySelector(selector)).transform); return [m.m41, m.m42] }
      const active = deck.querySelector('.i3').getAnimations().some((animation) => animation.playState === 'running')
      window.deckFrames.push({ t: performance.now(), pose: deck.className, top: xy('.i9'), cover: xy('.i3'), active })
      requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  })
  await page.locator('.pair .btn-secondary').tap()
  await page.locator('.deck.split').waitFor()
  await page.locator('.pair .btn-primary:not([disabled="true"])').waitFor()
  await page.locator('.pair .btn-primary').tap()
  await page.locator('.deck.cutting, .deck.cutting-sig').waitFor()
  await page.waitForTimeout(550)
  await page.screenshot({ path: 'artifacts/motion-cut-midway.png' })
  await page.waitForURL('**/pages/focus/focus')
  const deckFrames = await page.evaluate(() => window.deckFrames)
  writeFileSync('artifacts/motion-deck-frames.json', JSON.stringify(deckFrames, null, 2))
  const cut = deckFrames.filter((frame) => /cutting/.test(frame.pose))
  assert.ok(cut.length > 10, 'Captured the cut animation frames')
  assert.ok(cut.some((frame) => Math.abs(frame.top[0]) > 30), 'Top packet lifts and travels to the front')
  let held = 0, longestHold = 0
  for (let i = 1; i < cut.length; i++) {
    if (cut[i].active && cut[i].t - cut[0].t > 120) {
      const distance = Math.hypot(...cut[i].top.map((v, j) => v - cut[i - 1].top[j])) + Math.hypot(...cut[i].cover.map((v, j) => v - cut[i - 1].cover[j]))
      held = distance < 0.05 ? held + cut[i].t - cut[i - 1].t : 0
      longestHold = Math.max(held, longestHold)
    }
  }
  assert.ok(longestHold < 80, `Packets should keep moving: ${longestHold}ms hold`)
  await page.getByText('我念好了', { exact: true }).tap()
  await page.waitForURL('**/pages/draw/draw')
  await page.locator('.table-card').first().waitFor()
  await page.evaluate(() => {
    window.revealFrames = []
    const sample = () => {
      const flow = document.querySelector('.flow')
      if (!flow) return
      if (flow.classList.contains('revealing')) {
        const face = document.querySelector('.online-drawn .slot-face'), flip = face.querySelector('.flip'), table = document.querySelector('.table-bed')
        const rect = face.getBoundingClientRect()
        window.revealFrames.push({ t: performance.now(), scale: new DOMMatrixReadOnly(getComputedStyle(face).transform).m11, turn: new DOMMatrixReadOnly(getComputedStyle(flip).transform).m11, x: rect.x, y: rect.y, opacity: Number(getComputedStyle(table).opacity), tableHeight: table.getBoundingClientRect().height })
        if (document.querySelector('.interpret-pill.show')) return
      }
      requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  })
  const count = await page.locator('.online-drawn .slot-face').count()
  for (let i = 0; i < count; i++) {
    const id = await page.locator('.table-card:not(.taken)').evaluateAll((cards) => cards.sort((a, b) => Number(b.style.zIndex) - Number(a.style.zIndex))[0].id)
    await page.locator(`#${id}`).tap()
  }
  await page.locator('.online-drawn.gather').waitFor()
  await page.waitForTimeout(450)
  await page.screenshot({ path: 'artifacts/motion-reveal-midway.png' })
  await page.locator('.interpret-pill.show').waitFor()
  await page.waitForTimeout(550)
  await page.screenshot({ path: 'artifacts/motion-reveal-complete.png' })
  const revealFrames = await page.evaluate(() => window.revealFrames)
  const revealDuration = revealFrames.at(-1).t - revealFrames[0].t
  assert.ok(revealDuration >= 1900 && revealDuration < 2500, 'Reveal keeps a relaxed two-second pace')
  assert.ok(revealFrames.some((f) => f.scale > 0.6 && f.scale < 0.999 && f.turn < 0.99), 'Flip overlaps enlargement')
  assert.ok(revealFrames.some((f) => f.scale > 0.5 && f.opacity > 0 && f.opacity < 1), 'Enlargement overlaps table fade')
  assert.ok(revealFrames.slice(0, -2).every((f) => f.tableHeight > 0), 'Table layout remains until reveal completes')
  assert.equal(await page.locator('.online-drawn .slot-face .flip.flipped').count(), count)
  if (await page.locator('.sig-face').count()) assert.equal(await page.locator('.sig-face .flip.flipped').count(), 1)
  assert.equal(await page.locator('.online-drawn .front .fallback').count(), 0, 'Faces are loaded')
  assert.equal(await page.evaluate(() => window.scrollY), 0, 'Long spreads return smoothly before the table is removed')
  assert.deepEqual(errors, [])
  writeFileSync('artifacts/motion-frames.json', JSON.stringify({ deckFrames, revealFrames }, null, 2))
  console.log(`Motion passed: ${count} cards, longest cut hold ${Math.round(longestHold)}ms, reveal ${Math.round(revealFrames.at(-1).t - revealFrames[0].t)}ms`)
} finally {
  await page.unrouteAll({ behavior: 'wait' })
  await browser.close()
}
