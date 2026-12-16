const api = require("./utils/api")
const { baseUrl, transport, cloudEnv } = require("./config")
const music = require("./utils/music")
const sealFont = require("./utils/seal-font")

App({
  globalData: {
    baseUrl,
    ritual: null,
    readingView: null,
  },
  onLaunch() {
    if (transport === "cloud" && wx.cloud) wx.cloud.init({ env: cloudEnv })
    wx.loadFontFace({
      global: true,
      family: sealFont.family,
      source: sealFont.source,
      scopes: ["webview"],
    })
    api.login().catch((error) => api.fail(error.message))
    music.start()
  },
  onShow() {
    music.start()
  },
})
