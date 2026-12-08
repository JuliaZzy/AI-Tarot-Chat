const api = require("../../utils/api")
const dialog = require("../../utils/dialog")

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

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function parseNumbers(raw) {
  const parts = String(raw || "")
    .trim()
    .split(/[\s,，、]+/)
    .filter(Boolean)
  if (!parts.length) return { error: "请输入 1 到 78 的数字" }
  const numbers = []
  for (const part of parts) {
    if (!/^\d+$/.test(part)) return { error: "请输入 1 到 78 的数字，多个用空格或逗号分开" }
    const number = Number(part)
    if (number < 1 || number > 78) return { error: "请输入 1 到 78 的数字" }
    numbers.push(number)
  }
  if (new Set(numbers).size !== numbers.length) return { error: "数字不能重复" }
  return { numbers }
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
    shuffling: false,
    motion: "",
    panelFade: false,
    deckPose: "",
    sheetClosing: false,
    waitLabel: "",
    drawId: "",
    sessionId: "",
    number: "",
    confirmedNumbers: [],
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
  },
  onLoad() {
    this.bootstrap()
  },
  onUnload() {
    if (this._searchTimer) clearTimeout(this._searchTimer)
    if (this._fanTimer) clearTimeout(this._fanTimer)
    if (this._sheetTimer) clearTimeout(this._sheetTimer)
    ;(this._flipTimers || []).forEach((timer) => clearTimeout(timer))
    this._modeToken = -1
  },
  noop() {},
  async bootstrap() {
    const ritual = getApp().globalData.ritual
    if (!ritual || !ritual.question) {
      wx.reLaunch({ url: "/pages/home/home" })
      return
    }
    this.setData({
      question: ritual.question,
      intent: ritual.intent || null,
      recommendations: ritual.recommendations || [],
      spreadId: ritual.spreadId || "",
      loadError: "",
    })
    try {
      const data = await api.get("/spreads")
      const spreads = data.spreads || []
      const spread = spreads.find((item) => item.id === (ritual.spreadId || ""))
      if (!spread) throw new Error("牌阵不存在")
      const meta = this.spreadMeta(spread, ritual.recommendations || [])
      this.setData({ spreads, ready: true, motion: "page-enter", ...meta })
      this.commitSlots(this.makeSlots(spread))
      try {
        await this.createDraw()
      } catch (error) {
        this.setData({ mode: "offline", status: error.message })
      }
    } catch (error) {
      this.setData({ loadError: error.message || "牌阵加载失败", ready: false })
    }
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
      progress: `${filledCount} / ${view.length}`,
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
    this.setData({
      drawId: data.draw_id,
      sessionId: data.session_id,
      shuffled: false,
      cut: false,
      confirmedNumbers: [],
    })
  },
  onSpread(e) {
    const spreadId = e.currentTarget.dataset.id
    if (!spreadId || spreadId === this.data.spreadId) return
    const run = () => this.useSpread(spreadId)
    if (this.data.hasCard) {
      dialog.present({
        title: "更换牌阵",
        content: "更换后会清空已经抽出的牌。",
        showCancel: true,
        success: (res) => {
          if (res.confirm) run()
        },
      })
      return
    }
    run()
  },
  async useSpread(spreadId) {
    const spread = this.data.spreads.find((item) => item.id === spreadId)
    if (!spread) return
    const meta = this.spreadMeta(spread)
    this.setData({ ...meta, shuffled: false, cut: false, number: "", confirmedNumbers: [], status: "" })
    this.commitSlots(this.makeSlots(spread))
    if (this.data.mode === "online") {
      try {
        await this.createDraw()
      } catch (error) {
        api.fail(error.message)
      }
    }
  },
  onMode(e) {
    const mode = e.currentTarget.dataset.mode
    if (!mode || mode === this.data.mode || this.data.busy || this.data.panelFade) return
    const run = () => this.applyMode(mode)
    if (this.data.hasCard) {
      dialog.present({
        title: "切换抽牌方式",
        content: "切换后会清空当前牌位。",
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
    const token = (this._modeToken || 0) + 1
    this._modeToken = token
    this.setData({ panelFade: true })
    await wait(180)
    if (this._modeToken !== token) return
    this.setData({
      mode,
      panelFade: true,
      shuffled: false,
      cut: false,
      number: "",
      confirmedNumbers: [],
      status: "",
      deckPose: "",
    })
    this.commitSlots(this.makeSlots(this.data.spread))
    wx.nextTick(() => this.setData({ panelFade: false }))
    if (mode === "online") {
      try {
        await this.createDraw()
      } catch (error) {
        api.fail(error.message)
        this.setData({ mode: "offline" })
      }
    }
  },
  fanDeck() {
    if (this.data.deckPose === "cutting") return
    if (this._fanTimer) clearTimeout(this._fanTimer)
    const open = () => {
      this.setData({ deckPose: "fanned" })
      this._fanTimer = setTimeout(() => {
        if (this.data.deckPose === "fanned") this.setData({ deckPose: "" })
      }, 180)
    }
    if (this.data.deckPose === "fanned") {
      this.setData({ deckPose: "" })
      this._fanTimer = setTimeout(open, 30)
      return
    }
    open()
  },
  async shuffle() {
    if (this.data.cut || this.data.hasCard) return
    if (!this.data.drawId) return api.fail("抽牌还没准备好")
    this.fanDeck()
    if (this._shuffleLock) {
      this._shuffleAgain = true
      return
    }
    this._shuffleLock = true
    this.setData({ shuffling: true })
    try {
      do {
        this._shuffleAgain = false
        await api.post(`/draws/${this.data.drawId}/shuffle`)
        this.setData({ shuffled: true, status: "洗牌完成，可以切牌，或输入数字抽牌。" })
      } while (this._shuffleAgain && !this.data.cut && !this.data.hasCard)
    } catch (error) {
      api.fail(error.message)
    } finally {
      this._shuffleLock = false
      this.setData({ shuffling: false })
    }
  },
  async cut() {
    if (this.data.busy || this.data.shuffling || !this.data.shuffled || this.data.cut || this.data.hasCard) return
    this.setData({ busy: true })
    try {
      const data = await api.post(`/draws/${this.data.drawId}/cut`, {})
      if (this._fanTimer) clearTimeout(this._fanTimer)
      this.setData({ cut: true, deckPose: "cutting", status: `已在第 ${data.position} 张后切牌。` })
      this._fanTimer = setTimeout(() => {
        if (this.data.deckPose === "cutting") this.setData({ deckPose: "" })
      }, 500)
    } catch (error) {
      api.fail(error.message)
    } finally {
      this.setData({ busy: false })
    }
  },
  onNumber(e) {
    this.setData({ number: e.detail.value })
  },
  async drawNumber() {
    if (this.data.busy || this.data.shuffling || this.data.mode !== "online" || this.data.complete) return
    if (!this.data.shuffled) return api.fail("请先洗牌")
    const parsed = parseNumbers(this.data.number)
    if (parsed.error) return api.fail(parsed.error)
    const remain = this.data.slots.length - this.data.filledCount
    if (parsed.numbers.length > remain) return api.fail("填写的数字超过了剩余牌位")
    const known = new Set(this.data.confirmedNumbers || [])
    if (parsed.numbers.some((number) => known.has(number))) return api.fail("这个数字已经抽过")
    this.setData({ busy: true })
    try {
      const data = await api.post(`/draws/${this.data.drawId}/pick`, { numbers: parsed.numbers })
      if (data.state === "picked") {
        this.revealAll(data.cards || [])
        this.setData({ status: "牌已抽齐，可以查看解析。", number: "", confirmedNumbers: [] })
        return
      }
      const numbers = data.numbers || []
      this.holdBacks(data.picked_count || numbers.length)
      const left = (data.total || this.data.slots.length) - numbers.length
      this.setData({
        number: "",
        confirmedNumbers: numbers,
        status: `已确认 ${numbers.join("、")}，还差 ${left} 张。抽齐后一起翻开。`,
      })
    } catch (error) {
      api.fail(error.message)
    } finally {
      this.setData({ busy: false })
    }
  },
  holdBacks(count) {
    const slots = this.data.slots.map((slot, index) => {
      if (index >= count) return { ...slot, card: null, flipped: false, turning: false, named: false, landing: false }
      return {
        ...slot,
        card: { card_id: "", name: "", orientation: "upright", image: "", label: "" },
        flipped: false,
        turning: false,
        named: false,
        landing: false,
      }
    })
    this.commitSlots(slots, { number: "" })
  },
  revealAll(cards) {
    const slots = this.data.slots.map((slot, index) => {
      const card = cards[index]
      if (!card) return { ...slot, card: null, flipped: false, turning: false, named: false, landing: false }
      return {
        ...slot,
        card: {
          card_id: card.card_id,
          name: card.name,
          orientation: card.orientation,
          image: api.media(card.image),
          label: "",
        },
        flipped: false,
        turning: false,
        named: false,
        landing: false,
      }
    })
    this.commitSlots(slots, { number: "", holdComplete: true })
    this.playFlipAll()
  },
  playFlipAll() {
    const token = (this._flipAllToken || 0) + 1
    this._flipAllToken = token
    const alive = () => this._flipAllToken === token
    this.later(50, () => {
      if (!alive()) return
      const slots = this.data.slots.map((slot) => (slot.card ? { ...slot, flipped: true, turning: true } : slot))
      this.setData({ slots })
    })
    this.later(630, () => {
      if (!alive()) return
      const slots = this.data.slots.map((slot) =>
        slot.card ? { ...slot, flipped: true, named: true, turning: false } : slot
      )
      this.setData({ slots, complete: true })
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
    const index = Number(e.currentTarget.dataset.index)
    const slot = this.data.slots[index]
    if (!slot) return
    if (this.data.mode === "online") {
      if (!slot.card) api.fail("请在下方输入数字抽牌，或切换到线下录入")
      return
    }
    this.openSheet(index)
  },
  async ensureCatalog() {
    if (this.data.catalog.length) return
    const data = await api.get("/cards")
    this.setData({ catalog: data.cards || [] })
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
    }, 180)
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
        imageUrl: api.media(card.image),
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
      const data = await api.get("/cards", { q: query })
      if (query !== this.data.query.trim()) return
      const matches = (data.cards || []).slice(0, 8).map((card) => ({
        ...card,
        used: this.isUsed(card.id),
      }))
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
          image: api.media(card.image),
          label: card.label,
        },
        flipped: true,
        named: true,
        landing: true,
      }
    })
    this.finishSheet(() => {
      this.commitSlots(slots, { status: "" })
      this.later(280, () => this.setSlotFlags(index, { landing: false }))
    })
  },
  async interpret() {
    if (this.data.busy || !this.data.complete) return
    this.setData({ busy: true, waitLabel: "正在解读" })
    try {
      let drawId = this.data.drawId
      let sessionId = this.data.sessionId
      if (this.data.mode === "offline") {
        const payload = {
          question: this.data.question,
          spread_id: this.data.spreadId,
          cards: this.data.slots.map((slot) => ({
            position: slot.positionId,
            card_id: slot.card.card_id,
            orientation: slot.card.orientation,
          })),
        }
        if (this.data.intent) payload.intent = this.data.intent
        if (sessionId) payload.session_id = sessionId
        const saved = await api.post("/draws/manual", payload)
        drawId = saved.draw_id
        sessionId = saved.session_id
        this.setData({ drawId, sessionId })
      }
      const reading = await api.post("/readings", { draw_id: drawId })
      getApp().globalData.readingView = {
        question: this.data.question,
        spreadName: this.data.spread.name_zh,
        sessionId,
        drawId,
        readingId: reading.reading_id,
        content: reading.content || "",
        followups: [],
        cards: this.data.slots.map((slot) => ({
          index: slot.index,
          position: slot.name,
          name: slot.card.name,
          orientation: slot.card.orientation,
          side: sideText(slot.card.orientation),
          image: slot.card.image,
          hint: slot.hint,
        })),
      }
      wx.navigateTo({ url: "/pages/reading/reading" })
    } catch (error) {
      api.fail(error.message)
    } finally {
      this.setData({ busy: false, waitLabel: "" })
    }
  },
})
