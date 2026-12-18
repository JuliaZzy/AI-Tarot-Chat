const ORDER = ["ask", "archive", "self"]
const EASE = "transform 520ms cubic-bezier(0.32, 0.72, 0, 1)"
const SHIFT = {
  right: "background:#0f1413;transform:translate3d(100%,0,0);",
  left: "background:#0f1413;transform:translate3d(-100%,0,0);",
}
const ENTER = "background:#0f1413;transform:translate3d(0,0,0);transition:" + EASE + ";"

const seeds = []
let generation = 0

function watch(data) {
  seeds.push(data)
}

function direction(fromKey, toKey) {
  const from = ORDER.indexOf(fromKey)
  const to = ORDER.indexOf(toKey)
  if (from < 0 || to < 0 || from === to) return ""
  return to > from ? "right" : "left"
}

function paint(dir) {
  const style = SHIFT[dir] || ""
  seeds.forEach((seed) => {
    seed.tabShift = style
    if (Object.prototype.hasOwnProperty.call(seed, "motion")) seed.motion = style ? "" : "page-enter"
  })
}

function clearSeeds() {
  seeds.forEach((seed) => {
    seed.tabShift = ""
    if (Object.prototype.hasOwnProperty.call(seed, "motion")) seed.motion = "page-enter"
  })
}

function onWeb() {
  return typeof document !== "undefined" && typeof document.querySelector === "function"
}

function ensureClip() {
  if (!onWeb() || document.getElementById("tab-slide-clip")) return
  const style = document.createElement("style")
  style.id = "tab-slide-clip"
  style.textContent = "uni-page-body{overflow-x:clip}"
  document.head.appendChild(style)
}

function dropGhost() {
  generation += 1
  if (!onWeb()) return
  const frame = document.getElementById("tab-slide-ghost")
  if (frame) frame.remove()
}

function scrollOffset(body) {
  const wrapper = body.parentElement
  return (wrapper && wrapper.scrollTop) || body.scrollTop || window.scrollY || 0
}

function capture() {
  if (!onWeb()) return
  dropGhost()
  const body = document.querySelector("uni-page-body")
  if (!body) return
  ensureClip()
  const rect = body.getBoundingClientRect()
  const scroll = scrollOffset(body)
  const frame = document.createElement("div")
  const gen = generation
  frame.id = "tab-slide-ghost"
  frame.dataset.gen = String(gen)
  frame.dataset.scroll = String(scroll)
  frame.style.cssText = [
    "position:fixed",
    "left:" + rect.left + "px",
    "top:0",
    "width:" + rect.width + "px",
    "height:100%",
    "overflow:hidden",
    "z-index:1",
    "pointer-events:none",
  ].join(";")
  const ghost = body.cloneNode(true)
  ghost.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"))
  ghost.querySelectorAll("[style]").forEach((el) => {
    const style = el.getAttribute("style") || ""
    if (style.indexOf("translate3d(100%,0,0)") >= 0 || style.indexOf("translate3d(-100%,0,0)") >= 0 || style.indexOf("cubic-bezier(0.32, 0.72, 0, 1)") >= 0) {
      el.setAttribute("style", "")
    }
  })
  ghost.style.margin = "0"
  ghost.style.maxWidth = "none"
  ghost.style.width = "100%"
  ghost.style.minHeight = "100%"
  ghost.style.background = "#0f1413"
  ghost.style.transform = "translate3d(0," + (-scroll) + "px,0)"
  frame.appendChild(ghost)
  document.body.appendChild(frame)
  setTimeout(() => {
    if (generation !== gen || frame.dataset.played) return
    frame.remove()
  }, 1200)
}

function raisePage() {
  const app = document.querySelector("#app") || document.querySelector("uni-app")
  if (!app) return
  app.style.position = "relative"
  app.style.zIndex = "2"
}

function settlePage() {
  const app = document.querySelector("#app") || document.querySelector("uni-app")
  if (!app) return
  app.style.position = ""
  app.style.zIndex = ""
}

function releaseGhost(gen) {
  if (!onWeb()) return
  const frame = document.getElementById("tab-slide-ghost")
  if (!frame || Number(frame.dataset.gen) !== gen) return
  frame.dataset.played = "1"
  setTimeout(() => {
    if (generation !== gen) return
    frame.remove()
    settlePage()
  }, 580)
}

function routeOf(page) {
  return String((page && (page.route || (page.$page && page.$page.route))) || "").replace(/^\//, "")
}

function nativeOpen(fromKey, toKey, url) {
  const from = ORDER.indexOf(fromKey)
  const to = ORDER.indexOf(toKey)
  const pages = getCurrentPages()
  const target = url.replace(/^\//, "")
  if (to < from) {
    for (let i = pages.length - 2; i >= 0; i -= 1) {
      if (routeOf(pages[i]) === target) {
        clearSeeds()
        getApp().globalData.tabSlide = ""
        uni.navigateBack({ delta: pages.length - 1 - i })
        return
      }
    }
    paint("left")
    getApp().globalData.tabSlide = "left"
    uni.redirectTo({
      url,
      fail() {
        uni.reLaunch({ url })
      },
    })
    return
  }
  clearSeeds()
  getApp().globalData.tabSlide = ""
  uni.navigateTo({
    url,
    fail() {
      paint("right")
      getApp().globalData.tabSlide = "right"
      uni.reLaunch({ url })
    },
  })
}

function open(fromKey, toKey, url) {
  const dir = direction(fromKey, toKey)
  if (!dir || !url) return
  const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches
  if (!onWeb()) {
    if (reduced) {
      clearSeeds()
      getApp().globalData.tabSlide = ""
      uni.reLaunch({ url })
      return
    }
    nativeOpen(fromKey, toKey, url)
    return
  }
  if (reduced) {
    dropGhost()
    clearSeeds()
    getApp().globalData.tabSlide = ""
    uni.reLaunch({ url })
    return
  }
  paint(dir)
  getApp().globalData.tabSlide = dir
  capture()
  uni.reLaunch({
    url,
    fail() {
      dropGhost()
      clearSeeds()
      getApp().globalData.tabSlide = ""
    },
  })
}

function afterPaint(fn) {
  if (typeof requestAnimationFrame === "function") {
    requestAnimationFrame(() => requestAnimationFrame(fn))
    return
  }
  setTimeout(() => setTimeout(fn, 32), 32)
}

function prepare(page) {
  const dir = (getApp().globalData && getApp().globalData.tabSlide) || ""
  getApp().globalData.tabSlide = ""
  clearSeeds()
  if (!dir) return
  if (!page.data || page.data.tabShift !== SHIFT[dir]) page.setData({ tabShift: SHIFT[dir] })
  const gen = generation
  afterPaint(() => {
    raisePage()
    if (onWeb()) {
      const el = document.querySelector(".tab-stage")
      if (el) void el.getBoundingClientRect()
    }
    page.setData({ tabShift: ENTER })
    releaseGhost(gen)
    setTimeout(() => {
      page.setData({ tabShift: "" })
      settlePage()
    }, 580)
  })
}

export { watch, open, prepare }
export default {  watch, open, prepare  }
