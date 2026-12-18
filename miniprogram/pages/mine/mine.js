const api = require("../../utils/api")
const cache = require("../../utils/cache")
const deck = require("../../utils/deck")
const tabSlide = require("../../utils/tab-slide")

function formatTime(iso) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ""
  const pad = (value) => String(value).padStart(2, "0")
  return `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())}`
}

const pageData = {
  loading: true,
  facts: [],
  episodes: [],
  decks: [],
  deckId: deck.current(),
  tabShift: "",
}
tabSlide.watch(pageData)

Page({
  data: pageData,
  onLoad() {
    tabSlide.prepare(this)
  },
  onShow() {
    this.setData({ deckId: deck.current() })
    const decks = cache.peek("decks")
    if (decks && decks.length) this.showDecks(decks)
    const memory = cache.peek("memory", true)
    if (memory) this.setData({ loading: false, facts: memory.facts || [], episodes: memory.episodes || [] })
    else this.setData({ loading: true })
    this.loadDecks()
    this.load()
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
    wx.navigateTo({ url: `/pages/deck/deck?id=${id}` })
  },
  async load() {
    const cached = cache.peek("memory", true)
    if (!cached) this.setData({ loading: true })
    try {
      const result = await cache.revalidate("memory", {
        scoped: true,
        stamp: "/memory/revision",
        load: async () => {
          const data = await api.get("/memory")
          return {
            facts: data.facts || [],
            episodes: (data.episodes || []).map((item) => ({
              ...item,
              when: formatTime(item.created_at),
            })),
          }
        },
      })
      this.setData({
        loading: false,
        facts: result.body.facts || [],
        episodes: result.body.episodes || [],
      })
    } catch (error) {
      this.setData({ loading: false })
      if (!cached) {
        this.setData({ facts: [], episodes: [] })
        api.fail(error.message)
      }
    }
  },
})
