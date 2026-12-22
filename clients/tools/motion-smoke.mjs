import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--no-proxy-server', '--autoplay-policy=no-user-gesture-required'] })
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
await page.route((url) => /^\/(?:api\/)?(?:auth|spreads|draws|readings|client-jobs|sessions|decks|music)(?:\/|$)/.test(url.pathname), async (route) => {
  const url = new URL(route.request().url())
  const response = await route.fetch({ url: (process.env.UI_TEST_API || 'http://127.0.0.1:18003') + url.pathname.replace(/^\/api/, '') + url.search })
  if (process.env.MOTION_SPREAD && url.pathname.endsWith('/events')) {
    const body = (await response.text()).replace(/^data: (.+)$/gm, (line, json) => {
      const state = JSON.parse(json)
      if (!state.result?.recommendations?.length) return line
      state.result.recommendations = [{ spread_id: process.env.MOTION_SPREAD, reason: '动画回归测试' }]
      return 'data: ' + JSON.stringify(state)
    })
    await route.fulfill({ response, body })
    return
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
  await page.locator('.scatter.dealing').waitFor()
  const backs = page.locator('.table-card:not(.taken)')
  const stack = await backs.evaluateAll((cards) => cards.map((card) => {
    const { x, y, width } = card.getBoundingClientRect()
    return { x, y, width, pointer: getComputedStyle(card).pointerEvents }
  }))
  assert.equal(stack.length, (await page.locator('.sig-face').count()) ? 77 : 78)
  assert.ok(stack.every((c) => c.pointer === 'none' && Math.hypot(c.x - stack[0].x, c.y - stack[0].y) < c.width / 2), 'Cards start stacked and cannot be picked')
  await page.waitForTimeout(540)
  await page.screenshot({ path: 'artifacts/motion-deal-stack.png' })
  const felt = await page.locator('.scatter').boundingBox()
  assert.ok(felt.y + felt.height <= page.viewportSize().height, `The entire deal should be visible. Table bottom is ${felt.y + felt.height}px`)
  await page.waitForTimeout(400)
  await page.screenshot({ path: 'artifacts/motion-deal-midway.png' })
  const moving = await backs.evaluateAll((cards) => cards.filter((card) => card.getAnimations().some((a) => a.effect.getComputedTiming().progress > 0)).length)
  assert.ok(moving > 0 && moving < stack.length, 'Cards leave the stack in sequence')
  await page.locator('.scatter:not(.dealing)').waitFor()
  await page.screenshot({ path: 'artifacts/motion-deal-complete.png' })
  const grid = await page.locator('.table-card-back').evaluateAll((backs) => backs.map((back) => back.getBoundingClientRect().toJSON()))
  assert.equal(grid.length, 78)
  const gaps = []
  for (const [i, box] of grid.entries()) {
    if (i % 13) {
      assert.equal(box.top, grid[i - 1].top)
      gaps.push(box.left - grid[i - 1].right)
    }
    if (i >= 13) {
      assert.equal(box.left, grid[i - 13].left)
      gaps.push(box.top - grid[i - 13].bottom)
    }
  }
  assert.ok(gaps.every((gap) => Math.abs(gap - 3) < 0.05), 'Rows and columns have the same 3px gap')
  assert.ok(await backs.evaluateAll((cards) => cards.every((card) => {
    const box = card.getBoundingClientRect()
    const back = card.querySelector('.table-card-back')
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
    return card.contains(hit) && getComputedStyle(back).transform === 'none' &&
      getComputedStyle(card).transform === 'none' && box.height > box.width
  })), 'Every upright back matches its own tap target')
  await page.evaluate(() => {
    window.revealFrames = []
    const sample = () => {
      const flow = document.querySelector('.flow')
      if (!flow) return
      if (flow.classList.contains('revealing')) {
        const face = document.querySelector('.online-drawn .slot-face'), flip = face.querySelector('.flip'), table = document.querySelector('.table-bed')
        const deck = flow.querySelector('.deck-window'), body = flow.closest('uni-page-body')
        const overflowX = Math.max(deck.scrollWidth - deck.clientWidth, body.scrollWidth - body.clientWidth)
        const rect = face.getBoundingClientRect()
        window.revealFrames.push({ t: performance.now(), overflowX, scale: new DOMMatrixReadOnly(getComputedStyle(face).transform).m11, turn: new DOMMatrixReadOnly(getComputedStyle(flip).transform).m11, x: rect.x, y: rect.y, opacity: Number(getComputedStyle(table).opacity), tableHeight: table.getBoundingClientRect().height })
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
  assert.ok(revealFrames.every((frame) => frame.overflowX <= 1), 'No horizontal overflow during or after reveal')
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
