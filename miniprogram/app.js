const api = require("./utils/api")
const { baseUrl } = require("./config")

App({
  globalData: {
    baseUrl,
    ritual: null,
    readingView: null,
  },
  onLaunch() {
    api.login().catch((error) => api.fail(error.message))
  },
})
