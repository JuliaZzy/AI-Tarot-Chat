// Keep the custom brand bar stationary: native push/pop transitions move the
// entire WebView, including fixed elements. Keep our own URL trail and replace
// pages without a native slide; content retains its own entry/exit animations.
const trail = []

function currentUrl() {
  const pages = getCurrentPages()
  const page = pages[pages.length - 1]
  if (!page || !page.route) return ""
  const query = Object.keys(page.options || {}).map((key) =>
    `${encodeURIComponent(key)}=${encodeURIComponent(page.options[key])}`
  ).join("&")
  return "/" + page.route + (query ? "?" + query : "")
}

function open(options) {
  // H5 routes do not animate the native WebView; keep browser/system back there.
  if (typeof window !== "undefined") return uni.navigateTo(options)
  const from = currentUrl()
  uni.redirectTo({
    ...options,
    success(result) {
      if (from) trail.push(from)
      if (options.success) options.success(result)
    },
  })
}

function back(options = {}) {
  if (typeof window !== "undefined") return uni.navigateBack(options)
  const url = trail[trail.length - 1]
  if (!url) {
    uni.navigateBack(options)
    return
  }
  uni.redirectTo({
    url,
    success(result) {
      trail.pop()
      if (options.success) options.success(result)
    },
    fail: options.fail,
  })
}

function reset() {
  trail.length = 0
}

export { open, back, reset }
export default {  open, back, reset  }
