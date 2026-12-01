const api = require("../../utils/api")

function formatTime(iso) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ""
  const pad = (value) => String(value).padStart(2, "0")
  return `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function side(orientation) {
  return orientation === "reversed" ? "逆位" : "正位"
}

Page({
  data: {
    draws: [],
    loading: true,
    waitLabel: "",
  },
  onShow() {
    this.load()
  },
  onPullDownRefresh() {
    this.load().finally(() => wx.stopPullDownRefresh())
  },
  async load() {
    if (!this.data.draws.length) this.setData({ loading: true })
    try {
      const data = await api.get("/history/draws", { limit: 100 })
      const draws = (data.draws || []).map((item) => ({
        ...item,
        when: formatTime(item.created_at),
        how: item.method === "manual" ? "线下录入" : "线上抽牌",
        brief: (item.cards || []).map((card) => `${card.name} ${side(card.orientation)}`).join(" · "),
      }))
      this.setData({ draws, loading: false })
    } catch (error) {
      this.setData({ loading: false })
      api.fail(error.message)
    }
  },
  async open(e) {
    const id = e.currentTarget.dataset.id
    this.setData({ waitLabel: "打开记录" })
    try {
      const detail = await api.get(`/history/draws/${id}`)
      getApp().globalData.readingView = {
        question: detail.question,
        spreadName: detail.spread_name,
        sessionId: detail.session_id,
        drawId: detail.id,
        readingId: detail.reading && detail.reading.id,
        content: (detail.reading && detail.reading.content) || "",
        followups: [],
        cards: (detail.cards || []).map((card, index) => ({
          index: String(index + 1).padStart(2, "0"),
          position: card.position,
          name: card.name,
          orientation: card.orientation,
          side: side(card.orientation),
          image: api.media(card.image),
          hint: card.hint || "",
        })),
      }
      wx.navigateTo({ url: "/pages/reading/reading" })
    } catch (error) {
      api.fail(error.message)
    } finally {
      this.setData({ waitLabel: "" })
    }
  },
})
