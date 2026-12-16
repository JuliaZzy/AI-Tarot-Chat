function host() {
  const app = getApp()
  return app && app.globalData ? app.globalData.veil : null
}

function native(options) {
  uni.showModal({
    title: options.title || "提示",
    content: options.content || "",
    showCancel: !!options.showCancel,
    confirmText: options.confirmText || "确定",
    cancelText: options.cancelText || "取消",
    confirmColor: "#E9C176",
    success: options.success,
  })
}

function present(options) {
  const current = host()
  if (current) {
    current.present(options)
    return
  }
  const app = getApp()
  if (!app || !app.globalData) {
    native(options)
    return
  }
  app.globalData.veilQueue = options
  setTimeout(() => {
    if (app.globalData.veilQueue !== options) return
    const later = host()
    app.globalData.veilQueue = null
    if (later) later.present(options)
    else native(options)
  }, 60)
}

export { present }
export default {  present  }
