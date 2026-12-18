const config = require("../config")
const dialog = require("./dialog")

const cloud = config.transport === "cloud" && config.cloudEnv && config.cloudService
const baseUrl = cloud ? "" : String(config.baseUrl || "").trim().replace(/\/$/, "")

let loginTask = null
let cloudReady = false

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

function bodyOf(res) {
  const data = res && res.data
  if (typeof data !== "string") return data
  try {
    return JSON.parse(data)
  } catch (error) {
    return data
  }
}

function ensureCloud() {
  if (cloudReady) return
  if (!wx.cloud || !wx.cloud.callContainer) throw new Error("请用已绑定云托管的小程序打开项目")
  wx.cloud.init({ env: config.cloudEnv })
  cloudReady = true
}

function queryPath(path, data) {
  const base = path.startsWith("/") ? path : `/${path}`
  if (!data || typeof data !== "object") return base
  const parts = Object.keys(data)
    .filter((key) => data[key] !== undefined && data[key] !== null && data[key] !== "")
    .map((key) => `${encodeURIComponent(key)}=${encodeURIComponent(data[key])}`)
  if (!parts.length) return base
  return base + (base.includes("?") ? "&" : "?") + parts.join("&")
}

function cloudFailure(cause, method, path) {
  const source = cause || {}
  const detail = typeof cause === "string" ? cause : (source.errMsg || source.message || "")
  const code = source.errCode
  const callID = source.callID || source.requestID || source.requestId || ""
  // Log routing metadata only: login codes, tokens and request bodies stay private.
  console.error("[tarot:cloud]", {
    env: config.cloudEnv,
    service: config.cloudService,
    method,
    path: String(path).split("?")[0],
    errCode: code,
    errMsg: detail,
    callID,
  })
  const suffix = code !== undefined && code !== null ? `（错误码 ${code}）` : ""
  const error = new Error(`云托管请求失败${suffix}${detail ? `：${detail}` : "，请重试并查看调试器中的 [tarot:cloud] 日志"}`)
  error.errCode = code
  error.errMsg = detail
  error.callID = callID
  return error
}

function callCloud(method, path, data, token, options) {
  const extra = options || {}
  return new Promise((resolve, reject) => {
    try {
      ensureCloud()
    } catch (error) {
      reject(cloudFailure(error, method, path))
      return
    }
    const header = { "X-WX-SERVICE": config.cloudService }
    if (token) header.Authorization = "Bearer " + token
    if (extra.responseType !== "arraybuffer") header["Content-Type"] = "application/json"
    const payload = {
      config: { env: config.cloudEnv },
      path: method === "GET" ? queryPath(path, data) : (path.startsWith("/") ? path : `/${path}`),
      method,
      header,
      timeout: Math.min(extra.timeout || 15000, 15000),
    }
    if (method !== "GET" && data !== undefined) payload.data = data
    if (extra.responseType) payload.responseType = extra.responseType
    try {
      wx.cloud.callContainer({
        ...payload,
        success: resolve,
        fail(error) {
          reject(cloudFailure(error, method, path))
        },
      })
    } catch (error) {
      reject(cloudFailure(error, method, path))
    }
  })
}

function callLan(method, path, data, token, options) {
  const extra = options || {}
  return new Promise((resolve, reject) => {
    wx.request({
      url: baseUrl + (method === "GET" ? queryPath(path, data) : path),
      method,
      data: method === "GET" ? undefined : data,
      timeout: extra.timeout || 30000,
      responseType: extra.responseType || "text",
      header: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      success: resolve,
      fail() {
        reject(new Error("无法连接服务器。请先启动后端，并在开发者工具中关闭域名校验。"))
      },
    })
  })
}

const WAKE_WINDOW_MS = 90000
let wakeUsers = 0

function showWake() {
  wakeUsers += 1
  if (wakeUsers === 1) wx.showLoading({ title: "正在唤醒", mask: true })
}

function hideWake() {
  wakeUsers = Math.max(0, wakeUsers - 1)
  if (wakeUsers === 0) wx.hideLoading()
}

function wakeResponse(res) {
  if (!res || res.statusCode !== 503) return false
  const detail = messageOf(bodyOf(res))
  return detail === "服务正在初始化，请稍后重试" || detail === "缓存连接暂时不可用，请稍后再试"
}

function wakeFailure(error) {
  return !!(cloud && error && String(error.errCode) === "102002")
}

function wakePause(res) {
  const header = (res && res.header) || {}
  const seconds = Number(header["Retry-After"] || header["retry-after"])
  if (!Number.isFinite(seconds) || seconds <= 0) return 2000
  return Math.min(seconds * 1000, 5000)
}

function transport(method, path, data, token, options) {
  const started = Date.now()
  let shown = false
  function finish() {
    if (!shown) return
    shown = false
    hideWake()
  }
  function run() {
    const call = cloud
      ? callCloud(method, path, data, token, options)
      : callLan(method, path, data, token, options)
    return call.then((res) => {
      if (wakeResponse(res) && Date.now() - started < WAKE_WINDOW_MS) {
        if (!shown) {
          shown = true
          showWake()
        }
        return wait(wakePause(res)).then(run)
      }
      finish()
      return res
    }, (error) => {
      if (wakeFailure(error) && Date.now() - started < WAKE_WINDOW_MS) {
        if (!shown) {
          shown = true
          showWake()
        }
        return wait(2000).then(run)
      }
      finish()
      return Promise.reject(error)
    })
  }
  return run()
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
        transport("POST", "/auth/wechat", { code: res.code }, "", { timeout: 20000 }).then((loginRes) => {
          const body = bodyOf(loginRes)
          const token = body && body.access_token
          if (loginRes.statusCode >= 200 && loginRes.statusCode < 300 && token) {
            wx.setStorageSync("access_token", token)
            resolve(token)
            return
          }
          loginTask = null
          reject(new Error(messageOf(body)))
        }, (error) => {
          loginTask = null
          reject(error)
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
  return transport(method, url, data, token).then((res) => {
    const body = bodyOf(res)
    if (res.statusCode === 401 && !retry) {
      wx.removeStorageSync("access_token")
      loginTask = null
      return login().then((next) => send(method, url, data, next, true))
    }
    if (res.statusCode >= 200 && res.statusCode < 300) return body
    throw new Error(messageOf(body))
  })
}

function request(method, url, data) {
  const stored = wx.getStorageSync("access_token")
  if (stored) return send(method, url, data, stored, false)
  return login().then((token) => send(method, url, data, token, false))
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function jobOf(url) {
  if (url === "/spreads/recommend") return { operation: "recommend" }
  if (url === "/readings") return { operation: "reading" }
  const resume = String(url).match(/^\/spreads\/recommend\/([^/]+)\/resume$/)
  if (resume) return { operation: "resume", resource_id: resume[1] }
  const follow = String(url).match(/^\/sessions\/([^/]+)\/followups$/)
  if (follow) return { operation: "followup", resource_id: follow[1] }
  return null
}

function poll(jobId) {
  const deadline = Date.now() + 230000
  function tick() {
    if (Date.now() >= deadline) return Promise.reject(new Error("等待结果超时，请稍后查看历史记录"))
    return wait(1000).then(() => request("GET", `/client-jobs/${jobId}`)).then((state) => {
      if (state.status === "done") return state.result
      if (state.status === "error") throw new Error(typeof state.detail === "string" ? state.detail : "请求失败，请重试")
      return tick()
    })
  }
  return tick()
}

function post(url, data) {
  const job = jobOf(url)
  if (!job) return request("POST", url, data || {})
  const body = { operation: job.operation, payload: data || {} }
  if (job.resource_id) body.resource_id = job.resource_id
  return request("POST", "/client-jobs", body).then((created) => poll(created.job_id))
}

function followStream(sessionId, payload, onEvent) {
  let stopped = false
  const done = request("POST", "/client-jobs", {
    operation: "followup",
    resource_id: sessionId,
    payload: payload || {},
  }).then((created) => {
    let seen = ""
    let resets = 0
    const deadline = Date.now() + 230000
    function tick() {
      if (stopped) return Promise.reject(new Error("已取消"))
      if (Date.now() >= deadline) return Promise.reject(new Error("等待结果超时，请稍后查看历史记录"))
      return request("GET", `/client-jobs/${created.job_id}`).then((state) => {
        if (stopped) return Promise.reject(new Error("已取消"))
        const reset = state.reset || 0
        if (reset !== resets) {
          resets = reset
          seen = ""
          onEvent({ type: "text", text: "" })
        }
        const text = state.status === "done"
          ? ((state.result && state.result.content) || "")
          : (state.partial || "")
        if (text !== seen) {
          seen = text
          onEvent({ type: "text", text })
        }
        if (state.status === "done") return state.result
        if (state.status === "error") throw new Error(typeof state.detail === "string" ? state.detail : "请求失败，请重试")
        return wait(300).then(tick)
      })
    }
    return tick()
  })
  return {
    done,
    cancel() {
      stopped = true
    },
  }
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
  const clean = String(path).trim()
  if (/^https?:\/\//.test(clean)) return clean
  const full = clean.startsWith("/") ? clean : `/${clean}`
  if (cloud) return `cloud:${full}`
  return baseUrl + full
}

function binary(path) {
  return transport("GET", path, undefined, "", { responseType: "arraybuffer", timeout: 60000 }).then((res) => {
    const header = res.header || {}
    const contentType = header["Content-Type"] || header["content-type"] || ""
    if (res.statusCode >= 200 && res.statusCode < 300 && res.data) return { data: res.data, contentType }
    throw new Error("图片读取失败")
  })
}

module.exports = {
  baseUrl,
  cloud,
  login,
  get: (url, data) => request("GET", url, data),
  post,
  followStream,
  fail,
  media,
  binary,
}
