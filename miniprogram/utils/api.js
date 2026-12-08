const { baseUrl } = require("../config")
const dialog = require("./dialog")

let loginTask = null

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

function login() {
  if (loginTask) return loginTask
  loginTask = new Promise((resolve, reject) => {
    wx.login({
      success(res) {
        if (!res.code) {
          loginTask = null
          reject(new Error("微信登录失败"))
          return
        }
        wx.request({
          url: baseUrl + "/auth/wechat",
          method: "POST",
          data: { code: res.code },
          header: { "Content-Type": "application/json" },
          timeout: 20000,
          success(loginRes) {
            const token = loginRes.data && loginRes.data.access_token
            if (loginRes.statusCode >= 200 && loginRes.statusCode < 300 && token) {
              wx.setStorageSync("access_token", token)
              resolve(token)
              return
            }
            loginTask = null
            reject(new Error(messageOf(loginRes.data)))
          },
          fail() {
            loginTask = null
            reject(new Error("无法连接服务器。请先启动后端，并在开发者工具中关闭域名校验。"))
          },
        })
      },
      fail() {
        loginTask = null
        reject(new Error("微信登录失败"))
      },
    })
  })
  return loginTask
}

function send(method, url, data, token, retry) {
  return new Promise((resolve, reject) => {
    wx.request({
      url: baseUrl + url,
      method,
      data,
      timeout: 180000,
      header: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + token,
      },
      success(res) {
        if (res.statusCode === 401 && !retry) {
          wx.removeStorageSync("access_token")
          loginTask = null
          login().then((next) => send(method, url, data, next, true)).then(resolve, reject)
          return
        }
        if (res.statusCode >= 200 && res.statusCode < 300) resolve(res.data)
        else reject(new Error(messageOf(res.data)))
      },
      fail() {
        reject(new Error("无法连接服务器。请先启动后端，并在开发者工具中关闭域名校验。"))
      },
    })
  })
}

function request(method, url, data) {
  const stored = wx.getStorageSync("access_token")
  if (stored) return send(method, url, data, stored, false)
  return login().then((token) => send(method, url, data, token, false))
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
  login,
  get: (url, data) => request("GET", url, data),
  post: (url, data) => request("POST", url, data || {}),
  fail,
  media,
}
