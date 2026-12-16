import api from "./api"

const PATH = "/music/hypnotic-piano.mp3"
let audio = null
let opening = null
let enabled = true

function onPhone() {
  try {
    const info = uni.getDeviceInfo ? uni.getDeviceInfo() : uni.getSystemInfoSync()
    return info.platform !== "devtools"
  } catch (error) {
    return true
  }
}

function canSave() {
  return Boolean(uni.env && uni.env.USER_DATA_PATH && uni.getFileSystemManager)
}

function localPath() {
  return `${uni.env.USER_DATA_PATH}/hypnotic-piano.mp3`
}

function exists(path) {
  const fs = uni.getFileSystemManager()
  return new Promise((resolve) => {
    fs.access({ path, success: () => resolve(true), fail: () => resolve(false) })
  })
}

function write(path, data) {
  const fs = uni.getFileSystemManager()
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
  if (uni.setInnerAudioOption) uni.setInnerAudioOption({ obeyMuteSwitch: false })
  if (audio) {
    play(audio)
    return opening || Promise.resolve()
  }
  if (opening) return opening
  opening = source().then((src) => {
    const player = uni.createInnerAudioContext()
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

export { start, toggle, isOn }
export default {  start, toggle, isOn  }
