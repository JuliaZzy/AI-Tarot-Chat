const navigation = require("../../utils/navigation")
const api = require("../../utils/api")
const cache = require("../../utils/cache")
const deck = require("../../utils/deck")

Page({
  data: {
    decks: [],
    deckId: deck.current(),
  },
  onShow() {
    this.setData({ deckId: deck.current() })
    const decks = cache.peek("decks")
    if (decks && decks.length) this.showDecks(decks)
    this.loadDecks()
  },
  showDecks(rows) {
    const decks = (rows || []).map((item) => ({
      id: item.id,
      name: item.name,
      nameEn: item.name_en,
      cards: item.cards,
      preview: api.media(`/decks/${item.id}/cards/${item.preview}`),
    }))
    const known = decks.some((item) => item.id === deck.current())
    if (!known && decks[0]) deck.choose(decks[0].id)
    this.setData({ decks, deckId: deck.current() })
  },
  async loadDecks() {
    const cached = cache.peek("decks")
    try {
      const result = await cache.revalidate("decks", {
        stamp: "/decks/revision",
        load: async () => {
          const data = await api.get("/decks")
          return data.decks || []
        },
      })
      if (!cached || result.fresh) this.showDecks(result.body)
    } catch (error) {
      if (!cached) api.fail(error.message)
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
    navigation.open({ url: `/pages/deck/deck?id=${id}` })
  },
})
