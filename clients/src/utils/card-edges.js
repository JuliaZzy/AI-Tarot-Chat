import { COLORS, LEGACY } from "./card-edge-colors"

function edgeFill(src) {
  let path
  try {
    path = decodeURIComponent(String(src || "").split(/[?#]/)[0])
  } catch (error) {
    return ""
  }
  const deck = path.match(/\/decks\/([^/]+)\/cards\/([^/]+)$/)
  const old = path.match(/\/cards\/([^/]+)$/)
  const key = deck ? `${deck[1]}/${deck[2]}` : old && LEGACY[old[1]]
  const colors = COLORS[key]
  if (!colors) return ""
  const direction = colors[2] ? "bottom" : "right"
  return `background:linear-gradient(to ${direction},${colors[0]} 50%,${colors[1]} 50%);`
}

export { edgeFill }
export default {  edgeFill  }
