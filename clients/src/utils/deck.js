import api from "./api"

const STORAGE = "deckId"
const DEFAULT_DECK = "rider-waite"

function current() {
  const stored = uni.getStorageSync(STORAGE)
  if (!stored || stored === "tarot-json") {
    if (stored === "tarot-json") uni.setStorageSync(STORAGE, DEFAULT_DECK)
    return DEFAULT_DECK
  }
  return stored
}

function choose(id) {
  uni.setStorageSync(STORAGE, id || DEFAULT_DECK)
}

function face(cardId) {
  if (!cardId) return ""
  return api.media(`/decks/${current()}/cards/${cardId}`)
}

export { STORAGE, DEFAULT_DECK, current, choose, face }
export default {  STORAGE, DEFAULT_DECK, current, choose, face  }
