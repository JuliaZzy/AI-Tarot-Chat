const ready = {}
const pending = {}
const queue = []
let active = 0
const LIMIT = 3

function clean(url) {
  return String(url || "").trim()
}

function remote(url) {
  return /^https?:\/\//.test(clean(url))
}

function stored(url) {
  return clean(url).startsWith("cloud:")
}

function needsFile(url) {
  const target = clean(url)
  if (!target) return false
  if (stored(target)) return true
  return remote(target) && onPhone()
}

function onPhone() {
  try {
    const info = wx.getDeviceInfo ? wx.getDeviceInfo() : wx.getSystemInfoSync()
    return info.platform !== "devtools"
  } catch (error) {
    return true
  }
}

function fileName(url, ext) {
  const path = clean(url).split("?")[0]
  const parts = path.split("/").filter(Boolean)
  const tail = parts.slice(-3).join("_").replace(/[^A-Za-z0-9._-]/g, "_") || "card"
  const suffix = `.${ext || "png"}`
  return tail.toLowerCase().endsWith(suffix) ? tail : `${tail}${suffix}`
}

function extensionOf(data, contentType) {
  const type = String(contentType || "").toLowerCase()
  if (type.includes("png")) return "png"
  if (type.includes("jpeg") || type.includes("jpg")) return "jpg"
  if (type.includes("webp")) return "webp"
  if (type.includes("gif")) return "gif"
  const bytes = new Uint8Array(data)
  if (bytes.length >= 4 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "png"
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8) return "jpg"
  if (bytes.length >= 12 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[8] === 0x57 && bytes[9] === 0x45) return "webp"
  if (bytes.length >= 3 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return "gif"
  return "png"
}

function schedule(task) {
  return new Promise((resolve, reject) => {
    queue.push({ task, resolve, reject })
    pump()
  })
}

function pump() {
  while (active < LIMIT && queue.length) {
    const job = queue.shift()
    active += 1
    Promise.resolve()
      .then(job.task)
      .then(job.resolve, job.reject)
      .then(() => {
        active -= 1
        pump()
      }, () => {
        active -= 1
        pump()
      })
  }
}

function access(fs, path) {
  return new Promise((resolve) => {
    fs.access({ path, success: () => resolve(true), fail: () => resolve(false) })
  })
}

function ensureDir(fs, dir) {
  return access(fs, dir).then((exists) => {
    if (exists) return
    return new Promise((resolve, reject) => {
      fs.mkdir({ dirPath: dir, recursive: true, success: resolve, fail: reject })
    })
  })
}

function download(url) {
  if (stored(url)) {
    const api = require("./api")
    return api.binary(clean(url).slice("cloud:".length))
  }
  return new Promise((resolve, reject) => {
    wx.request({
      url,
      responseType: "arraybuffer",
      timeout: 180000,
      success(res) {
        const header = res.header || {}
        const contentType = header["Content-Type"] || header["content-type"] || ""
        if (res.statusCode >= 200 && res.statusCode < 300 && res.data) resolve({ data: res.data, contentType })
        else reject(new Error("图片读取失败"))
      },
      fail() {
        reject(new Error("图片读取失败"))
      },
    })
  })
}

function write(fs, path, data) {
  return new Promise((resolve, reject) => {
    fs.writeFile({ filePath: path, data, success: () => resolve(path), fail: reject })
  })
}

function findSaved(fs, dir, url) {
  const candidates = ["png", "jpg", "webp", "gif"].map((ext) => `${dir}/${fileName(url, ext)}`)
  return candidates.reduce((chain, path) => chain.then((found) => {
    if (found) return found
    return access(fs, path).then((exists) => (exists ? path : ""))
  }), Promise.resolve(""))
}

function fetchToFile(url) {
  const fs = wx.getFileSystemManager()
  const dir = `${wx.env.USER_DATA_PATH}/cards`
  return ensureDir(fs, dir).then(() => findSaved(fs, dir, url)).then((found) => {
    if (found) return found
    return schedule(() => download(url).then((file) => {
      const path = `${dir}/${fileName(url, extensionOf(file.data, file.contentType))}`
      return write(fs, path, file.data)
    }))
  })
}

function localize(url) {
  const target = clean(url)
  if (!needsFile(target)) return Promise.resolve(target)
  if (ready[target]) return Promise.resolve(ready[target])
  if (pending[target]) return pending[target]
  pending[target] = fetchToFile(target).then((path) => {
    ready[target] = path
    delete pending[target]
    return path
  }, (error) => {
    delete pending[target]
    throw error
  })
  return pending[target]
}

function cached(url) {
  const target = clean(url)
  if (!needsFile(target)) return target
  return ready[target] || ""
}

module.exports = { localize, cached }
