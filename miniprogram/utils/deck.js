const api = require("./api")

const STORAGE = "deckId"
const DEFAULT_DECK = "rider-waite"

function current() {
  const stored = wx.getStorageSync(STORAGE)
  if (!stored || stored === "tarot-json") {
    if (stored === "tarot-json") wx.setStorageSync(STORAGE, DEFAULT_DECK)
    return DEFAULT_DECK
  }
  return stored
}

function choose(id) {
  wx.setStorageSync(STORAGE, id || DEFAULT_DECK)
}

function face(cardId) {
  if (!cardId) return ""
  return api.media(`/decks/${current()}/cards/${cardId}`)
}

module.exports = { STORAGE, DEFAULT_DECK, current, choose, face }
