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
    drawToken: "",
    shuffled: false,
    shuffling: false,
    busy: false,
    leaving: false,
    deckPose: "",
    note: "",
    leaves: [
      { id: "c0", i: 0 },
      { id: "c1", i: 1 },
      { id: "c2", i: 2 },
      { id: "c3", i: 3 },
      { id: "c4", i: 4 },
      { id: "c5", i: 5 },
      { id: "c6", i: 6 },
      { id: "c7", i: 7 },
      { id: "c8", i: 8 },
      { id: "c9", i: 9 },
    ],
  },
  onLoad() {
    this.bootstrap()
  },
  onUnload() {
    this._left = true
    this.finishShuffle()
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
      sessionId: (ritual.drawId && ritual.drawSessionId) || ritual.sessionId || "",
      drawId: ritual.drawId || "",
      drawToken: ritual.drawToken || "",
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
    if (this._left || this.data.leaving) return
    // Older servers may ignore the flag; keep the explicit shuffle as a fallback.
    this._initialShuffleReady = data.state === "shuffled"
    const ritual = getApp().globalData.ritual || {}
    ritual.drawId = data.draw_id
    ritual.drawToken = data.token || ""
    // A new online session is only persisted after all cards are picked.
    ritual.drawSessionId = data.session_id
    ritual.cut = false
    ritual.significator = null
    ritual.drawSpent = false
    ritual.mode = "online"
    getApp().globalData.ritual = ritual
    this.setData({
      drawId: data.draw_id,
      drawToken: data.token || "",
      sessionId: data.session_id,
      shuffled: false,
    })
  },
  playShuffle() {
    // Keep the original split, staggered riffle and square-up choreography.
    return new Promise((resolve) => {
      this._shuffleDone = resolve
      const steps = [["split", 300], ["riffle", 580], ["square", 260], ["", 40]]
      const run = (index) => {
        if (this._left || this._shuffleDone !== resolve) return
        const [deckPose, duration] = steps[index]
        this.setData({ deckPose }, () => {
          if (this._left || this._shuffleDone !== resolve) return
          this._motionTimer = setTimeout(() => {
            if (index + 1 < steps.length) run(index + 1)
            else this.finishShuffle()
          }, duration)
        })
      }
      run(0)
    })
  },
  finishShuffle() {
    if (this._motionTimer) clearTimeout(this._motionTimer)
    const done = this._shuffleDone
    this._shuffleDone = null
    if (!this._left && done) this.setData({ deckPose: "" })
    if (done) done()
  },
  async shuffle() {
    if (this.data.leaving || this._shuffleLock) return
    this._shuffleLock = true
    const motion = this.playShuffle()
    this.setData({ shuffling: true, shuffled: false, note: "正在洗牌，请稍候…" })
    try {
      await this.ensureDraw()
      if (this._initialShuffleReady) {
        this._initialShuffleReady = false
      } else {
        const data = await api.post(`/draws/${this.data.drawId}/shuffle`, { token: this.data.drawToken })
        if (data.token) {
          const ritual = getApp().globalData.ritual || {}
          ritual.drawToken = data.token
          getApp().globalData.ritual = ritual
          this.setData({ drawToken: data.token })
        }
      }
      await motion
      if (!this._left && !this.data.leaving) this.setData({ shuffled: true, note: "洗好了。可以再洗，或切牌" })
    } catch (error) {
      await motion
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
      const data = await api.post(`/draws/${this.data.drawId}/cut`, { token: this.data.drawToken })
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
      ritual.drawToken = data.token || this.data.drawToken
      ritual.drawSessionId = this.data.sessionId
      ritual.cut = true
      ritual.significator = significator
      ritual.mode = "online"
      ritual.drawSpent = false
      getApp().globalData.ritual = ritual
      const pose = significator ? "cutting-sig" : "cutting"
      this.setData({ leaving: true, deckPose: pose, note: "" }, () => {
        this._leaveTimer = setTimeout(() => {
          if (this._left) return
          wx.redirectTo({ url: "/pages/focus/focus" })
        }, significator ? 1460 : 1180)
      })
    } catch (error) {
      api.fail(error.message)
      this.setData({ busy: false })
    }
  },
  enterOffline() {
    if (this.data.leaving || this.data.busy) return
    this.setData({ leaving: true })
    const ritual = getApp().globalData.ritual || {}
    ritual.mode = "offline"
    ritual.cut = false
    ritual.significator = null
    getApp().globalData.ritual = ritual
    wx.redirectTo({ url: "/pages/draw/draw" })
  },
})
