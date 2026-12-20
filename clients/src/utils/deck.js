import api from "./api"

const STORAGE = "deckId"
const DEFAULT_DECK = "rider-waite"
// Draws and history can load before the deck catalog, including when offline.
const PREVIEW_ONLY = new Set(["visconti-sforza", "oswald-wirth", "etteilla"])

function isLocked(id, count) {
  return PREVIEW_ONLY.has(id) || (count !== undefined && count !== 78)
}

function current(decks = []) {
  const stored = uni.getStorageSync(STORAGE)
  if (!stored) return DEFAULT_DECK
  const listed = decks.find((item) => item.id === stored)
  if (stored === "tarot-json" || (decks.length && !listed) || isLocked(stored, listed && listed.cards)) {
    uni.setStorageSync(STORAGE, DEFAULT_DECK)
    return DEFAULT_DECK
  }
  return stored
}

function choose(id, count) {
  if (isLocked(id, count)) return false
  uni.setStorageSync(STORAGE, id || DEFAULT_DECK)
  return true
}

function face(cardId) {
  if (!cardId) return ""
  return api.media(`/decks/${current()}/cards/${cardId}`)
}

export { STORAGE, DEFAULT_DECK, isLocked, current, choose, face }
export default {  STORAGE, DEFAULT_DECK, isLocked, current, choose, face  }
