const api = require("../../utils/api")

Page({
  data: {
    ready: false,
    loadError: "",
    motion: "",
    cards: [],
  },
  onLoad() {
    this.bootstrap()
  },
  async bootstrap() {
    const ritual = getApp().globalData.ritual
    if (!ritual || !ritual.question) {
      wx.reLaunch({ url: "/pages/home/home" })
      return
    }
    this.setData({ loadError: "", ready: false })
    try {
      const data = await api.get("/spreads")
      const byId = {}
      ;(data.spreads || []).forEach((item) => {
        byId[item.id] = item
      })
      const cards = (ritual.recommendations || [])
        .map((rec) => {
          const spread = byId[rec.spread_id]
          if (!spread) return null
          const positions = spread.positions || []
          return {
            id: spread.id,
            name: spread.name_zh,
            reason: rec.reason || spread.description || "",
            count: spread.card_count || positions.length,
            tag: (spread.tags && spread.tags[0]) || "",
            positions: positions.map((position, index) => ({
              index: String(index + 1).padStart(2, "0"),
              name: position.name_zh,
              hint: position.hint,
            })),
          }
        })
        .filter(Boolean)
      if (!cards.length) throw new Error("没有可展示的牌阵")
      this.setData({ cards, ready: true, motion: "page-enter" })
    } catch (error) {
      this.setData({ loadError: error.message || "牌阵加载失败", ready: false })
    }
  },
  pick(e) {
    const id = e.currentTarget.dataset.id
    const card = this.data.cards.find((item) => item.id === id)
    if (!card) return
    const ritual = getApp().globalData.ritual || {}
    getApp().globalData.ritual = {
      ...ritual,
      spreadId: card.id,
      spreadName: card.name,
      mode: "online",
      drawId: "",
      cut: false,
      significator: null,
      drawSpent: false,
    }
    wx.navigateTo({ url: "/pages/shuffle/shuffle" })
  },
})
