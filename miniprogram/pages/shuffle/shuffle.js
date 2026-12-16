const api = require("../../utils/api")
const deck = require("../../utils/deck")

Page({
  data: {
    ready: false,
    loadError: "",
    motion: "",
    spreadName: "",
    question: "",
    intent: null,
    spreadId: "",
    sessionId: "",
    drawId: "",
    shuffled: false,
    shuffling: false,
    busy: false,
    leaving: false,
    deckPose: "",
    note: "",
  },
  onLoad() {
    this.bootstrap()
  },
  onUnload() {
    this._left = true
    if (this._fanTimer) clearTimeout(this._fanTimer)
    if (this._leaveTimer) clearTimeout(this._leaveTimer)
  },
  bootstrap() {
    const ritual = getApp().globalData.ritual
    if (!ritual || !ritual.question || !ritual.spreadId) {
      wx.reLaunch({ url: "/pages/home/home" })
      return
    }
    this._prepareError = null
    this._initialShuffleReady = false
    this.setData({
      question: ritual.question,
      intent: ritual.intent || null,
      spreadId: ritual.spreadId,
      spreadName: ritual.spreadName || "洗牌",
      sessionId: ritual.sessionId || "",
      drawId: ritual.drawId || "",
      loadError: "",
      ready: true,
      motion: "page-enter",
      note: "",
      shuffled: false,
      leaving: false,
      deckPose: "",
    })
    if (ritual.drawId) {
      this._prepare = null
      return
    }
    this._prepare = this.createDraw().catch((error) => {
      this._prepareError = error
      if (!this._left) this.setData({ loadError: error.message || "洗牌还没准备好" })
    })
  },
  async ensureDraw() {
    if (this.data.drawId) return
    if (this._prepare) await this._prepare
    if (this._prepareError) throw this._prepareError
    if (!this.data.drawId) throw new Error("抽牌还没准备好")
  },
  async createDraw() {
    const payload = {
      question: this.data.question,
      spread_id: this.data.spreadId,
      shuffle: true,
    }
    if (this.data.intent) payload.intent = this.data.intent
    if (this.data.sessionId) payload.session_id = this.data.sessionId
    const data = await api.post("/draws", payload)
    // Older servers may ignore the flag; keep the explicit shuffle as a fallback.
    this._initialShuffleReady = data.state === "shuffled"
    const ritual = getApp().globalData.ritual || {}
    ritual.drawId = data.draw_id
    ritual.sessionId = data.session_id
    ritual.cut = false
    ritual.significator = null
    ritual.drawSpent = false
    ritual.mode = "online"
    getApp().globalData.ritual = ritual
    this.setData({
      drawId: data.draw_id,
      sessionId: data.session_id,
      shuffled: false,
    })
  },
  fanDeck() {
    if (this.data.deckPose === "cutting" || this.data.leaving) return
    if (this._fanTimer) clearTimeout(this._fanTimer)
    const open = () => {
      this.setData({ deckPose: "fanned" })
      this._fanTimer = setTimeout(() => {
        if (this.data.deckPose === "fanned") this.setData({ deckPose: "" })
      }, 720)
    }
    if (this.data.deckPose === "fanned") {
      this.setData({ deckPose: "" })
      this._fanTimer = setTimeout(open, 80)
      return
    }
    open()
  },
  async shuffle() {
    if (this.data.leaving || this._shuffleLock) return
    this.fanDeck()
    this._shuffleLock = true
    this.setData({ shuffling: true, shuffled: false, note: "正在洗牌，请稍候…" })
    try {
      await this.ensureDraw()
      if (this._initialShuffleReady) {
        this._initialShuffleReady = false
      } else {
        await api.post(`/draws/${this.data.drawId}/shuffle`)
      }
      if (!this._left && !this.data.leaving) this.setData({ shuffled: true, note: "洗好了。可以再洗，或切牌" })
    } catch (error) {
      if (!this._left) this.setData({ note: "洗牌未完成，请重试" })
      if (!this.data.loadError) api.fail(error.message)
    } finally {
      this._shuffleLock = false
      if (!this._left) this.setData({ shuffling: false })
    }
  },
  async cut() {
    if (this.data.busy || this.data.shuffling || !this.data.shuffled || this.data.leaving) return
    if (!this.data.drawId) return api.fail("抽牌还没准备好")
    this.setData({ busy: true })
    try {
      const data = await api.post(`/draws/${this.data.drawId}/cut`, {})
      if (this._fanTimer) clearTimeout(this._fanTimer)
      const significator = data.significator
        ? {
            card_id: data.significator.card_id,
            name: data.significator.name,
            orientation: data.significator.orientation,
            image: deck.face(data.significator.card_id),
          }
        : null
      const ritual = getApp().globalData.ritual || {}
      ritual.drawId = this.data.drawId
      ritual.sessionId = this.data.sessionId
      ritual.cut = true
      ritual.significator = significator
      ritual.mode = "online"
      ritual.drawSpent = false
      getApp().globalData.ritual = ritual
      this.setData({ leaving: true, deckPose: "cutting", note: "" })
      this._leaveTimer = setTimeout(() => {
        if (this._left) return
        wx.redirectTo({ url: "/pages/focus/focus" })
      }, 980)
    } catch (error) {
      api.fail(error.message)
      this.setData({ busy: false })
    }
  },
  enterOffline() {
    if (this.data.leaving || this.data.busy) return
    const ritual = getApp().globalData.ritual || {}
    ritual.mode = "offline"
    ritual.cut = false
    ritual.significator = null
    getApp().globalData.ritual = ritual
    wx.redirectTo({ url: "/pages/draw/draw" })
  },
})
