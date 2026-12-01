const ready = {}
const pending = {}
const queue = []
let active = 0
const LIMIT = 3

function remote(url) {
  return /^https?:\/\//.test(url || "")
}

function onPhone() {
  try {
    const info = wx.getDeviceInfo ? wx.getDeviceInfo() : wx.getSystemInfoSync()
    return info.platform !== "devtools"
  } catch (error) {
    return true
  }
}

function fileName(url) {
  const clean = String(url).split("?")[0]
  const name = clean.slice(clean.lastIndexOf("/") + 1)
  return name.replace(/[^A-Za-z0-9._-]/g, "_") || "card.png"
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
  return new Promise((resolve, reject) => {
    wx.request({
      url,
      responseType: "arraybuffer",
      timeout: 180000,
      success(res) {
        if (res.statusCode >= 200 && res.statusCode < 300 && res.data) resolve(res.data)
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

function fetchToFile(url) {
  const fs = wx.getFileSystemManager()
  const dir = `${wx.env.USER_DATA_PATH}/cards`
  const path = `${dir}/${fileName(url)}`
  return ensureDir(fs, dir).then(() => access(fs, path)).then((exists) => {
    if (exists) return path
    return schedule(() => download(url).then((data) => write(fs, path, data)))
  })
}

function localize(url) {
  if (!url || !remote(url) || !onPhone()) return Promise.resolve(url || "")
  if (ready[url]) return Promise.resolve(ready[url])
  if (pending[url]) return pending[url]
  pending[url] = fetchToFile(url).then((path) => {
    ready[url] = path
    delete pending[url]
    return path
  }, (error) => {
    delete pending[url]
    throw error
  })
  return pending[url]
}

function cached(url) {
  if (!url || !remote(url) || !onPhone()) return url || ""
  return ready[url] || ""
}

module.exports = { localize, cached }
