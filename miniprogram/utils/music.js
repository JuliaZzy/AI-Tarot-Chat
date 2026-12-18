const api = require("./api")

const PATH = "/music/hypnotic-piano.mp3"
let audio = null
let opening = null
let enabled = true
let playing = false
let starting = false
let armed = false

function onPhone() {
  try {
    const info = wx.getDeviceInfo ? wx.getDeviceInfo() : wx.getSystemInfoSync()
    return info.platform !== "devtools"
  } catch (error) {
    return true
  }
}

function canSave() {
  return Boolean(wx.env && wx.env.USER_DATA_PATH && wx.getFileSystemManager)
}

function localPath() {
  return `${wx.env.USER_DATA_PATH}/hypnotic-piano.mp3`
}

function exists(path) {
  const fs = wx.getFileSystemManager()
  return new Promise((resolve) => {
    fs.access({ path, success: () => resolve(true), fail: () => resolve(false) })
  })
}

function write(path, data) {
  const fs = wx.getFileSystemManager()
  return new Promise((resolve, reject) => {
    fs.writeFile({ filePath: path, data, success: () => resolve(path), fail: reject })
  })
}

function source() {
  const remote = api.media(PATH)
  const download = remote.startsWith("cloud:") || onPhone()
  if (!download || !canSave()) {
    if (remote.startsWith("cloud:")) return Promise.reject(new Error("音乐读取失败"))
    return remote
  }
  const path = localPath()
  return exists(path).then((ready) => {
    if (ready) return path
    const requestPath = remote.startsWith("cloud:") ? remote.slice("cloud:".length) : PATH
    return api.binary(requestPath).then((file) => write(path, file.data))
  })
}

function play(player) {
  if (!player || !enabled || playing || starting) return
  starting = true
  try {
    player.play()
  } catch (error) {
  } finally {
    starting = false
  }
}

function attach(player) {
  const mine = () => audio === player
  player.onPlay(() => { if (mine()) playing = true })
  player.onPause(() => { if (mine()) playing = false })
  player.onStop(() => { if (mine()) playing = false })
  player.onEnded(() => { if (mine()) playing = false })
  player.onCanplay(() => { if (mine()) play(player) })
  player.onError(() => {
    if (!mine()) return
    audio = null
    playing = false
    opening = null
  })
}

function open(src) {
  const player = wx.createInnerAudioContext()
  attach(player)
  player.loop = true
  player.obeyMuteSwitch = false
  player.autoplay = false
  player.src = src
  audio = player
  play(player)
}

function armGesture() {
  if (armed || typeof document === "undefined") return
  armed = true
  const kick = () => { if (enabled && !playing) play(audio) }
  document.addEventListener("click", kick, false)
}

function isOn() {
  return enabled
}

function start() {
  if (!enabled) return Promise.resolve()
  if (wx.setInnerAudioOption) wx.setInnerAudioOption({ obeyMuteSwitch: false })
  armGesture()
  if (audio) {
    play(audio)
    return Promise.resolve()
  }
  if (opening) return opening
  const src = source()
  if (typeof src === "string") {
    open(src)
    return Promise.resolve()
  }
  opening = src.then((value) => {
    if (!audio) open(value)
    else if (enabled) play(audio)
  }).catch(() => {
    opening = null
  })
  return opening
}

function toggle() {
  if (enabled && !playing) {
    start()
    return true
  }
  enabled = !enabled
  if (!enabled) {
    playing = false
    if (audio) audio.pause()
    return false
  }
  start()
  return true
}

module.exports = { start, toggle, isOn }
