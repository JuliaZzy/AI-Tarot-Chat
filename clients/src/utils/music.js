import api from "./api"

const PATH = "/music/hypnotic-piano.mp3"
let audio = null
let opening = null
let enabled = true
let armed = false
let lastToggle = 0
let blockUntil = 0
const players = []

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

function alive(player) {
  return player && !player._dead && enabled && Date.now() >= blockUntil
}

function play(player) {
  if (!alive(player) || player._played) return
  player._played = true
  try {
    player.volume = 1
    player.play()
  } catch (error) {
    player._played = false
  }
}

function silence(player) {
  if (!player || player._dead) return
  player._dead = true
  try { player.loop = false } catch (error) {}
  try { player.volume = 0 } catch (error) {}
  try { player.pause() } catch (error) {}
  try { if (typeof player.stop === "function") player.stop() } catch (error) {}
  try { player.src = "" } catch (error) {}
  try { if (typeof player.destroy === "function") player.destroy() } catch (error) {}
}

function silenceAll() {
  const list = players.splice(0)
  audio = null
  opening = null
  list.forEach(silence)
}

function attach(player) {
  const mine = () => audio === player && !player._dead
  player.onCanplay(() => { if (mine()) play(player) })
  player.onEnded(() => {
    if (!mine()) return
    player._played = false
    play(player)
  })
  player.onError(() => {
    if (audio !== player) return
    audio = null
    opening = null
  })
}

function open(src) {
  if (!enabled || Date.now() < blockUntil) return
  const player = uni.createInnerAudioContext({ useWebAudioImplement: false })
  players.push(player)
  attach(player)
  player.loop = false
  player.obeyMuteSwitch = false
  player.autoplay = false
  player.src = src
  audio = player
  play(player)
}

function armGesture() {
  if (armed || typeof document === "undefined") return
  armed = true
  const kick = () => { if (alive(audio)) play(audio) }
  document.addEventListener("click", kick, false)
}

function isOn() {
  return enabled
}

function start() {
  if (!enabled || Date.now() < blockUntil) return Promise.resolve()
  if (uni.setInnerAudioOption) uni.setInnerAudioOption({ obeyMuteSwitch: false })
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
    opening = null
    if (!enabled || Date.now() < blockUntil) return
    if (!audio) open(value)
    else play(audio)
  }).catch(() => {
    opening = null
  })
  return opening
}

function toggle() {
  const now = Date.now()
  if (now - lastToggle < 400) return enabled
  lastToggle = now
  enabled = !enabled
  if (!enabled) {
    blockUntil = now + 600
    silenceAll()
    return false
  }
  start()
  return true
}

export { start, toggle, isOn }
export default {  start, toggle, isOn  }
