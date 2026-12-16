const api = require("../../utils/api")
const cache = require("../../utils/cache")
const music = require("../../utils/music")
const { cached, localize } = require("../../utils/images")

const SUGGESTIONS = [
  { label: "近期感情走向", text: "近期这段感情会如何发展，我需要注意什么？" },
  { label: "事业与转型", text: "最近在考虑是否转换赛道，未来三个月我的主业与副业发展会如何？" },
  { label: "二选一抉择", text: "我正在两个选择之间犹豫，哪一条更适合我现在的处境？" },
]

const CATEGORIES = [
  { id: "relationship", label: "爱情" },
  { id: "career", label: "事业" },
  { id: "decision", label: "抉择" },
  { id: "trend", label: "趋势" },
  { id: "self", label: "自我" },
  { id: "daily", label: "日常" },
  { id: "general", label: "通用" },
  { id: "long_term", label: "长期" },
]

function cardOf(spread) {
  const image = api.media(spread.image || "")
  return {
    id: spread.id,
    name: spread.name_zh,
    nameEn: spread.name_en,
    description: spread.description || "",
    count: spread.card_count,
    file: String(spread.image || "").split("/").pop(),
    image,
    localSrc: cached(image),
    missing: !image,
  }
}

function groupSpreads(spreads) {
  const buckets = {}
  CATEGORIES.forEach((item) => {
    buckets[item.id] = []
  })
  const extra = []
  spreads.forEach((spread) => {
    const topic = (spread.topics && spread.topics[0]) || ""
    const card = cardOf(spread)
    if (buckets[topic]) buckets[topic].push(card)
    else extra.push(card)
  })
  const groups = CATEGORIES
    .map((item) => ({ id: item.id, label: item.label, spreads: buckets[item.id] }))
    .filter((item) => item.spreads.length)
  if (extra.length) groups.push({ id: "other", label: "其他", spreads: extra })
  return groups
}

Page({
  data: {
    suggestions: SUGGESTIONS,
    selectedChip: -1,
    question: "",
    modal: false,
    step: "ask",
    recId: "",
    clarifyQuestion: "",
    clarifyAnswer: "",
    crisisMessage: "",
    busy: false,
    modalClosing: false,
    catalog: false,
    catalogClosing: false,
    catalogLoading: false,
    catalogError: "",
    groups: [],
    motion: "page-enter",
    sealDown: false,
  },
  primeMusic() {
    music.start()
  },
  onSealDown() {
    this.setData({ sealDown: true })
  },
  onSealUp() {
    this.setData({ sealDown: false })
  },
  openAsk() {
    if (this.data.modal || this.data.modalClosing) return
    if (this._modalTimer) clearTimeout(this._modalTimer)
    this.setData({ modal: true, modalClosing: false, step: "ask" })
  },
  closeModal() {
    if (this.data.busy || this.data.modalClosing || !this.data.modal) return
    this.setData({ modalClosing: true })
    this._modalTimer = setTimeout(() => {
      this.setData({ modal: false, modalClosing: false, step: "ask", recId: "", clarifyAnswer: "", crisisMessage: "" })
    }, 680)
  },
  noop() {},
  openCatalog() {
    if (this.data.catalog || this.data.catalogClosing || this.data.step === "crisis") return
    if (this._catalogTimer) clearTimeout(this._catalogTimer)
    this.setData({ catalog: true, catalogClosing: false })
    this.loadCatalog()
  },
  loadCatalog() {
    if (this.data.catalogLoading) return
    const cached = cache.peek("spreads")
    if (!this.data.groups.length && cached && cached.length) {
      const groups = groupSpreads(cached)
      this.setData({ groups, catalogError: "" })
      this.paintImages(groups)
    } else if (this.data.groups.length) {
      this.paintImages(this.data.groups)
    }
    this.fetchCatalog()
  },
  retryCatalog() {
    if (this.data.catalogLoading) return
    this._forceCatalog = true
    this.setData({ groups: [], catalogError: "" })
    this.fetchCatalog()
  },
  async fetchCatalog() {
    const force = !!this._forceCatalog
    this._forceCatalog = false
    const visible = !force && (this.data.groups || []).length > 0
    if (!visible) this.setData({ catalogLoading: true, catalogError: "" })
    try {
      const result = await cache.revalidate("spreads", {
        force,
        stamp: "/spreads/revision",
        load: async () => {
          const data = await api.get("/spreads")
          return data.spreads || []
        },
      })
      if (!visible || result.fresh) {
        const groups = groupSpreads(result.body || [])
        if (!groups.length) throw new Error("没有可展示的牌阵")
        this.setData({ groups, catalogLoading: false, catalogError: "" })
        this.paintImages(groups)
      } else {
        this.setData({ catalogLoading: false })
      }
    } catch (error) {
      this.setData({
        catalogLoading: false,
        catalogError: visible ? "" : (error.message || "牌阵加载失败"),
      })
    }
  },
  paintImages(groups) {
    ;(groups || []).forEach((group, groupIndex) => {
      group.spreads.forEach((spread, spreadIndex) => {
        if (!spread.image || spread.localSrc || spread.missing) return
        const hit = cached(spread.image)
        if (hit) {
          this.setData({ [`groups[${groupIndex}].spreads[${spreadIndex}].localSrc`]: hit })
          return
        }
        localize(spread.image).then((localSrc) => {
          this.setData({
            [`groups[${groupIndex}].spreads[${spreadIndex}].localSrc`]: localSrc,
            [`groups[${groupIndex}].spreads[${spreadIndex}].missing`]: false,
          })
        }).catch(() => {
          this.setData({ [`groups[${groupIndex}].spreads[${spreadIndex}].missing`]: true })
        })
      })
    })
  },
  onArtError(e) {
    const id = e.currentTarget.dataset.id
    const groups = this.data.groups || []
    for (let groupIndex = 0; groupIndex < groups.length; groupIndex += 1) {
      const spreadIndex = groups[groupIndex].spreads.findIndex((item) => item.id === id)
      if (spreadIndex < 0) continue
      this.setData({
        [`groups[${groupIndex}].spreads[${spreadIndex}].missing`]: true,
        [`groups[${groupIndex}].spreads[${spreadIndex}].localSrc`]: "",
      })
      return
    }
  },
  closeCatalog() {
    if (this.data.catalogClosing || !this.data.catalog) return
    this.setData({ catalogClosing: true })
    this._catalogTimer = setTimeout(() => {
      this.setData({ catalog: false, catalogClosing: false })
    }, 560)
  },
  pickSpread(e) {
    const id = e.currentTarget.dataset.id
    let card = null
    ;(this.data.groups || []).some((group) => {
      card = group.spreads.find((item) => item.id === id) || null
      return Boolean(card)
    })
    if (!card) return
    const question = (this.data.question || "").trim()
    if (!question) {
      api.fail("请先写下想了解的内容")
      this.closeCatalog()
      return
    }
    getApp().globalData.ritual = {
      question,
      intent: null,
      recommendations: [],
      focus: question,
      spreadId: card.id,
      spreadName: card.name,
      drawId: "",
      sessionId: "",
      cut: false,
      significator: null,
      drawSpent: false,
      mode: "online",
    }
    if (this._catalogTimer) clearTimeout(this._catalogTimer)
    if (this._modalTimer) clearTimeout(this._modalTimer)
    this.setData({
      catalog: false,
      catalogClosing: false,
      modal: false,
      modalClosing: false,
      step: "ask",
      recId: "",
      clarifyAnswer: "",
    })
    wx.navigateTo({ url: "/pages/shuffle/shuffle" })
  },
  onQuestion(e) {
    this.setData({ question: e.detail.value, selectedChip: -1 })
  },
  onClarify(e) {
    this.setData({ clarifyAnswer: e.detail.value })
  },
  onChip(e) {
    const index = Number(e.currentTarget.dataset.index)
    const item = SUGGESTIONS[index]
    this.setData({ selectedChip: index, question: item.text })
  },
  async recommend() {
    if (this.data.busy) return
    const asking = this.data.step === "clarify"
    const text = (asking ? this.data.clarifyAnswer : this.data.question).trim()
    if (!text) {
      api.fail(asking ? "请补充说明" : "请输入你想了解的内容")
      return
    }
    this.setData({ busy: true })
    try {
      const data = asking
        ? await api.post(`/spreads/recommend/${this.data.recId}/resume`, { answer: text })
        : await api.post("/spreads/recommend", { question: text })
      if (data.status === "need_clarification") {
        this.setData({
          step: "clarify",
          clarifyQuestion: data.question,
          recId: data.rec_id,
          clarifyAnswer: "",
        })
        return
      }
      if (data.status === "crisis") {
        this.setData({ step: "crisis", crisisMessage: data.message || "这个问题不适合用牌阵探讨。" })
        return
      }
      const recommendations = data.recommendations || []
      if (!recommendations.length) throw new Error("没有合适的牌阵，换个问法试试")
      const question = this.data.question.trim()
      getApp().globalData.ritual = {
        question,
        intent: data.intent || null,
        recommendations,
        focus: (data.focus || "").trim() || question,
        spreadId: "",
        spreadName: "",
        drawId: "",
        sessionId: "",
        cut: false,
        significator: null,
        drawSpent: false,
        mode: "online",
      }
      this.setData({ modal: false, step: "ask", recId: "", clarifyAnswer: "" })
      wx.navigateTo({ url: "/pages/spread/spread" })
    } catch (error) {
      api.fail(error.message)
    } finally {
      this.setData({ busy: false })
    }
  },
})
