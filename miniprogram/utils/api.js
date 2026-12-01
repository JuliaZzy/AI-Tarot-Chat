const { baseUrl } = require("../config")
const dialog = require("./dialog")

function messageOf(data) {
  if (!data) return "请求失败"
  const detail = data.detail
  if (typeof detail === "string") return detail
  if (Array.isArray(detail)) {
    const text = detail.map((item) => item.msg || item.message || "").filter(Boolean).join("；")
    return text || "输入不合法"
  }
  return "请求失败"
}

function request(method, url, data) {
  return new Promise((resolve, reject) => {
    wx.request({
      url: baseUrl + url,
      method,
      data,
      timeout: 180000,
      header: { "Content-Type": "application/json" },
      success(res) {
        if (res.statusCode >= 200 && res.statusCode < 300) resolve(res.data)
        else reject(new Error(messageOf(res.data)))
      },
      fail() {
        reject(new Error("无法连接服务器。请先启动后端，并在开发者工具中关闭域名校验。"))
      },
    })
  })
}

function fail(message) {
  const text = message || "出错了"
  if (text.length > 18) {
    dialog.present({ title: "提示", content: text })
    return
  }
  wx.showToast({ title: text, icon: "none", duration: 2500 })
}

function media(path) {
  if (!path) return ""
  if (/^https?:\/\//.test(path)) return path
  return baseUrl + path
}

module.exports = {
  baseUrl,
  get: (url, data) => request("GET", url, data),
  post: (url, data) => request("POST", url, data || {}),
  fail,
  media,
}
