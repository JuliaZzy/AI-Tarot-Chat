const api = require("../../utils/api")
const cache = require("../../utils/cache")
const deck = require("../../utils/deck")

const GROUPS = [
  ["major", "大阿尔卡纳"],
  ["wands", "权杖"],
  ["cups", "圣杯"],
  ["swords", "宝剑"],
  ["pentacles", "星币"],
]

function groupCards(cards) {
  const buckets = {}
  cards.forEach((card) => {
    const key = card.arcana === "major" ? "major" : card.suit
    if (!buckets[key]) buckets[key] = []
    buckets[key].push(card)
  })
  return GROUPS.filter(([id]) => buckets[id] && buckets[id].length).map(([id, title]) => ({
    id,
    title,
    cards: buckets[id],
  }))
}

Page({
  data: {
    ready: false,
    loadError: "",
    motion: "",
    name: "",
    nameEn: "",
    count: 0,
    groups: [],
    locked: true,
    using: false,
  },
  onLoad(query) {
    this.deckId = (query && query.id) || ""
    this.setData({ motion: "page-enter" })
    this.load()
  },
  showDeck(data) {
    const cards = ((data && data.cards) || []).map((card) => ({
      ...card,
      src: api.media(`/decks/${this.deckId}/cards/${card.id}`),
    }))
    this.setData({
      ready: true,
      loadError: "",
      name: data.name || "",
      nameEn: data.name_en || "",
      count: cards.length,
      locked: deck.isLocked(this.deckId, cards.length),
      groups: groupCards(cards),
      using: deck.current() === this.deckId,
    })
  },
  async load() {
    if (!this.deckId) {
      this.setData({ ready: true, loadError: "没有找到这套牌" })
      return
    }
    const deckId = this.deckId
    const cached = cache.peek(`deck:${deckId}`)
    if (cached) this.showDeck(cached)
    else this.setData({ loadError: "", ready: false })
    try {
      const result = await cache.revalidate(`deck:${deckId}`, {
        stamp: "/decks/revision",
        revision: (stamp) => (stamp && stamp.decks && stamp.decks[deckId]) || "",
        load: () => api.get(`/decks/${deckId}`),
      })
      if (!cached || result.fresh) this.showDeck(result.body)
    } catch (error) {
      if (!cached) this.setData({ ready: true, loadError: error.message || "牌面暂时打不开" })
    }
  },
  choose() {
    if (!this.deckId || this.data.using || this.data.locked) return
    if (!deck.choose(this.deckId, this.data.count)) return
    this.setData({ using: true })
  },
})
