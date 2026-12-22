const api = require("../../utils/api")
const { toNodes } = require("../../utils/markdown")
const { parseReading, separateCardReading, splitCardNotes, readingStages } = require("../../utils/reading")

function followParagraphs(text) {
  return (text || "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
    .map((line, index) => ({ index, nodes: toNodes(line, { color: "#c1c8c5" }) }))
}

function decorateFollowups(items) {
  return (items || []).map((item) => ({
    id: item.id,
    question: item.question,
    content: item.content || "",
    paragraphs: followParagraphs(item.content),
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
    overallOpen: false,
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
    staged: false,
    readingError: "",
    adviceNodes: [],
    followQuestion: "",
    canSend: false,
    composerFocused: false,
    composerLines: 2,
    composerHeight: 0,
    keyboardInset: 0,
    busy: false,
    motion: "",
  },
  onUnload() {
    this._left = true
    // Unsubscribe locally. The accepted job owns generation and persistence.
    if (this._stages) this._stages.stop()
    if (this._readingTask) this._readingTask.cancel()
    if (this._viewport) {
      this._viewport.removeEventListener("resize", this._viewportChanged)
      this._viewport.removeEventListener("scroll", this._viewportChanged)
    }
    if (this._followTask) this._followTask.cancel()
  },
  onLoad() {
    this._readingStarted = false
    const view = getApp().globalData.readingView
    if (!view) {
      wx.reLaunch({ url: "/pages/home/home" })
      return
    }
    if (!view.content && (view.beginReading || view.jobId)) {
      delete view.beginReading
      this.startReading(view)
    } else {
      this.show(view)
    }
    // H5 / Capacitor: the visual viewport shrinks even when the layout viewport does not.
    if (typeof window !== "undefined" && window.visualViewport) {
      this._viewport = window.visualViewport
      this._viewportChanged = () => {
        const inset = Math.max(0, Math.round(window.innerHeight - this._viewport.height - this._viewport.offsetTop))
        this.setKeyboardInset(inset)
      }
      this._viewport.addEventListener("resize", this._viewportChanged)
      this._viewport.addEventListener("scroll", this._viewportChanged)
    } else {
      this._restWindow = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
    }
  },
  onReady() {
    this.measureComposer()
  },
  onPageScroll({ scrollTop }) {
    // Once the reader has moved, only their tap may expand the summary.
    if (scrollTop > 0 && !this.data.overall) this._readingStarted = true
  },
  onResize(e) {
    this.measureComposer()
    if (this._viewportChanged) return this._viewportChanged()
    // A keyboard resize can arrive before the focus event. Keep the unoccluded height.
    const size = e.size
    if (!this._restWindow || size.windowWidth !== this._restWindow.windowWidth ||
        size.windowHeight > this._restWindow.windowHeight) {
      this._restWindow = size
    }
    this.updateNativeKeyboard(this._keyboardHeight, size)
  },
  async startReading(view) {
    const cards = view.cards.map((card) => ({ ...card, open: false, delay: 0 }))
    this.setData({
      question: view.question, spreadName: view.spreadName, sessionId: view.sessionId,
      drawId: view.drawId, cards, motion: "page-enter", busy: true, staged: true, showSplit: true,
      cardNotes: cards.map(() => ""), cardNodes: cards.map(() => []),
    })
    const stages = readingStages(cards, (index, text) => {
      if (this._left) return
      if (index < cards.length) {
        const note = separateCardReading(text)
        this.setData({
          [`cardNotes[${index}]`]: note,
          [`cardNodes[${index}]`]: toNodes(note, { color: "#c1c8c5" }),
        })
      } else if (index === cards.length) {
        this.setOverall(text)
      } else {
        this.setData({ adviceNodes: toNodes(text, { color: "#dfe3e1" }) })
      }
    }, (result) => {
      if (this._left) return
      const drawId = result.draw_id || view.drawId
      const sessionId = result.session_id || view.sessionId
      const next = { ...view, drawId, sessionId, content: result.content, readingId: result.reading_id, followups: [] }
      delete next.manual
      delete next.jobId
      if (getApp().globalData.readingView === view) getApp().globalData.readingView = next
      this.setData({ drawId, sessionId, busy: false, hasReading: true })
      this.measureComposer()
    })
    this._stages = stages
    try {
      this._readingTask = api.readingStream(view, stages.update)
      const result = await this._readingTask.done
      if (!this._left) stages.complete(result)
    } catch (error) {
      stages.stop()
      if (this._left) return
      this.setData({
        busy: false, staged: false, overall: "", overallNodes: [], overallOpen: false,
        readingError: error.message || "任务失败",
      })
    } finally {
      this._readingTask = null
    }
  },
  setOverall(text) {
    const patch = { overall: text, overallNodes: toNodes(text, { color: "#dfe3e1", indent: true }) }
    // Only the first snapshot decides. A correction must preserve a manual fold.
    if (!this.data.overall) patch.overallOpen = !this._readingStarted
    this.setData(patch)
  },
  toggleOverall() {
    if (this.data.overall) this.setData({ overallOpen: !this.data.overallOpen })
  },
  show(view) {
    const parsed = parseReading(view.content)
    const cards = view.cards || []
    const pieces = splitCardNotes(parsed.cards, cards)
    const cardNotes = cards.map((card, index) => {
      const found = pieces.find((piece) => piece.index === index)
      return found ? separateCardReading(found.text) : ""
    })
    const overall = view.content
      ? [parsed.overall || "牌面已经连成一个整体。"].concat(parsed.advice || []).filter(Boolean).join("\n\n")
      : ""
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
      cards: shown,
      followups: decorateFollowups(view.followups),
      overall,
      overallOpen: !!overall && !this._readingStarted,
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
  },
  updateNativeKeyboard(height, size) {
    this._keyboardHeight = Math.max(0, Number(height) || 0)
    // Some hosts already shorten the fixed-position viewport when the keyboard opens.
    const current = size || (wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync())
    const resized = this._restWindow && current
      ? Math.max(0, this._restWindow.windowHeight - current.windowHeight) : 0
    this.setKeyboardInset(this._keyboardHeight - resized)
  },
  onComposerKeyboard(e) {
    if (!this._viewport) this.updateNativeKeyboard(e.detail.height)
  },
  onComposerFocus(e) {
    this.setData({ composerFocused: true })
    this.measureComposer()
    if (this._viewportChanged) this._viewportChanged()
    else if (e.detail.height !== undefined) this.updateNativeKeyboard(e.detail.height)
  },
  onComposerBlur() {
    this.setData({ composerFocused: false })
    if (!this._viewport) this.updateNativeKeyboard(0)
    this.measureComposer()
  },
  keepComposerFocus(event) {
    // On H5 a blur restores the disclaimer and moves Send before click fires.
    if (event.preventDefault) event.preventDefault()
  },
  onComposerLineChange(e) {
    const composerLines = Math.max(2, Math.min(5, e.detail.lineCount || 2))
    if (composerLines === this.data.composerLines) return
    this.setData({ composerLines })
    this.measureComposer()
  },
  save() {
    wx.showToast({ title: "已记入占卜记录", icon: "none" })
  },
  toggleCard(e) {
    const index = Number(e.currentTarget.dataset.index)
    const card = this.data.cards[index]
    if (!card) return
    if (!card.open && !this.data.overall) this._readingStarted = true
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
    this.setData({ busy: true })
    try {
      const reading = await api.post("/readings", { draw_id: this.data.drawId })
      if (this._left) return
      const next = {
        ...(getApp().globalData.readingView || {}),
        content: reading.content || "",
        readingId: reading.reading_id,
        followups: this.data.followups,
      }
      getApp().globalData.readingView = next
      this.show(next)
    } catch (error) {
      if (!this._left) api.fail(error.message)
    } finally {
      if (!this._left) this.setData({ busy: false })
    }
  },
  async sendFollow() {
    const question = this.data.followQuestion.trim()
    if (!question || this.data.busy) return
    if (!this.data.sessionId) return api.fail("这次记录没有会话，无法追问")
    const id = Date.now()
    const index = this.data.followups.length
    const followups = this.data.followups.concat([{ id, question, content: "", paragraphs: [], pending: true, live: true }])
    this.setData({ followups, followQuestion: "", canSend: false, composerLines: 2, busy: true })
    this.measureComposer()
    let displayed = ""
    const paint = (text, pending) => {
      if (this._left) return
      const patch = {
        [`followups[${index}].content`]: text,
        [`followups[${index}].pending`]: pending,
      }
      const normalized = text.trim().replace(/\s*\n\s*/g, "\n\n")
      if (normalized !== displayed) {
        patch[`followups[${index}].paragraphs`] = followParagraphs(text)
        displayed = normalized
      }
      this.setData(patch)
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
    } catch (error) {
      if (this._left || error.message === "已取消") return
      const current = (this.data.followups || []).find((item) => item.id === id)
      if (error.code === 422 || !current || !current.content) {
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
