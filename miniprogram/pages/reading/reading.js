const api = require("../../utils/api")
const { toNodes } = require("../../utils/markdown")
const { parseReading, separateCardReading, splitCardNotes } = require("../../utils/reading")

function decorateFollowups(items) {
  return (items || []).map((item) => ({
    id: item.id,
    question: item.question,
    content: item.content,
    nodes: toNodes(item.content, { color: "#c1c8c5" }),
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
    followOpen: false,
    followQuestion: "",
    busy: false,
    followClosing: false,
    waitLabel: "",
    summaryDelay: 0,
    motion: "",
  },
  onUnload() {
    if (this._followTimer) clearTimeout(this._followTimer)
  },
  onLoad() {
    const view = getApp().globalData.readingView
    if (!view) {
      wx.reLaunch({ url: "/pages/home/home" })
      return
    }
    this.show(view)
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
      followOpen: false,
      followQuestion: "",
    })
  },
  save() {
    wx.showToast({ title: "已记入占卜记录", icon: "none" })
  },
  restart() {
    wx.reLaunch({ url: "/pages/home/home" })
  },
  openFollow() {
    if (!this.data.sessionId) return api.fail("这次记录没有会话，无法追问")
    if (this._followTimer) clearTimeout(this._followTimer)
    this.setData({ followOpen: true, followClosing: false })
  },
  closeFollow() {
    if (this.data.busy || this.data.followClosing) return
    this.setData({ followClosing: true })
    this._followTimer = setTimeout(() => {
      this.setData({ followOpen: false, followClosing: false })
    }, 680)
  },
  noop() {},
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
    this.setData({ followQuestion: e.detail.value })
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
    this.setData({ busy: true, waitLabel: "正在回应" })
    try {
      const data = await api.post(`/sessions/${this.data.sessionId}/followups`, {
        question,
        draw_id: this.data.drawId || undefined,
        stream: false,
      })
      const followups = decorateFollowups(
        this.data.followups.concat([{ id: Date.now(), question, content: data.content || "" }]),
      )
      const next = { ...(getApp().globalData.readingView || {}), followups }
      getApp().globalData.readingView = next
      this.setData({ followups, followQuestion: "", followOpen: false, followClosing: true })
      this._followTimer = setTimeout(() => this.setData({ followClosing: false }), 680)
    } catch (error) {
      api.fail(error.message)
    } finally {
      this.setData({ busy: false, waitLabel: "" })
    }
  },
})
