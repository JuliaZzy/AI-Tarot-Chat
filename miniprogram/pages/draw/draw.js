const navigation = require("../../utils/navigation")
const api = require("../../utils/api")
const cache = require("../../utils/cache")
const dialog = require("../../utils/dialog")
const deck = require("../../utils/deck")
const { localize } = require("../../utils/images")

const GROUPS = [
  { id: "major", name: "大阿卡纳" },
  { id: "wands", name: "权杖" },
  { id: "cups", name: "圣杯" },
  { id: "swords", name: "宝剑" },
  { id: "pentacles", name: "星币" },
]

function sideText(orientation) {
  return orientation === "reversed" ? "逆位" : "正位"
}

function readingCards(slots, significator) {
  const cards = slots.map((slot) => ({
    index: slot.index,
    position: slot.name,
    name: slot.card.name,
    orientation: slot.card.orientation,
    side: sideText(slot.card.orientation),
    image: slot.card.image,
    hint: slot.hint,
  }))
  if (!significator) return cards
  return [
    {
      index: "01",
      position: "指示牌",
      name: significator.name,
      orientation: significator.orientation,
      side: sideText(significator.orientation),
      image: significator.image,
      hint: "切牌后取出的第 1 张，作为这次的主题",
    },
    ...cards.map((card, index) => ({ ...card, index: String(index + 2).padStart(2, "0") })),
  ]
}

const TABLE_COLS = 13
const TABLE_ROWS = 6
const TABLE_GAP = 3
const DEAL_HOLD = 680
const DEAL_STEP = 9
const DEAL_TRAVEL = 620

function gridOffset(cells, layerOffset) {
  // Translate by whole card sizes plus the fixed gaps between grid cells.
  return `calc(${cells * 100 + layerOffset}% + ${cells * TABLE_GAP}px)`
}

function tableGrid(taken) {
  const cards = []
  const order = []
  for (let i = 0; i < TABLE_COLS * TABLE_ROWS; i++) {
    const card = { n: i + 1, taken: taken.has(i + 1), lift: false }
    cards.push(card)
    if (card.taken) continue
    const dx = (TABLE_COLS - 1) / 2 - i % TABLE_COLS
    const dy = (TABLE_ROWS - 1) / 2 - Math.floor(i / TABLE_COLS)
    order.push({ card, dx, dy, distance: Math.hypot(dx, dy) })
  }
  // Change only the deal order. CSS Grid keeps every numbered slot in place.
  order.sort((a, b) => b.distance - a.distance)
  order.forEach(({ card, dx, dy }, index) => {
    const layer = Math.floor(index / TABLE_COLS) - (TABLE_ROWS - 1) / 2
    const x = gridOffset(dx, layer * 4)
    const y = gridOffset(dy, layer * 6)
    const delay = DEAL_HOLD + index * DEAL_STEP
    card.z = order.length - index
    card.dealStyle = `transform:translate3d(${x},${y},0) scale(1.8);animation-delay:${delay}ms;animation-duration:${DEAL_TRAVEL}ms;`
  })
  return cards
}

Page({
  data: {
    ready: false,
    loadError: "",
    question: "",
    intent: null,
    recommendations: [],
    spreads: [],
    spread: null,
    spreadId: "",
    reason: "",
    tag: "",
    mode: "online",
    slots: [],
    filledCount: 0,
    complete: false,
    hasCard: false,
    progress: "",
    nextIndex: "01",
    shuffled: false,
    cut: false,
    significator: null,
    shuffling: false,
    motion: "",
    panelFade: false,
    deckPose: "",
    sheetClosing: false,
    drawId: "",
    drawToken: "",
    sessionId: "",
    number: "",
    numberOpen: false,
    numberClosing: false,
    numberSlot: { index: "", name: "" },
    confirmedNumbers: [],
    sealed: false,
    sigFlipped: false,
    sigTurning: false,
    sigNamed: false,
    status: "",
    busy: false,
    searching: false,
    sheet: false,
    sheetIndex: -1,
    sheetSlot: null,
    catalog: [],
    groups: GROUPS,
    query: "",
    group: "major",
    orientation: "upright",
    selectedId: "",
    matches: [],
    grid: [],
    dropdown: false,
    confirmText: "请选择一张牌",
    tableStyle: `grid-template-columns:repeat(${TABLE_COLS},minmax(0,1fr));gap:${TABLE_GAP}px;`,
    tableCards: [],
    dealing: false,
    flyers: [],
    revealing: false,
    gather: false,
    gatherMove: false,
    gatherStyle: "",
    pillStyle: "",
    pillOn: false,
    scrollPad: 0,
  },
  onLoad() {
    this.resetPicks()
    this.bootstrap()
  },
  onUnload() {
    this._left = true
    clearTimeout(this._dealTimer)
    if (this._searchTimer) clearTimeout(this._searchTimer)
    if (this._fanTimer) clearTimeout(this._fanTimer)
    if (this._sheetTimer) clearTimeout(this._sheetTimer)
    if (this._numberTimer) clearTimeout(this._numberTimer)
    ;(this._flipTimers || []).forEach((timer) => clearTimeout(timer))
    this._flyerDone = new Map()
    this._modeToken = -1
  },
  noop() {},
  async bootstrap() {
    const ritual = getApp().globalData.ritual
    if (!ritual || !ritual.question || !ritual.spreadId) {
      wx.reLaunch({ url: "/pages/home/home" })
      return
    }
    const offline = ritual.mode === "offline"
    this.setData({
      question: ritual.question,
      intent: ritual.intent || null,
      recommendations: ritual.recommendations || [],
      spreadId: ritual.spreadId,
      mode: offline ? "offline" : "online",
      drawId: offline ? "" : ritual.drawId || "",
      drawToken: offline ? "" : ritual.drawToken || "",
      sessionId: (!offline && ritual.drawId && ritual.drawSessionId) || ritual.sessionId || "",
      significator: offline ? null : ritual.significator || null,
      shuffled: !offline && !!ritual.drawId,
      cut: !offline && !!ritual.cut,
      sealed: false,
      sigFlipped: false,
      sigTurning: false,
      sigNamed: false,
      loadError: "",
    })
    this._drawToken = offline ? "" : ritual.drawToken || ""
    if (!offline && ritual.significator && ritual.significator.image) {
      this.warmFace(ritual.significator.image)
    }
    const cached = cache.peek("spreads")
    let shown = !!(cached && this.applySpread(cached, ritual))
    if (!shown) this.setData({ ready: false })
    try {
      const result = await cache.revalidate("spreads", {
        stamp: "/spreads/revision",
        load: async () => {
          const data = await api.get("/spreads")
          return data.spreads || []
        },
      })
      if (!shown || result.fresh) {
        if (!this.applySpread(result.body, ritual)) throw new Error("牌阵不存在")
        shown = true
      }
    } catch (error) {
      if (!shown) {
        this.setData({ loadError: error.message || "牌阵加载失败", ready: false })
        return
      }
    }
    if (!offline && !ritual.drawId) {
      try {
        await this.createDraw()
      } catch (error) {
        this.showTable("offline", ritual, { status: error.message })
      }
    }
  },
  applySpread(spreads, ritual) {
    const spread = (spreads || []).find((item) => item.id === ritual.spreadId)
    if (!spread) return false
    const meta = this.spreadMeta(spread, ritual.recommendations || [])
    if (this._left || this.data.hasCard || (this._slotMap && this._slotMap.size)) return true
    const patch = { spreads, ready: true, motion: "page-enter", loadError: "", ...meta }
    // A background refresh of cached spread metadata must not replay the deal.
    if (this.data.ready) this.setData(patch)
    else this.showTable(this.data.mode, ritual, patch)
    this.commitSlots(this.makeSlots(spread))
    return true
  },
  spreadMeta(spread, recommendations) {
    const list = recommendations || this.data.recommendations
    const found = list.find((item) => item.spread_id === spread.id)
    return {
      spread,
      spreadId: spread.id,
      reason: (found && found.reason) || spread.description || "",
      tag: (spread.tags && spread.tags[0]) || "",
    }
  },
  showTable(mode, ritual, patch) {
    clearTimeout(this._dealTimer)
    const taken = new Set(ritual.significator ? [1] : [])
    const tableCards = mode === "online" ? tableGrid(taken) : []
    const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches
    const dealing = mode === "online" && !reduced
    const last = tableCards.find((card) => card.z === 1)
    this._lastDealNumber = last && last.n
    this.setData({ ...patch, mode, tableCards, dealing }, () => {
      if (this._left || !dealing || !this.data.dealing) return
      // Some mini program runtimes omit animationend.
      const lastDelay = DEAL_HOLD + (tableCards.length - taken.size - 1) * DEAL_STEP
      this._dealTimer = setTimeout(() => this.finishDeal(), lastDelay + DEAL_TRAVEL + 200)
      this.showDealInViewport()
    })
  },
  showDealInViewport() {
    // Tall spreads can place the whole stack below the fold.
    const query = wx.createSelectorQuery().in(this)
    query.select(".scatter").boundingClientRect()
    query.selectViewport().scrollOffset()
    query.exec(([table, viewport]) => {
      if (this._left || !this.data.dealing || !table || !viewport) return
      const overflow = table.bottom - this.windowSize().height
      if (overflow > 0) wx.pageScrollTo({ scrollTop: viewport.scrollTop + overflow + 36, duration: 220 })
    })
  },
  onDealEnd(e) {
    if (Number(e.target.dataset.n) === this._lastDealNumber) this.finishDeal()
  },
  finishDeal() {
    if (this._left || !this.data.dealing) return
    clearTimeout(this._dealTimer)
    this.setData({ dealing: false })
  },
  makeSlots(spread) {
    return (spread.positions || []).map((position, index) => ({
      positionId: position.id,
      name: position.name_zh,
      hint: position.hint,
      index: String(index + 1).padStart(2, "0"),
      card: null,
    }))
  },
  commitSlots(slots, extra = {}) {
    const filledCount = slots.filter((slot) => slot.card).length
    const next = slots.findIndex((slot) => !slot.card)
    const view = slots.map((slot, index) => ({
      ...slot,
      state: slot.card ? "done" : index === next ? "next" : "wait",
      flipped: !!slot.card && slot.flipped !== false,
      turning: !!slot.turning,
      named: !!slot.card && !!slot.named,
      landing: !!slot.landing,
    }))
    const current = next >= 0 ? view[next] : view[view.length - 1]
    const rest = { ...extra }
    delete rest.holdComplete
    this.setData({
      slots: view,
      filledCount,
      complete: extra.holdComplete ? false : view.length > 0 && filledCount === view.length,
      hasCard: filledCount > 0,
      progress: `${Math.max(filledCount, this._slotMap ? this._slotMap.size : 0)} / ${view.length}`,
      nextIndex: current ? current.index : "01",
      ...rest,
    })
  },
  async createDraw() {
    const payload = {
      question: this.data.question,
      spread_id: this.data.spreadId,
    }
    if (this.data.intent) payload.intent = this.data.intent
    if (this.data.sessionId) payload.session_id = this.data.sessionId
    const data = await api.post("/draws", payload)
    const ritual = getApp().globalData.ritual || {}
    ritual.drawId = data.draw_id
    ritual.drawToken = data.token || ""
    ritual.drawSessionId = data.session_id
    getApp().globalData.ritual = ritual
    this.setData({
      drawId: data.draw_id,
      drawToken: data.token || "",
      sessionId: data.session_id,
      shuffled: false,
      cut: false,
      significator: null,
      confirmedNumbers: [],
    })
  },
  onDeckStart(e) {
    const touch = e.touches && e.touches[0]
    this._deckX = touch ? touch.clientX : 0
  },
  onDeckEnd(e) {
    if (this.data.sealed || this.data.complete || this.data.busy || this._deckX == null) return
    const touch = e.changedTouches && e.changedTouches[0]
    if (!touch) return
    const delta = touch.clientX - this._deckX
    this._deckX = null
    if (Math.abs(delta) < 48) return
    const mode = delta < 0 ? "offline" : "online"
    if (mode === this.data.mode) return
    this.onMode({ currentTarget: { dataset: { mode } } })
  },
  onMode(e) {
    const mode = e.currentTarget.dataset.mode
    if (!mode || mode === this.data.mode || this.data.busy || this.data.sealed || this.data.complete) return
    const run = () => this.applyMode(mode)
    if (this.data.hasCard) {
      dialog.present({
        title: "换成另一种抽法",
        content: "换成之后，已经放下的牌会清空。",
        showCancel: true,
        success: (res) => {
          if (res.confirm) run()
        },
      })
      return
    }
    run()
  },
  async applyMode(mode) {
    if (this.data.sealed || this.data.complete) return
    const ritual = getApp().globalData.ritual || {}
    if (mode === "online" && (!ritual.drawId || !ritual.cut || ritual.drawSpent)) {
      getApp().globalData.ritual = {
        ...ritual,
        mode: "online",
        drawId: "",
        drawToken: "",
        cut: false,
        significator: null,
        drawSpent: false,
      }
      wx.redirectTo({ url: "/pages/shuffle/shuffle" })
      return
    }
    this.showTable(mode, ritual, {
      shuffled: mode === "online",
      cut: mode === "online" && !!ritual.cut,
      significator: mode === "online" ? ritual.significator || null : null,
      number: "",
      numberOpen: false,
      confirmedNumbers: [],
      status: "",
      sealed: false,
      sigFlipped: false,
      sigTurning: false,
      sigNamed: false,
      drawId: mode === "online" ? ritual.drawId || "" : "",
      drawToken: mode === "online" ? ritual.drawToken || "" : "",
      sessionId: (mode === "online" && ritual.drawSessionId) || ritual.sessionId || "",
      flyers: [],
    })
    this.resetPicks()
    this.commitSlots(this.makeSlots(this.data.spread))
    if (mode === "offline") {
      getApp().globalData.ritual = { ...ritual, mode: "offline" }
    }
  },
  resetPicks() {
    this._pickChain = Promise.resolve()
    this._slotMap = new Map()
    this._pickState = new Map()
    this._landedWait = new Map()
    this._landed = 0
    this._revealCards = null
    this._flyers = []
    this._flyerDone = new Map()
    this._tableCards = null
    this._drawToken = this.data.drawToken || ""
  },
  onTableCard(e) {
    const number = Number(e.currentTarget.dataset.n)
    if (!number) return
    this.pickCard(number)
  },
  async pickCard(number) {
    if (this.data.mode !== "online" || this.data.dealing || this.data.complete || this.data.sealed) return
    if (!this.data.shuffled) return api.fail("请先完成洗牌和切牌")
    if (!this._slotMap) this.resetPicks()
    if (this._slotMap.has(number)) return
    const card = (this.data.tableCards || []).find((item) => item.n === number)
    if (!card || card.taken) return
    const used = new Set(this._slotMap.values())
    let slotIndex = -1
    for (let i = 0; i < (this.data.slots || []).length; i += 1) {
      if (!used.has(i) && !(this.data.slots[i] && this.data.slots[i].card)) {
        slotIndex = i
        break
      }
    }
    if (slotIndex < 0) return
    this._slotMap.set(number, slotIndex)
    const base = this._tableCards || this.data.tableCards
    this._tableCards = base.map((item) => (item.n === number ? { ...item, taken: true, lift: true } : item))
    this.setData({
      tableCards: this._tableCards,
      progress: `${this._slotMap.size} / ${this.data.slots.length}`,
    })
    this.launchFlyer(number, slotIndex, () => this.onFlyerLanded(number, slotIndex))
    this._pickChain = (this._pickChain || Promise.resolve()).then(() => this.sendPick(number, slotIndex))
  },
  async sendPick(number, slotIndex) {
    try {
      const data = await api.post(`/draws/${this.data.drawId}/pick`, {
        numbers: [number],
        token: this._drawToken || this.data.drawToken,
      })
      const ritual = getApp().globalData.ritual || {}
      ritual.drawSpent = true
      if (data.token) this._drawToken = data.token
      ritual.drawToken = this._drawToken || ""
      getApp().globalData.ritual = ritual
      this.setData({ drawToken: this._drawToken || "" })
      if (data.state === "picked") {
        this._revealCards = data.cards || []
        // Start decoding while the last selected card is still travelling.
        this._revealCards.forEach((card) => this.warmFace(deck.face(card.card_id)))
      }
      this._pickState = this._pickState || new Map()
      this._pickState.set(number, "ok")
      if (this._landedWait && this._landedWait.has(number)) this.fillSlot(slotIndex)
    } catch (error) {
      api.fail(error.message)
      this._slotMap.delete(number)
      this._pickState = this._pickState || new Map()
      this._pickState.set(number, "fail")
      const id = `${number}-${slotIndex}`
      this._flyerDone.delete(id)
      this._flyers = (this._flyers || []).filter((item) => item.id !== id)
      const base = this._tableCards || this.data.tableCards
      this._tableCards = base.map((item) => (item.n === number ? { ...item, taken: false, lift: false } : item))
      this.setData({
        flyers: this._flyers,
        tableCards: this._tableCards,
        progress: `${this._slotMap.size} / ${this.data.slots.length}`,
      })
    }
  },
  onFlyerLanded(number, slotIndex) {
    if (this._pickState && this._pickState.get(number) === "fail") return
    if (!this._pickState || this._pickState.get(number) !== "ok") {
      this._landedWait = this._landedWait || new Map()
      this._landedWait.set(number, slotIndex)
      return
    }
    this.fillSlot(slotIndex)
  },
  fillSlot(slotIndex) {
    if (this.data.revealing || this.data.slots[slotIndex].card) return
    this._flyers = (this._flyers || []).filter((item) => item.slotIndex !== slotIndex)
    const slots = this.data.slots.map((slot, index) => {
      if (index !== slotIndex || slot.card) return slot
      return {
        ...slot,
        card: { card_id: "", name: "", orientation: "upright", image: "", label: "" },
        flipped: false,
        turning: false,
        named: false,
        landing: false,
      }
    })
    this._landed = (this._landed || 0) + 1
    // Swap the landed flyer and the slot back in the same render.
    this.commitSlots(slots, { holdComplete: true, flyers: this._flyers })
    if (this._revealCards && this._landed >= this._slotMap.size) {
      const cards = this._revealCards
      this._revealCards = null
      this.revealAll(cards)
    }
  },
  launchFlyer(number, slotIndex, done) {
    const id = `${number}-${slotIndex}`
    let finished = false
    const finish = () => {
      if (finished || this._left || this._flyerDone.get(id) !== finish) return
      finished = true
      this._flyerDone.delete(id)
      // Keep the back visible until the pick response can fill its slot.
      done()
    }
    this._flyerDone.set(id, finish)
    const query = wx.createSelectorQuery().in(this)
    query.select(`#table-card-${number}`).boundingClientRect()
    query.select(`#online-slot-${slotIndex}`).boundingClientRect()
    query.exec((rects) => {
      if (this._left || this._flyerDone.get(id) !== finish) return
      const src = rects && rects[0]
      const dst = rects && rects[1]
      if (!src || !dst || !src.width || !dst.width) {
        finish()
        return
      }
      const flyer = {
        id,
        slotIndex,
        move: false,
        left: src.left,
        top: src.top,
        width: src.width,
        height: src.height,
        dx: 0,
        dy: 0,
        scaleX: 1,
        scaleY: 1,
      }
      this._flyers = (this._flyers || []).concat(flyer)
      this.setData({ flyers: this._flyers }, () => {
        this.later(32, () => {
          if (this._left || this._flyerDone.get(id) !== finish) return
          this._flyers = (this._flyers || []).map((item) =>
            item.id === id
              ? {
                  ...item,
                  move: true,
                  dx: dst.left + dst.width / 2 - src.left - src.width / 2,
                  dy: dst.top + dst.height / 2 - src.top - src.height / 2,
                  scaleX: dst.width / src.width,
                  scaleY: dst.height / src.height,
                }
              : item
          )
          this.setData({ flyers: this._flyers }, () => {
            // Fallback for runtimes that omit transitionend, measured from movement.
            this.later(900, finish)
          })
        })
      })
    })
  },
  onFlyerEnd(e) {
    const done = this._flyerDone.get(e.currentTarget.dataset.id)
    if (done) done()
  },
  warmFace(src) {
    localize(src).then((path) => {
      if (this._left || !wx.getImageInfo) return
      wx.getImageInfo({ src: path, success() {}, fail() {} })
    }).catch(() => {})
  },
  revealAll(cards) {
    const slots = this.data.slots.map((slot, index) => {
      const card = cards[index]
      if (!card) return { ...slot, card: null, flipped: false, turning: false, named: false, landing: false }
      localize(deck.face(card.card_id)).catch(() => {})
      return {
        ...slot,
        card: {
          card_id: card.card_id,
          name: card.name,
          orientation: card.orientation,
          image: deck.face(card.card_id),
          label: "",
        },
        flipped: false,
        turning: false,
        named: false,
        landing: false,
      }
    })
    this.commitSlots(slots, { number: "", numberOpen: false, holdComplete: true })
    this.gatherThenFlip()
  },
  gatherThenFlip() {
    this.pinDrawn()
  },
  windowSize() {
    const info = wx.getSystemInfoSync()
    return { width: info.windowWidth, height: info.windowHeight }
  },
  pinDrawn() {
    this.setData({
      revealing: true,
      sealed: true,
      gather: true,
      gatherMove: true,
      pillOn: false,
      scrollPad: 0,
      pillStyle: "",
      gatherStyle: "transform:none;",
    }, () => {
      // Long spreads can scroll while picking. Return before removing the table,
      // so the browser never has to clamp a now-out-of-range scroll position.
      wx.pageScrollTo({ scrollTop: 0, duration: 1200 })
      // Turn while the cards are still enlarging and the table is fading.
      this.later(650, () => this.playFlipAll())
    })
  },
  playFlipAll() {
    const token = (this._flipAllToken || 0) + 1
    this._flipAllToken = token
    const alive = () => this._flipAllToken === token
    const slots = this.data.slots.map((slot) => (slot.card ? { ...slot, flipped: true, turning: true } : slot))
    const extra = { slots }
    if (this.data.significator) {
      extra.sigFlipped = true
      extra.sigTurning = true
    }
    this.setData(extra)
    this.later(1350, () => {
      if (!alive()) return
      const named = this.data.slots.map((slot) =>
        slot.card ? { ...slot, flipped: true, named: true, turning: false } : slot
      )
      this.setData({
        slots: named,
        complete: true,
        sigTurning: false,
        sigNamed: !!this.data.significator,
        pillOn: true,
      })
    })
  },
  setSlotFlags(index, flags) {
    const current = this.data.slots[index]
    if (!current) return
    const slots = this.data.slots.map((slot, i) => (i === index ? { ...slot, ...flags } : slot))
    this.setData({ slots })
  },
  later(ms, fn) {
    const timer = setTimeout(fn, ms)
    this._flipTimers = this._flipTimers || []
    this._flipTimers.push(timer)
    return timer
  },
  onSlot(e) {
    if (this.data.dealing || this.data.sealed || this.data.busy) return
    const index = Number(e.currentTarget.dataset.index)
    const slot = this.data.slots[index]
    if (!slot) return
    if (this.data.mode === "offline") {
      this.openSheet(index)
      return
    }
    if (slot.card) return
    api.fail("请在桌面上抽牌")
  },
  closeNumber() {
    if (this.data.busy || this.data.numberClosing) return
    this.dismissNumber()
  },
  dismissNumber(after) {
    if (this.data.numberClosing) return
    if (!this.data.numberOpen) {
      if (after) after()
      return
    }
    this.setData({ numberClosing: true })
    this._numberTimer = setTimeout(() => {
      this._numberTimer = null
      this.setData({ numberOpen: false, numberClosing: false, number: "" })
      if (after) after()
    }, 680)
  },
  ensureCatalog() {
    if (this._cardsTask) return this._cardsTask
    this._cardsTask = this.loadCards().catch((error) => {
      this._cardsTask = null
      throw error
    })
    return this._cardsTask
  },
  async loadCards() {
    const cached = cache.peek("cards")
    if (cached && cached.length && !this.data.catalog.length) this.setData({ catalog: cached })
    const result = await cache.revalidate("cards", {
      stamp: "/cards/revision",
      load: async () => {
        const data = await api.get("/cards")
        return data.cards || []
      },
    })
    if (!cached || result.fresh || !this.data.catalog.length) this.setData({ catalog: result.body || [] })
  },
  async openSheet(index) {
    const slot = this.data.slots[index]
    try {
      await this.ensureCatalog()
    } catch (error) {
      api.fail(error.message)
      return
    }
    const selectedId = slot.card ? slot.card.card_id : ""
    const orientation = slot.card ? slot.card.orientation : "upright"
    const picked = this.data.catalog.find((card) => card.id === selectedId)
    const group = picked ? (picked.arcana === "major" ? "major" : picked.suit) : "major"
    const query = slot.card ? slot.card.name : ""
    this.setData({
      sheet: true,
      sheetIndex: index,
      sheetSlot: slot,
      selectedId,
      orientation,
      group,
      query,
      dropdown: false,
      matches: [],
      sheetClosing: false,
      confirmText: this.confirmLabel(selectedId, orientation, slot),
    })
    this.refreshGrid(query, group)
  },
  closeSheet() {
    this.finishSheet()
  },
  finishSheet(done) {
    if (!this.data.sheet || this.data.sheetClosing) return
    this.setData({ sheetClosing: true, dropdown: false })
    this._sheetTimer = setTimeout(() => {
      this._sheetTimer = null
      this.setData({ sheet: false, sheetClosing: false })
      if (done) done()
    }, 560)
  },
  confirmLabel(selectedId, orientation, slot) {
    const card = this.data.catalog.find((item) => item.id === selectedId)
    const current = slot || this.data.slots[this.data.sheetIndex]
    if (!card || !current) return "请选择一张牌"
    return `确认放入牌位 ${current.index}（${card.name_zh} · ${sideText(orientation)}）`
  },
  isUsed(id) {
    return this.data.slots.some((slot, index) => index !== this.data.sheetIndex && slot.card && slot.card.card_id === id)
  },
  refreshGrid(query, group) {
    const needle = (query || "").trim().toLowerCase()
    const used = {}
    this.data.slots.forEach((slot, index) => {
      if (index !== this.data.sheetIndex && slot.card) used[slot.card.card_id] = true
    })
    const grid = this.data.catalog
      .filter((card) => {
        const inGroup = group === "major" ? card.arcana === "major" : card.suit === group
        if (!inGroup) return false
        if (!needle) return true
        const hay = [card.name_zh, card.name_en, card.label, String(card.number), card.id]
          .concat(card.aliases || [])
          .join("\n")
          .toLowerCase()
        return hay.includes(needle)
      })
      .map((card) => ({
        ...card,
        used: !!used[card.id],
        imageUrl: deck.face(card.id),
      }))
    this.setData({ grid })
  },
  onQuery(e) {
    const query = e.detail.value
    const current = query.trim()
    this.setData({ query, dropdown: !!current, searching: !!current })
    this.refreshGrid(query, this.data.group)
    if (this._searchTimer) clearTimeout(this._searchTimer)
    if (!current) {
      this.setData({ matches: [], searching: false })
      return
    }
    this._searchTimer = setTimeout(() => this.searchServer(current), 200)
  },
  async searchServer(query) {
    try {
      await this.ensureCatalog()
      if (query !== this.data.query.trim()) return
      const needle = query.trim().toLowerCase()
      const matches = (this.data.catalog || [])
        .filter((card) => {
          const hay = [card.name_zh, card.name_en, card.label, String(card.number), card.id]
            .concat(card.aliases || [])
            .join("\n")
            .toLowerCase()
          return hay.includes(needle)
        })
        .slice(0, 8)
        .map((card) => ({ ...card, used: this.isUsed(card.id) }))
      this.setData({ matches, searching: false })
    } catch (error) {
      this.setData({ matches: [], searching: false })
    }
  },
  onFocus() {
    if (this.data.query.trim()) this.setData({ dropdown: true })
  },
  onGroup(e) {
    const group = e.currentTarget.dataset.id
    this.setData({ group })
    this.refreshGrid(this.data.query, group)
  },
  onOrientation(e) {
    const orientation = e.currentTarget.dataset.id
    this.setData({
      orientation,
      confirmText: this.confirmLabel(this.data.selectedId, orientation),
    })
  },
  chooseMatch(e) {
    const id = e.currentTarget.dataset.id
    if (!id) return
    if (this.isUsed(id)) return api.fail("这张牌已经放入其他牌位")
    const card = this.data.matches.find((item) => item.id === id) || this.data.catalog.find((item) => item.id === id)
    if (!card) return
    const group = card.arcana === "major" ? "major" : card.suit
    this.setData({
      selectedId: id,
      query: card.name_zh,
      dropdown: false,
      group,
      confirmText: this.confirmLabel(id, this.data.orientation),
    })
    this.refreshGrid(card.name_zh, group)
  },
  chooseGrid(e) {
    const id = e.currentTarget.dataset.id
    if (!id) return
    if (this.isUsed(id)) return api.fail("这张牌已经放入其他牌位")
    this.setData({
      selectedId: id,
      confirmText: this.confirmLabel(id, this.data.orientation),
    })
  },
  confirmCard() {
    const card = this.data.catalog.find((item) => item.id === this.data.selectedId)
    if (!card) return api.fail("请先选择一张牌")
    if (this.isUsed(card.id)) return api.fail("这张牌已经放入其他牌位")
    const index = this.data.sheetIndex
    const slots = this.data.slots.map((slot, slotIndex) => {
      if (slotIndex !== index) return slot
      return {
        ...slot,
        card: {
          card_id: card.id,
          name: card.name_zh,
          orientation: this.data.orientation,
          image: deck.face(card.id),
          label: card.label,
        },
        flipped: true,
        named: true,
        landing: true,
      }
    })
    this.finishSheet(() => {
      this.commitSlots(slots, { status: "" })
      this.later(600, () => this.setSlotFlags(index, { landing: false }))
    })
  },
  interpret() {
    if (this.data.busy || !this.data.complete) return
    const { mode, question, spread, spreadId, sessionId, drawId, slots, significator, intent } = this.data
    const view = {
      question, spreadName: spread.name_zh, sessionId, drawId,
      cards: readingCards(slots, significator),
      beginReading: true,
    }
    if (mode === "offline") {
      view.manual = {
        question,
        spread_id: spreadId,
        cards: slots.map((slot) => ({
          position: slot.positionId,
          card_id: slot.card.card_id,
          orientation: slot.card.orientation,
        })),
      }
      if (intent) view.manual.intent = intent
      if (sessionId) view.manual.session_id = sessionId
    }
    this.setData({ busy: true })
    getApp().globalData.readingView = view
    navigation.open({
      url: "/pages/reading/reading",
      success: () => { if (!this._left) this.setData({ busy: false }) },
      fail: () => {
        this.setData({ busy: false })
        api.fail("打开解析页失败")
      },
    })
  },
})
