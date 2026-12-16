const api = require("../../utils/api")
const deck = require("../../utils/deck")

function formatTime(iso) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ""
  const pad = (value) => String(value).padStart(2, "0")
  return `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())}`
}

Page({
  data: {
    loading: true,
    facts: [],
    episodes: [],
    decks: [],
    deckId: deck.current(),
  },
  onShow() {
    this.setData({ deckId: deck.current() })
    this.loadDecks()
    this.load()
  },
  async loadDecks() {
    try {
      const data = await api.get("/decks")
      const decks = (data.decks || []).map((item) => ({
        id: item.id,
        name: item.name,
        nameEn: item.name_en,
        cards: item.cards,
        preview: api.media(`/decks/${item.id}/cards/${item.preview}`),
      }))
      const known = decks.some((item) => item.id === deck.current())
      if (!known && decks[0]) deck.choose(decks[0].id)
      this.setData({ decks, deckId: deck.current() })
    } catch (error) {
      api.fail(error.message)
    }
  },
  chooseDeck(e) {
    const id = e.currentTarget.dataset.id
    if (!id || id === this.data.deckId) return
    deck.choose(id)
    this.setData({ deckId: id })
  },
  openDeck(e) {
    const id = e.currentTarget.dataset.id
    if (!id) return
    wx.navigateTo({ url: `/pages/deck/deck?id=${id}` })
  },
  async load() {
    this.setData({ loading: true })
    try {
      const data = await api.get("/memory")
      this.setData({
        loading: false,
        facts: data.facts || [],
        episodes: (data.episodes || []).map((item) => ({
          ...item,
          when: formatTime(item.created_at),
        })),
      })
    } catch (error) {
      this.setData({ loading: false, facts: [], episodes: [] })
      api.fail(error.message)
    }
  },
})
