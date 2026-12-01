const api = require("../../utils/api")

const SUGGESTIONS = [
  { label: "近期感情走向", text: "近期这段感情会如何发展，我需要注意什么？" },
  { label: "事业与转型", text: "最近在考虑是否转换赛道，未来三个月我的主业与副业发展会如何？" },
  { label: "二选一抉择", text: "我正在两个选择之间犹豫，哪一条更适合我现在的处境？" },
]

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
    motion: "page-enter",
  },
  openAsk() {
    if (this._modalTimer) clearTimeout(this._modalTimer)
    this.setData({ modal: true, modalClosing: false, step: "ask" })
  },
  closeModal() {
    if (this.data.busy || this.data.modalClosing || !this.data.modal) return
    this.setData({ modalClosing: true })
    this._modalTimer = setTimeout(() => {
      this.setData({ modal: false, modalClosing: false, step: "ask", recId: "", clarifyAnswer: "", crisisMessage: "" })
    }, 180)
  },
  noop() {},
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
      getApp().globalData.ritual = {
        question: this.data.question.trim(),
        intent: data.intent || null,
        recommendations,
        spreadId: recommendations[0].spread_id,
      }
      this.setData({ modal: false, step: "ask", recId: "", clarifyAnswer: "" })
      wx.navigateTo({ url: "/pages/draw/draw" })
    } catch (error) {
      api.fail(error.message)
    } finally {
      this.setData({ busy: false })
    }
  },
})
