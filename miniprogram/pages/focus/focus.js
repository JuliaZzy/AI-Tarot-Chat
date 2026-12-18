const api = require("../../utils/api")

const INTRO_LINES = [
  "闭上眼。让这句话落进呼吸里，牌会照见你真正在问的事。",
  "先把想要的结果放下。你只要把这句话，再念清楚一遍。",
  "把杂念放下。只留这一句，与宇宙对齐。",
  "吸气时记住这句话，呼气时把它交给牌。",
  "别追问结局。先让这句话在胸口停住。",
  "牌是一面镜子。你念出的这一句，会从镜子里走回来。",
  "先停一停，慢慢吸一口气。你想问的，就是下面这一句。",
  "不用急着想答案，只要记住这句话。",
  "让肩膀松下来。接下来这句话，是你想问牌的事。",
  "把今天的嘈杂先放一放，心里只留下这一句。",
]

const OUTRO_LINES = [
  "把这句话默念3遍，再把问题交出去。",
  "与牌约定之前，先把这句话默念3遍。",
  "星辰已经就位。你要做的，是把这句话默念3遍。",
  "牌序已在暗中排好。默念3遍，然后交给牌。",
  "牌已经在听了。把这句话默念3遍。",
  "不必出声。在心里把这句话默念3遍。",
  "心里的话放轻一点，默念3遍就好。",
  "先深呼吸一次，再把这句话默念3遍。",
  "问题交出去之前，默念3遍。",
  "接下来交给牌。在那之前，默念3遍。",
]

function pickLine(lines, lastIndex) {
  let index = lastIndex
  do {
    index = Math.floor(Math.random() * lines.length)
  } while (lines.length > 1 && index === lastIndex)
  return index
}

Page({
  data: {
    motion: "",
    focus: "",
    draft: "",
    editing: false,
    intro: "",
    outro: "",
    settling: false,
    shown: false,
    crisis: false,
    crisisMessage: "",
  },
  onLoad() {
    const ritual = getApp().globalData.ritual
    if (!ritual || !ritual.question || !ritual.spreadId) {
      wx.reLaunch({ url: "/pages/home/home" })
      return
    }
    if (ritual.mode !== "offline" && !ritual.cut) {
      wx.redirectTo({ url: "/pages/shuffle/shuffle" })
      return
    }
    const question = ritual.question.trim()
    const focus = (ritual.focus || question).trim()
    const needsSummary = question.length > 20 && focus === question
    this.setData({
      intro: INTRO_LINES[pickLine(INTRO_LINES, -1)],
      outro: OUTRO_LINES[pickLine(OUTRO_LINES, -1)],
      focus: needsSummary ? "" : focus,
      settling: needsSummary,
      shown: !needsSummary,
      motion: "page-enter",
    })
    if (needsSummary) this.settle(question)
  },
  async settle(question) {
    try {
      const data = await api.post("/spreads/focus", { question })
      if (data.status === "crisis") {
        this.setData({
          crisis: true,
          crisisMessage: data.message || "先停在这里。塔罗在这个时候帮不上忙。",
          settling: false,
          shown: false,
        })
        return
      }
      const focus = (data.focus || "").trim() || question
      const ritual = getApp().globalData.ritual || {}
      getApp().globalData.ritual = { ...ritual, focus }
      this.setData({ focus, settling: false, shown: true })
    } catch (error) {
      this.setData({ focus: question, settling: false, shown: true })
    }
  },
  onDraft(e) {
    this.setData({ draft: e.detail.value })
  },
  toggleEdit() {
    if (!this.data.shown || this.data.crisis) return
    if (!this.data.editing) {
      this.setData({ editing: true, draft: this.data.focus })
      return
    }
    const next = (this.data.draft || "").trim() || this.data.focus
    const ritual = getApp().globalData.ritual || {}
    getApp().globalData.ritual = { ...ritual, focus: next }
    this.setData({ editing: false, focus: next })
  },
  goDraw() {
    if (this._gone || this.data.settling || this.data.crisis) return
    if (this.data.editing) this.toggleEdit()
    this._gone = true
    wx.redirectTo({ url: "/pages/draw/draw" })
  },
  goHome() {
    wx.reLaunch({ url: "/pages/home/home" })
  },
})
