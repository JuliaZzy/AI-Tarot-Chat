const navigation = require("../../utils/navigation")
const api = require("../../utils/api")
const cache = require("../../utils/cache")
const deck = require("../../utils/deck")
const tabSlide = require("../../utils/tab-slide")

function deckLine(decks, deckId) {
  const current = decks.find((item) => item.id === deckId)
  return current ? `${current.name} · ${current.cards} 张` : "去选用一套"
}

const pageData = {
  decks: [],
  deckId: deck.current(),
  deckLine: "去选用一套",
  factCount: "",
  episodeCount: "",
  tabShift: "",
}
tabSlide.watch(pageData)

Page({
  data: pageData,
  onLoad() {
    tabSlide.prepare(this)
  },
  onShow() {
    const deckId = deck.current()
    this.setData({ deckId, deckLine: deckLine(this.data.decks, deckId) })
    const decks = cache.peek("decks")
    if (decks && decks.length) this.showDecks(decks)
    const memory = cache.peek("memory", true)
    if (memory) this.showMemory(memory)
    this.loadDecks()
    this.load()
  },
  showDecks(rows) {
    const decks = (rows || []).map((item) => ({
      id: item.id,
      name: item.name,
      cards: item.cards,
    }))
    const known = decks.some((item) => item.id === deck.current())
    if (!known && decks[0]) deck.choose(decks[0].id)
    const deckId = deck.current()
    this.setData({ decks, deckId, deckLine: deckLine(decks, deckId) })
  },
  showMemory(memory) {
    this.setData({
      factCount: String((memory.facts || []).length),
      episodeCount: String((memory.episodes || []).length),
    })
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
  async load() {
    try {
      const result = await cache.revalidate("memory", {
        scoped: true,
        stamp: "/memory/revision",
        load: async () => {
          const data = await api.get("/memory")
          return { facts: data.facts || [], episodes: data.episodes || [] }
        },
      })
      this.showMemory(result.body)
    } catch (error) {
      if (!cache.peek("memory", true)) api.fail(error.message)
    }
  },
  openDecks() {
    navigation.open({ url: "/pages/decks/decks" })
  },
  openFacts() {
    navigation.open({ url: "/pages/facts/facts" })
  },
  openEpisodes() {
    navigation.open({ url: "/pages/episodes/episodes" })
  },
})
