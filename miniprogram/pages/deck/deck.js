const api = require("../../utils/api")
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
    using: false,
  },
  onLoad(query) {
    this.deckId = (query && query.id) || ""
    this.setData({ using: deck.current() === this.deckId, motion: "page-enter" })
    this.load()
  },
  async load() {
    if (!this.deckId) {
      this.setData({ ready: true, loadError: "没有找到这套牌" })
      return
    }
    this.setData({ loadError: "", ready: false })
    try {
      const data = await api.get(`/decks/${this.deckId}`)
      const cards = (data.cards || []).map((card) => ({
        ...card,
        src: api.media(`/decks/${this.deckId}/cards/${card.id}`),
      }))
      this.setData({
        ready: true,
        name: data.name || "",
        nameEn: data.name_en || "",
        count: data.count || cards.length,
        groups: groupCards(cards),
        using: deck.current() === this.deckId,
      })
    } catch (error) {
      this.setData({ ready: true, loadError: error.message || "牌面暂时打不开" })
    }
  },
  choose() {
    if (!this.deckId || this.data.using) return
    deck.choose(this.deckId)
    this.setData({ using: true })
  },
})
