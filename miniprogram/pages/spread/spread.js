const navigation = require("../../utils/navigation")
const api = require("../../utils/api")
const cache = require("../../utils/cache")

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
    const cached = cache.peek("spreads")
    const shown = cached && this.showSpreads(cached, ritual.recommendations || [])
    if (!shown) this.setData({ loadError: "", ready: false })
    try {
      const result = await cache.revalidate("spreads", {
        stamp: "/spreads/revision",
        load: async () => {
          const data = await api.get("/spreads")
          return data.spreads || []
        },
      })
      if (!shown || result.fresh) {
        if (!this.showSpreads(result.body, ritual.recommendations || [])) throw new Error("没有可展示的牌阵")
      }
    } catch (error) {
      if (!shown) this.setData({ loadError: error.message || "牌阵加载失败", ready: false })
    }
  },
  showSpreads(spreads, recommendations) {
    const byId = {}
    ;(spreads || []).forEach((item) => {
      byId[item.id] = item
    })
    const cards = (recommendations || [])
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
    if (!cards.length) return false
    this.setData({ cards, ready: true, motion: "page-enter", loadError: "" })
    return true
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
      drawToken: "",
      cut: false,
      significator: null,
      drawSpent: false,
    }
    navigation.open({ url: "/pages/shuffle/shuffle" })
  },
})
