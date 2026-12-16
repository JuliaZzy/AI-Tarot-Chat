const api = require("./api")

const PATH = "/music/hypnotic-piano.mp3"
let audio = null
let opening = null
let enabled = true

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
    return remote.startsWith("cloud:") ? Promise.reject(new Error("音乐读取失败")) : Promise.resolve(remote)
  }
  const path = localPath()
  return exists(path).then((ready) => {
    if (ready) return path
    const requestPath = remote.startsWith("cloud:") ? remote.slice("cloud:".length) : PATH
    return api.binary(requestPath).then((file) => write(path, file.data))
  })
}

function play(player) {
  if (!player || player.paused === false) return
  player.play()
}

function isOn() {
  return enabled
}

function start() {
  if (!enabled) return Promise.resolve()
  if (wx.setInnerAudioOption) wx.setInnerAudioOption({ obeyMuteSwitch: false })
  if (audio) {
    play(audio)
    return opening || Promise.resolve()
  }
  if (opening) return opening
  opening = source().then((src) => {
    const player = wx.createInnerAudioContext()
    player.src = src
    player.loop = true
    player.obeyMuteSwitch = false
    player.autoplay = false
    audio = player
    player.onError(() => {
      if (audio === player) audio = null
      opening = null
    })
    if (enabled) play(player)
  }).catch(() => {
    opening = null
  })
  return opening
}

function toggle() {
  enabled = !enabled
  if (!enabled) {
    if (audio) audio.pause()
    return false
  }
  start()
  return true
}

module.exports = { start, toggle, isOn }
