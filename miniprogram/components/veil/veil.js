Component({
  data: {
    shown: false,
    closing: false,
    title: "提示",
    content: "",
    confirmText: "确定",
    cancelText: "取消",
    showCancel: false,
  },
  pageLifetimes: {
    show() {
      const app = getApp()
      app.globalData.veil = this
      const queued = app.globalData.veilQueue
      if (queued) {
        app.globalData.veilQueue = null
        this.present(queued)
      }
    },
    hide() {
      const app = getApp()
      if (app.globalData.veil === this) app.globalData.veil = null
    },
  },
  lifetimes: {
    detached() {
      const app = getApp()
      if (app.globalData.veil === this) app.globalData.veil = null
    },
  },
  methods: {
    present(options) {
      this._success = options.success || null
      this.setData({
        shown: true,
        closing: false,
        title: options.title || "提示",
        content: options.content || "",
        confirmText: options.confirmText || "确定",
        cancelText: options.cancelText || "取消",
        showCancel: !!options.showCancel,
      })
    },
    noop() {},
    onDim() {
      this.close(!this.data.showCancel)
    },
    onCancel() {
      this.close(false)
    },
    onConfirm() {
      this.close(true)
    },
    close(confirm) {
      if (!this.data.shown || this.data.closing) return
      this.setData({ closing: true })
      const success = this._success
      this._success = null
      setTimeout(() => {
        this.setData({ shown: false, closing: false })
        if (success) success({ confirm, cancel: !confirm })
      }, 180)
    },
  },
})
