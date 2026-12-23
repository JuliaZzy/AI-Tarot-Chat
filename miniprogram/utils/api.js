const config = require("../config")
const dialog = require("./dialog")
const { streamJob, chunkedRequest } = require("./job-stream")

const cloud = config.transport === "cloud" && config.cloudEnv && config.cloudService
const useCloudPoll = cloud && config.cloudJobTransport !== "sse"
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
    if (extra.range) header.Range = extra.range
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

function callHttp(method, path, data, token, options) {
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

function wakeResponse(res) {
  if (!res || res.statusCode !== 503) return false
  if (res.data instanceof ArrayBuffer) {
    const header = res.header || {}
    return Boolean(header["Retry-After"] || header["retry-after"])
  }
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

async function transport(method, path, data, token, options) {
  const started = Date.now()
  const call = cloud ? callCloud : callHttp
  let attempt = 0
  while (true) {
    let delay, reason
    try {
      const res = await call(method, path, data, token, options)
      if (!wakeResponse(res) || Date.now() - started >= WAKE_WINDOW_MS) return res
      delay = wakePause(res)
      reason = messageOf(bodyOf(res))
    } catch (error) {
      if (!wakeFailure(error) || Date.now() - started >= WAKE_WINDOW_MS) throw error
      delay = 2000
      reason = "cloud_timeout_102002"
    }
    // Keep the existing page animation. Never cover it with a native mask.
    console.warn("[tarot:retry]", { method, path: path.split("?")[0], reason, attempt: ++attempt, delay })
    await wait(delay)
  }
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
  // Keep one id for this submission across cloud timeouts and token refresh.
  if (method === "POST" && url === "/client-jobs") {
    data = { ...data, request_id: Date.now().toString(36) + "-" + Math.random().toString(36).slice(2) }
  }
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

function post(url, data) {
  const job = jobOf(url)
  if (!job) return request("POST", url, data || {})
  const body = { operation: job.operation, payload: data || {} }
  if (job.resource_id) body.resource_id = job.resource_id
  const created = request("POST", "/client-jobs", body)
  return subscribeJob(created, null, null, job.operation).done
}

function subscribeJob(created, onEvent, onSections, operation) {
  return streamJob(created, connectEvents, refreshSession, onEvent, onSections, operation,
    useCloudPoll ? waitForState : null)
}

async function waitForState(jobId, after) {
  // The subscription owns its deadline and retries. Never replay the POST.
  const path = "/client-jobs/" + jobId + "/wait"
  const res = await callCloud("GET", path, { after }, wx.getStorageSync("access_token"))
  return { statusCode: res.statusCode, data: bodyOf(res) }
}

function connectEvents(path, handlers) {
  const url = (cloud ? config.streamBaseUrl : baseUrl) + path
  const token = wx.getStorageSync("access_token")
  return chunkedRequest((options) => wx.request(options), url, {
    Accept: "text/event-stream",
    Authorization: "Bearer " + token,
  }, handlers)
}

function refreshSession() {
  wx.removeStorageSync("access_token")
  loginTask = null
  return login()
}

function readingStream({ drawId, manual, jobId }, onSections) {
  const created = jobId ? Promise.resolve({ job_id: jobId }) : request("POST", "/client-jobs", {
    operation: manual ? "manual_reading" : "reading",
    staged: true, payload: manual || { draw_id: drawId },
  })
  return subscribeJob(created, null, onSections)
}

function followStream(sessionId, payload, onEvent) {
  const created = request("POST", "/client-jobs", {
    operation: "followup",
    resource_id: sessionId,
    payload: payload || {},
  })
  return subscribeJob(created, onEvent)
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

async function binary(path, { chunked = false } = {}) {
  // The MP3 is larger than one cloud response. Only cache a complete file.
  const size = 512 * 1024
  let bytes
  let offset = 0
  while (true) {
    const range = cloud && chunked ? `bytes=${offset}-${offset + size - 1}` : undefined
    const res = await transport("GET", path, undefined, "", { range, responseType: "arraybuffer", timeout: 60000 })
    const header = res.header || {}
    const contentType = header["Content-Type"] || header["content-type"] || ""
    if (res.statusCode === 200 && res.data && offset === 0) return { data: res.data, contentType }
    const part = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(header["Content-Range"] || header["content-range"] || "")
    if (!range || res.statusCode !== 206 || !part || Number(part[1]) !== offset ||
        !res.data || !res.data.byteLength || Number(part[2]) + 1 !== offset + res.data.byteLength) {
      throw new Error(chunked ? "音乐读取失败" : "图片读取失败")
    }
    const total = Number(part[3])
    if (total < offset + res.data.byteLength || res.data.byteLength > size) throw new Error("音乐分段异常")
    if (!bytes) bytes = new Uint8Array(total)
    if (bytes.length !== total) throw new Error("音乐文件已变化")
    bytes.set(new Uint8Array(res.data), offset)
    offset += res.data.byteLength
    if (offset === bytes.length) return { data: bytes.buffer, contentType }
  }
}

module.exports = {
  baseUrl,
  cloud,
  login,
  get: (url, data) => request("GET", url, data),
  post,
  readingStream,
  followStream,
  fail,
  media,
  binary,
}
