const navigation = require("../../utils/navigation")
const music = require("../../utils/music")

Component({
  properties: {
    title: { type: String, value: "" },
    brand: { type: Boolean, value: false },
    showBack: { type: Boolean, value: false },
    backHome: { type: Boolean, value: false },
    showBookmark: { type: Boolean, value: false },
    rightText: { type: String, value: "" },
    band: { type: String, value: "" },
  },
  data: {
    statusBar: 20,
    markTop: 4,
    markHeight: 32,
    markPad: 16,
    rowGap: 8,
    spacer: 108,
    chromeSpacer: 56,
    padRight: 16,
    musicOn: true,
  },
  lifetimes: {
    attached() {
      const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
      const statusBar = info.statusBarHeight || 20
      const menu = wx.getMenuButtonBoundingClientRect ? wx.getMenuButtonBoundingClientRect() : null
      const width = info.windowWidth || 375
      const side = Math.round(width * 40 / 750)
      let markTop = 4
      let markHeight = 32
      let markPad = side
      const rowGap = 8
      if (menu && menu.height) {
        markTop = Math.max(0, Math.round((menu.top || statusBar) - statusBar))
        markHeight = Math.round(menu.height)
        if (menu.left > 0 && menu.left < width) markPad = Math.max(side, Math.round(width - menu.left + 8))
      }
      const chromeSpacer = statusBar + markTop + markHeight
      this.setData({
        statusBar,
        markTop,
        markHeight,
        markPad,
        rowGap,
        padRight: side,
        chromeSpacer,
        spacer: chromeSpacer + rowGap + 44,
        musicOn: music.isOn(),
      })
    },
  },
  pageLifetimes: {
    show() {
      if (this.data.musicOn !== music.isOn()) this.setData({ musicOn: music.isOn() })
    },
  },
  methods: {
    onBack() {
      if (this._leaving) return
      this.triggerEvent("back")
      const go = () => {
        if (this.properties.backHome) {
          navigation.reset()
          wx.reLaunch({ url: "/pages/home/home" })
          return
        }
        navigation.back({
          fail() {
            wx.reLaunch({ url: "/pages/home/home" })
          },
        })
      }
      const page = getCurrentPages().slice(-1)[0]
      if (!page || !page.data || page.data.motion !== "page-enter") {
        go()
        return
      }
      this._leaving = true
      page.setData({ motion: "page-leave" })
      setTimeout(go, 620)
    },
    onHistory() {
      this.triggerEvent("history")
    },
    onBookmark() {
      this.triggerEvent("bookmark")
    },
    onMusic() {
      this.setData({ musicOn: music.toggle() })
    },
  },
})
