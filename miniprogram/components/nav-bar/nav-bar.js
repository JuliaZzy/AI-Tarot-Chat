Component({
  properties: {
    title: { type: String, value: "" },
    brand: { type: Boolean, value: false },
    showBack: { type: Boolean, value: false },
    showBookmark: { type: Boolean, value: false },
    rightText: { type: String, value: "" },
  },
  data: {
    statusBar: 20,
    spacer: 64,
  },
  lifetimes: {
    attached() {
      const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
      const statusBar = info.statusBarHeight || 20
      this.setData({ statusBar, spacer: statusBar + 44 })
    },
  },
  methods: {
    onBack() {
      if (this._leaving) return
      this.triggerEvent("back")
      const go = () => {
        wx.navigateBack({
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
      setTimeout(go, 180)
    },
    onHistory() {
      this.triggerEvent("history")
    },
    onBookmark() {
      this.triggerEvent("bookmark")
    },
  },
})
