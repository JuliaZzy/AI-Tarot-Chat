const api = require("../../utils/api")
const { toNodes } = require("../../utils/markdown")
const { parseReading, separateCardReading, splitCardNotes } = require("../../utils/reading")

function decorateFollowups(items) {
  return (items || []).map((item) => ({
    id: item.id,
    question: item.question,
    content: item.content || "",
    nodes: toNodes(item.content, { color: "#c1c8c5" }),
    pending: !!item.pending,
  }))
}

Page({
  data: {
    question: "",
    spreadName: "",
    sessionId: "",
    drawId: "",
    cards: [],
    followups: [],
    overall: "",
    overallNodes: [],
    advice: [],
    cardNotes: [],
    cardNodes: [],
    cardSection: "",
    cardSectionTitle: "",
    cardSectionNodes: [],
    showSplit: false,
    cardSectionOpen: false,
    hasReading: false,
    followQuestion: "",
    canSend: false,
    composerFocused: false,
    composerLines: 2,
    composerHeight: 0,
    keyboardInset: 0,
    busy: false,
    waitLabel: "",
    summaryDelay: 0,
    motion: "",
  },
  onUnload() {
    this._left = true
    clearTimeout(this._focusTimer)
    if (this._viewport) {
      this._viewport.removeEventListener("resize", this._viewportChanged)
      this._viewport.removeEventListener("scroll", this._viewportChanged)
    }
    if (this._followTask) this._followTask.cancel()
  },
  onLoad() {
    const view = getApp().globalData.readingView
    if (!view) {
      wx.reLaunch({ url: "/pages/home/home" })
      return
    }
    this.show(view)
    // H5 / Capacitor: the visual viewport shrinks even when the layout viewport does not.
    if (typeof window !== "undefined" && window.visualViewport) {
      this._viewport = window.visualViewport
      this._viewportChanged = () => {
        const inset = Math.max(0, Math.round(window.innerHeight - this._viewport.height - this._viewport.offsetTop))
        this.setKeyboardInset(inset)
      }
      this._viewport.addEventListener("resize", this._viewportChanged)
      this._viewport.addEventListener("scroll", this._viewportChanged)
    }
  },
  onReady() {
    this.measureComposer()
  },
  onResize() {
    this.measureComposer()
    if (this._viewportChanged) this._viewportChanged()
  },
  show(view) {
    const parsed = parseReading(view.content)
    const cards = view.cards || []
    const pieces = splitCardNotes(parsed.cards, cards)
    const cardNotes = cards.map((card, index) => {
      const found = pieces.find((piece) => piece.index === index)
      return found ? separateCardReading(found.text) : ""
    })
    const overall = [parsed.overall || "牌面已经连成一个整体。"].concat(parsed.advice || []).filter(Boolean).join("\n\n")
    let seen = 0
    const shown = cards.map((card, index) => {
      const delay = cardNotes[index] ? 80 + seen * 40 : 0
      if (cardNotes[index]) seen += 1
      return { ...card, delay, open: false }
    })
    const filled = cardNotes.filter(Boolean).length
    this.setData({
      question: view.question || "",
      spreadName: view.spreadName || "",
      sessionId: view.sessionId || "",
      drawId: view.drawId || "",
      motion: this.data.motion === "page-leave" ? "page-leave" : "page-enter",
      summaryDelay: 0,
      cards: shown,
      followups: decorateFollowups(view.followups),
      overall,
      overallNodes: toNodes(overall, { color: "#dfe3e1", indent: true }),
      advice: parsed.advice,
      cardNotes,
      cardNodes: cardNotes.map((text) => toNodes(text, { color: "#c1c8c5" })),
      cardSection: parsed.cards,
      cardSectionTitle: cards.map((card) => `${card.index} ${card.position} · ${card.name}（${card.side}）`).join("  ·  ") || "牌面",
      cardSectionNodes: toNodes(parsed.cards, { color: "#c1c8c5" }),
      showSplit: filled === cards.length && filled >= 1,
      cardSectionOpen: false,
      hasReading: !!view.content,
      followQuestion: "",
      canSend: false,
      composerLines: 2,
    })
    this.measureComposer()
  },
  remember(followups) {
    const next = { ...(getApp().globalData.readingView || {}), followups }
    getApp().globalData.readingView = next
  },
  afterRender(callback) {
    if (this.$nextTick) this.$nextTick(callback)
    else wx.nextTick(callback)
  },
  scrollFollow() {
    this.afterRender(() => {
      if (!this._left) wx.pageScrollTo({ selector: "#follow-end", duration: 200 })
    })
  },
  measureComposer() {
    this.afterRender(() => {
      if (this._left || !this.data.hasReading) return
      wx.createSelectorQuery().in(this).select(".composer-dock").boundingClientRect((rect) => {
        if (rect && !this._left) this.setData({ composerHeight: Math.ceil(rect.height) })
      }).exec()
    })
  },
  setKeyboardInset(height) {
    const keyboardInset = Math.max(0, Number(height) || 0)
    if (keyboardInset === this.data.keyboardInset) return
    this.setData({ keyboardInset })
    this.measureComposer()
    if (this.data.composerFocused) this.scrollFollow()
  },
  onComposerKeyboard(e) {
    if (!this._viewport) this.setKeyboardInset(e.detail.height)
  },
  onComposerFocus(e) {
    this.setData({ composerFocused: true })
    if (this._viewportChanged) this._viewportChanged()
    else if (e.detail.height !== undefined) this.setKeyboardInset(e.detail.height)
    this.scrollFollow()
    clearTimeout(this._focusTimer)
    this._focusTimer = setTimeout(() => this.scrollFollow(), 350)
  },
  onComposerBlur() {
    clearTimeout(this._focusTimer)
    this.setData({ composerFocused: false })
  },
  onComposerLineChange(e) {
    const composerLines = Math.max(2, Math.min(5, e.detail.lineCount || 2))
    if (composerLines === this.data.composerLines) return
    this.setData({ composerLines })
    this.measureComposer()
    if (this.data.composerFocused) this.scrollFollow()
  },
  save() {
    wx.showToast({ title: "已记入占卜记录", icon: "none" })
  },
  toggleCard(e) {
    const index = Number(e.currentTarget.dataset.index)
    const card = this.data.cards[index]
    if (!card) return
    this.setData({ [`cards[${index}].open`]: !card.open })
  },
  toggleSection() {
    this.setData({ cardSectionOpen: !this.data.cardSectionOpen })
  },
  onFollow(e) {
    const followQuestion = e.detail.value
    this.setData({ followQuestion, canSend: !!followQuestion.trim() })
  },
  async generate() {
    if (this.data.busy || !this.data.drawId) return
    this.setData({ busy: true, waitLabel: "正在解读" })
    try {
      const reading = await api.post("/readings", { draw_id: this.data.drawId })
      const next = {
        ...(getApp().globalData.readingView || {}),
        content: reading.content || "",
        readingId: reading.reading_id,
        followups: this.data.followups,
      }
      getApp().globalData.readingView = next
      this.show(next)
    } catch (error) {
      api.fail(error.message)
    } finally {
      this.setData({ busy: false, waitLabel: "" })
    }
  },
  async sendFollow() {
    const question = this.data.followQuestion.trim()
    if (!question || this.data.busy) return
    if (!this.data.sessionId) return api.fail("这次记录没有会话，无法追问")
    const id = Date.now()
    const index = this.data.followups.length
    const followups = this.data.followups.concat([{ id, question, content: "", nodes: [], pending: true }])
    this.setData({ followups, followQuestion: "", canSend: false, composerLines: 2, busy: true })
    this.measureComposer()
    this.scrollFollow()
    const paint = (text, pending) => {
      if (this._left) return
      if (pending) {
        this.setData({ [`followups[${index}].content`]: text })
        return
      }
      this.setData({
        [`followups[${index}].content`]: text,
        [`followups[${index}].nodes`]: text ? toNodes(text, { color: "#c1c8c5" }) : [],
        [`followups[${index}].pending`]: pending,
      })
    }
    try {
      const task = api.followStream(this.data.sessionId, {
        question,
        draw_id: this.data.drawId || undefined,
      }, (event) => {
        if (event.type === "text") paint(event.text || "", true)
      })
      this._followTask = task
      const data = await task.done
      if (this._left) return
      const text = (data && data.content) || ""
      paint(text, false)
      this.remember(this.data.followups.map((item) => (
        item.id === id ? { id, question, content: text } : { id: item.id, question: item.question, content: item.content }
      )))
      this.scrollFollow()
    } catch (error) {
      if (this._left || error.message === "已取消") return
      const current = (this.data.followups || []).find((item) => item.id === id)
      if (!current || !current.content) {
        this.setData({
          followups: this.data.followups.filter((item) => item.id !== id),
          followQuestion: question,
          canSend: true,
        })
      } else {
        paint(current.content, false)
      }
      api.fail(error.message)
    } finally {
      this._followTask = null
      if (!this._left) this.setData({ busy: false })
    }
  },
})
