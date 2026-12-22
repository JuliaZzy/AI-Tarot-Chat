const api = require("../../utils/api")

const INTRO_LINES = [
  "闭上眼。让这句话落进呼吸里，牌会照见你真正在问的事。",
  "先把想要的结果放下。你只要把这句话，再念清楚一遍。",
  "把杂念放下。只留这一句，与宇宙对齐。",
  "吸气时记住这句话，呼气时把它交给牌。",
  "别追问结局。先让这句话在胸口停住。",
  "牌是一面镜子。你念出的这一句，会从镜子里走回来。",
  "先停一停，慢慢吸一口气。你想问的，就是这一句。",
  "不用急着想答案，只要记住这句话。",
  "让肩膀松下来。这一句，是你想问牌的事。",
  "把今天的嘈杂先放一放，心里只留下这一句。",
]

const OUTRO_LINES = [
  "把问题轻轻放下，剩下的，交给牌。",
  "与牌约定之前，先让心安静一会儿。",
  "星辰已经就位，只等你把心事交出来。",
  "牌序已在暗中排好，静静等你开口。",
  "牌已经在听了，不必着急，慢慢来。",
  "不必出声，心里想着就好，牌会听见。",
  "心里的话放轻一点，牌自会读懂。",
  "先深呼吸一次，让思绪慢慢沉下来。",
  "问题交出去之前，再看一眼自己的心。",
  "接下来交给牌，你只需要安心等待。",
  "夜色正好，灯还亮着，牌会陪你把心事听完。",
  "不用急着要答案，先让问题在心里站稳。",
  "把此刻最想知道的事，轻轻放在牌面上。",
  "你带着问题而来，牌带着回应而来。",
  "闭上眼睛，想着它，再睁开眼，交给牌。",
]

function pickLine(lines) {
  return lines[Math.floor(Math.random() * lines.length)]
}

function validFocus(question, focus) {
  if (!focus || Array.from(focus).length > 25) return false
  return focus === question || !question.startsWith(focus)
}

Page({
  data: {
    motion: "",
    focus: "",
    intro: "",
    outro: "",
    dots: ".",
    settling: false,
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
    const intentFocus = ((ritual.intent || {}).short_question || "").trim()
    const cached = (ritual.focus || "").trim()
    const focus = [intentFocus, cached].find((text) => validFocus(question, text))
    // 只有自选牌阵的长问题可能需要单独生成静心短句。
    const recommended = ritual.intent || (ritual.recommendations || []).length
    const needsSummary = !recommended && !focus && Array.from(question).length > 25
    this.setData({
      intro: pickLine(INTRO_LINES),
      outro: pickLine(OUTRO_LINES),
      focus: needsSummary ? "" : (focus || question),
      settling: needsSummary,
      motion: "page-enter",
    })
    if (needsSummary) {
      this.startDots()
      return this.settle(question)
    }
  },
  onUnload() {
    this._left = true
    this.stopDots()
  },
  startDots() {
    this.stopDots()
    let count = 1
    this._dotTimer = setInterval(() => {
      count = count >= 6 ? 1 : count + 1
      this.setData({ dots: ".".repeat(count) })
    }, 400)
  },
  stopDots() {
    if (!this._dotTimer) return
    clearInterval(this._dotTimer)
    this._dotTimer = null
  },
  async settle(question) {
    try {
      const data = await api.post("/spreads/focus", { question })
      if (this._left) return
      if (data.status === "crisis") {
        this.stopDots()
        this.setData({
          crisis: true,
          crisisMessage: data.message || "先停在这里。塔罗在这个时候帮不上忙。",
          settling: false,
        })
        return
      }
      const summary = (data.focus || "").trim()
      const focus = validFocus(question, summary) ? summary : question
      const ritual = getApp().globalData.ritual || {}
      getApp().globalData.ritual = { ...ritual, focus }
      this.stopDots()
      this.setData({ focus, settling: false })
    } catch (error) {
      if (this._left) return
      this.stopDots()
      this.setData({ focus: question, settling: false })
    }
  },
  goDraw() {
    if (this._gone || this.data.settling || !this.data.focus || this.data.crisis) return
    this._gone = true
    wx.redirectTo({ url: "/pages/draw/draw" })
  },
  goHome() {
    wx.reLaunch({ url: "/pages/home/home" })
  },
})
