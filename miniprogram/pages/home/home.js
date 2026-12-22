const navigation = require("../../utils/navigation")
const api = require("../../utils/api")
const cache = require("../../utils/cache")
const music = require("../../utils/music")
const tabSlide = require("../../utils/tab-slide")
const { cached, localize } = require("../../utils/images")

const CRISIS_WORDS = ["自杀", "自尽", "自残", "轻生", "结束生命", "不想活", "活不下去", "割腕", "跳楼", "kill myself", "suicide", "self-harm", "end my life", "没有活着的意义", "活着没意思", "伤害自己", "不想醒过来", "结束一切"]

const CRISIS_MESSAGE = "听起来你现在可能非常难受。塔罗在这个时候帮不上忙，我也不会用牌去解释这些。\n\n请先联系一位你信任的人，让他们陪着你。\n全国统一心理援助热线：12356。\n遇到紧急危险，请拨打 120（急救）或 110（报警）。\n\n你不是一个人扛着这些。先让自己安全，比任何解读都重要。"

function looksLikeCrisis(text) {
  const folded = String(text || "").toLowerCase()
  if (folded.includes("想死") && !folded.includes("想死机")) return true
  return CRISIS_WORDS.some((word) => folded.includes(word))
}

const CATALOG_IDS = [
  "single_card",
  "three_card_time",
  "career_5",
  "celtic_cross",
]

const ASK_TITLES = [
  "此刻想问什么",
  "说说你的心事",
  "最近在烦什么",
  "想聊点什么",
  "写下你的疑问",
  "心中所问",
]

function randomAskTitle() {
  const beijingHour = new Date(Date.now() + 8 * 60 * 60 * 1000).getUTCHours()
  const titles = beijingHour >= 20 || beijingHour <= 5
    ? ["今晚想问什么", ...ASK_TITLES]
    : ASK_TITLES
  return titles[Math.floor(Math.random() * titles.length)]
}

// const CATEGORIES = [
//   { id: "relationship", label: "爱情" },
//   { id: "career", label: "事业" },
//   { id: "decision", label: "抉择" },
//   { id: "trend", label: "趋势" },
//   { id: "self", label: "自我" },
//   { id: "daily", label: "日常" },
//   { id: "general", label: "通用" },
//   { id: "long_term", label: "长期" },
// ]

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
  const byId = {}
  ;(spreads || []).forEach((spread) => {
    byId[spread.id] = spread
  })
  const cards = CATALOG_IDS.map((id) => byId[id]).filter(Boolean).map(cardOf)
  if (!cards.length) return []
  return [{ id: "catalog", label: "", spreads: cards }]
}

// function groupSpreads(spreads) {
//   const buckets = {}
//   CATEGORIES.forEach((item) => {
//     buckets[item.id] = []
//   })
//   const extra = []
//   spreads.forEach((spread) => {
//     const topic = (spread.topics && spread.topics[0]) || ""
//     const card = cardOf(spread)
//     if (buckets[topic]) buckets[topic].push(card)
//     else extra.push(card)
//   })
//   const groups = CATEGORIES
//     .map((item) => ({ id: item.id, label: item.label, spreads: buckets[item.id] }))
//     .filter((item) => item.spreads.length)
//   if (extra.length) groups.push({ id: "other", label: "其他", spreads: extra })
//   return groups
// }

const pageData = {
  question: "",
  askTitle: "此刻想问什么",
  hasPrompt: false,
  modal: false,
  editorExpanded: false,
  editorFocused: false,
  editorTop: 0,
  editorBottom: 0,
  step: "ask",
  recId: "",
  clarifyQuestion: "",
  clarifyAnswer: "",
  crisisMessage: "",
  busy: false,
  waitLabel: "正在推荐牌阵",
  modalClosing: false,
  catalog: false,
  catalogClosing: false,
  catalogLoading: false,
  catalogError: "",
  groups: [],
  motion: "page-enter",
  sealDown: false,
  tabShift: "",
}
tabSlide.watch(pageData)

Page({
  data: pageData,
  onLoad() {
    navigation.reset()
    tabSlide.prepare(this)
    if (typeof window !== "undefined" && window.visualViewport) {
      this._viewport = window.visualViewport
      this._viewportChanged = () => this.updateEditorBounds()
      this._viewport.addEventListener("resize", this._viewportChanged)
      this._viewport.addEventListener("scroll", this._viewportChanged)
    } else {
      this._restWindow = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
    }
  },
  onResize(e) {
    this.updateEditorBounds(undefined, e && e.size)
  },
  onUnload() {
    clearTimeout(this._modalTimer)
    clearTimeout(this._catalogTimer)
    if (this._viewport) {
      this._viewport.removeEventListener("resize", this._viewportChanged)
      this._viewport.removeEventListener("scroll", this._viewportChanged)
    }
  },
  updateEditorBounds(height = this._keyboardHeight || 0, size) {
    const viewport = this._viewport
    let editorTop, editorBottom
    if (viewport) {
      // Follow the visual viewport even when the WebView also resizes or pans.
      editorTop = Math.max(0, Math.round(viewport.offsetTop))
      editorBottom = Math.min(window.innerHeight, Math.round(viewport.height + editorTop))
    } else {
      const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
      const current = size || info
      const menu = wx.getMenuButtonBoundingClientRect && wx.getMenuButtonBoundingClientRect()
      editorTop = (menu && menu.bottom) || info.statusBarHeight || 0
      if (!this._restWindow || !this.data.modal || current.windowWidth !== this._restWindow.windowWidth ||
          current.windowHeight > this._restWindow.windowHeight) {
        this._restWindow = current
      }
      this._keyboardHeight = Math.max(0, Number(height) || 0)
      // Some hosts already shorten the window when the native keyboard opens.
      editorBottom = Math.min(current.windowHeight, this._restWindow.windowHeight - this._keyboardHeight)
    }
    if (!this.data.modal || this.data.modalClosing) return
    editorBottom = Math.max(editorTop, editorBottom)
    if (editorTop !== this.data.editorTop || editorBottom !== this.data.editorBottom) {
      this.setData({ editorTop, editorBottom })
    }
  },
  onEditorFocus(e) {
    this.setData({ editorFocused: true })
    this.updateEditorBounds(e.detail.height)
  },
  onEditorKeyboard(e) {
    if (!this._viewport) this.updateEditorBounds(e.detail.height)
  },
  onEditorBlur() {
    this.setData({ editorFocused: false })
    this.updateEditorBounds(0)
  },
  toggleEditor() {
    this.setData({ editorExpanded: !this.data.editorExpanded, editorFocused: true })
  },
  dismissKeyboard() {
    this.onEditorBlur()
    if (wx.hideKeyboard) wx.hideKeyboard()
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
    this.setData({
      modal: true,
      modalClosing: false,
      step: "ask",
      askTitle: randomAskTitle(),
      hasPrompt: !!String(this.data.question || "").trim(),
    })
    this.updateEditorBounds(0)
  },
  closeModal() {
    if (this.data.busy || this.data.modalClosing || !this.data.modal) return
    if (this.data.editorExpanded) return this.toggleEditor()
    this.dismissKeyboard()
    this.setData({ modalClosing: true })
    this._modalTimer = setTimeout(() => {
      this.setData({
        modal: false,
        modalClosing: false,
        step: "ask",
        recId: "",
        clarifyAnswer: "",
        crisisMessage: "",
        hasPrompt: !!String(this.data.question || "").trim(),
      })
    }, 680)
  },
  noop() {},
  openCatalog() {
    if (this.data.busy || this.data.catalog || this.data.catalogClosing || this.data.step === "crisis") return
    if (this.missingPrompt()) return
    this.dismissKeyboard()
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
  async pickSpread(e) {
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
    if (looksLikeCrisis(question)) {
      if (this._catalogTimer) clearTimeout(this._catalogTimer)
      this.setData({
        catalog: false,
        catalogClosing: false,
        modal: true,
        modalClosing: false,
        step: "crisis",
        crisisMessage: CRISIS_MESSAGE,
      })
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
      drawToken: "",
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
    navigation.open({ url: "/pages/shuffle/shuffle" })
  },
  onPromptInput(e) {
    const field = this.data.step === "clarify" ? "clarifyAnswer" : "question"
    const value = e.detail.value
    this.setData({ [field]: value, hasPrompt: !!value.trim() })
  },
  missingPrompt() {
    const asking = this.data.step === "clarify"
    const text = String(asking ? this.data.clarifyAnswer : this.data.question || "").trim()
    if (text) return false
    api.fail(asking ? "请补充说明" : "请输入您的困惑或问题")
    return true
  },
  async recommend() {
    if (this.data.busy) return
    if (this.missingPrompt()) return
    this.dismissKeyboard()
    const asking = this.data.step === "clarify"
    const text = String(asking ? this.data.clarifyAnswer : this.data.question).trim()
    const started = Date.now()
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
          hasPrompt: false,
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
        recommendTiming: { started, received: Date.now(), recId: data.rec_id },
        focus: (data.focus || "").trim() || question,
        spreadId: "",
        spreadName: "",
        drawId: "",
        drawToken: "",
        sessionId: "",
        cut: false,
        significator: null,
        drawSpent: false,
        mode: "online",
      }
      this.setData({ modal: false, step: "ask", recId: "", clarifyAnswer: "" })
      navigation.open({ url: "/pages/spread/spread" })
    } catch (error) {
      api.fail(error.message)
    } finally {
      this.setData({ busy: false })
    }
  },
})
