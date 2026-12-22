const navigation = require("../../utils/navigation")
const api = require("../../utils/api")
const deck = require("../../utils/deck")
const tabSlide = require("../../utils/tab-slide")

function formatTime(iso) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ""
  const pad = (value) => String(value).padStart(2, "0")
  return `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function side(orientation) {
  return orientation === "reversed" ? "逆位" : "正位"
}

function readingCards(cards, significator) {
  const mapped = (cards || []).map((card, index) => ({
    index: String(index + 1).padStart(2, "0"),
    position: card.position,
    name: card.name,
    orientation: card.orientation,
    side: side(card.orientation),
    card_id: card.card_id,
    hint: card.hint || "",
  }))
  if (!significator) return mapped
  return [
    {
      index: "01",
      position: "指示牌",
      name: significator.name,
      orientation: significator.orientation,
      side: side(significator.orientation),
      card_id: significator.card_id,
      hint: "切牌后取出的第 1 张，作为这次的主题",
    },
    ...mapped.map((card, index) => ({ ...card, index: String(index + 2).padStart(2, "0") })),
  ]
}

function ownerKey(name) {
  const token = String(wx.getStorageSync("access_token") || "")
  return `history:${name}:${token.slice(-16)}`
}

function readJson(key) {
  const value = wx.getStorageSync(key)
  if (!value || typeof value !== "object") return null
  return value
}

function remember(key, value) {
  try {
    wx.setStorageSync(key, value)
  } catch (error) {
    // A full local store still leaves this visit on screen.
  }
}

function presentDraws(rows) {
  return (rows || []).map((item) => ({
    ...item,
    when: formatTime(item.created_at),
    how: item.method === "manual" ? "线下录入" : "线上抽牌",
    brief: (item.cards || []).map((card) => `${card.name} ${side(card.orientation)}`).join(" · "),
  }))
}

function readingView(detail) {
  return {
    question: detail.question,
    spreadName: detail.spread_name,
    sessionId: detail.session_id,
    drawId: detail.id,
    jobId: detail.reading ? "" : detail.job_id || "",
    readingId: detail.reading && detail.reading.id,
    content: (detail.reading && detail.reading.content) || "",
    followups: detail.followups || [],
    cards: readingCards(detail.cards, detail.significator),
  }
}

function cachedReading(key, list) {
  const saved = readJson(key)
  if (!saved || !list || saved.revision !== list.revision) return null
  const view = saved.view
  if (!view || !view.content || !Array.isArray(view.cards)) return null
  if (view.cards.every((card) => card.card_id)) return view

  // Older views stored only the deck-specific URL. Recover IDs even when offline.
  const cards = []
  for (const { image, ...card } of view.cards) {
    if (!card.card_id) {
      const path = String(image || "").split(/[?#]/)[0]
      const match = path.match(/\/decks\/[^/]+\/cards\/([a-z0-9_]+)$/)
      if (!match) return null
      card.card_id = match[1]
    }
    cards.push(card)
  }
  const migrated = { ...view, cards }
  remember(key, { ...saved, view: migrated })
  return migrated
}

function openReading(view) {
  getApp().globalData.readingView = {
    ...view,
    cards: view.cards.map((card) => ({ ...card, image: deck.face(card.card_id) })),
  }
  navigation.open({ url: "/pages/reading/reading" })
}

const pageData = {
  draws: [],
  loading: true,
  waitLabel: "",
  tabShift: "",
}
tabSlide.watch(pageData)

Page({
  data: pageData,
  onLoad() {
    tabSlide.prepare(this)
  },
  onShow() {
    this.load(false)
  },
  onPullDownRefresh() {
    this.load(true).finally(() => wx.stopPullDownRefresh())
  },
  async load(force) {
    const cached = readJson(ownerKey("list"))
    if (cached && cached.draws && !force) this.setData({ draws: cached.draws, loading: false })
    else if (!this.data.draws.length) this.setData({ loading: true })
    const ticket = (this._ticket || 0) + 1
    this._ticket = ticket
    try {
      let revision = ""
      try {
        const stamp = await api.get("/history/revision")
        revision = (stamp && stamp.revision) || ""
      } catch (error) {
        if (cached && !force) {
          this.setData({ loading: false })
          return
        }
      }
      if (this._ticket !== ticket) return
      if (!force && cached && revision && cached.revision === revision) {
        this.setData({ loading: false })
        return
      }
      const data = await api.get("/history/draws", { limit: 100 })
      if (this._ticket !== ticket) return
      const draws = presentDraws(data.draws)
      if (revision) remember(ownerKey("list"), { revision, draws })
      this.setData({ draws, loading: false })
    } catch (error) {
      if (this._ticket !== ticket) return
      this.setData({ loading: false })
      if (!cached || force) api.fail(error.message)
    }
  },
  async open(e) {
    const id = e.currentTarget.dataset.id
    const list = readJson(ownerKey("list"))
    const saved = cachedReading(ownerKey(`detail:${id}`), list)
    if (saved) return openReading(saved)
    this.setData({ waitLabel: "打开记录" })
    try {
      const detail = await api.get(`/history/draws/${id}`)
      const view = readingView(detail)
      if (view.content && list && list.revision) remember(ownerKey(`detail:${id}`), { revision: list.revision, view })
      openReading(view)
    } catch (error) {
      api.fail(error.message)
    } finally {
      this.setData({ waitLabel: "" })
    }
  },
})
