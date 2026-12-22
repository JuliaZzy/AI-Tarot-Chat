<!-- Generated from miniprogram/pages/history/history; edit the source and run npm run sync. -->
<template>
<view class="page">
  <nav-bar title="旧录" />
  <view class="tab-stage" :style="(tabShift)">
  <view class="stage-main">
  <view v-if="loading" class="empty">
    <ritual-wait label="正在翻开旧录" />
  </view>
  <view v-else-if="!draws.length" class="empty">旧录还是空的。去问卜，轻触牌背开始一次。</view>
  <view v-else class="list">
    <view v-for="(item, index) in draws" :key="item.id" class="record" hover-class="pressed" :data-id="(item.id)" @tap="open">
      <text class="question">“{{item.question}}”</text>
      <text class="brief">{{item.when}} · {{item.spread_name}} · {{item.brief}}</text>
    </view>
  </view>
  </view>
  </view>
  <tab-bar current="archive" />
  <ritual-wait v-if="waitLabel" cover :label="(waitLabel)" />
  <veil />
</view>

</template>
<script>
import { definePage } from '../../platform/legacy'
import C0 from '../../components/nav-bar/nav-bar.vue'
import C1 from '../../components/tab-bar/tab-bar.vue'
import C2 from '../../components/ritual-wait/ritual-wait.vue'
import C3 from '../../components/veil/veil.vue'
import navigation from "../../utils/navigation"
import api from "../../utils/api"
import deck from "../../utils/deck"
import tabSlide from "../../utils/tab-slide"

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
  const token = String(uni.getStorageSync("access_token") || "")
  return `history:${name}:${token.slice(-16)}`
}

function readJson(key) {
  const value = uni.getStorageSync(key)
  if (!value || typeof value !== "object") return null
  return value
}

function remember(key, value) {
  try {
    uni.setStorageSync(key, value)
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

const definition = definePage({
  data: pageData,
  onLoad() {
    tabSlide.prepare(this)
  },
  onShow() {
    this.load(false)
  },
  onPullDownRefresh() {
    this.load(true).finally(() => uni.stopPullDownRefresh())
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

definition.components = { "nav-bar": C0, "tab-bar": C1, "ritual-wait": C2, "veil": C3 }
export default definition
</script>
<style scoped>
.page {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.tab-stage {
  position: relative;
  z-index: 0;
  flex: 1 0 auto;
  width: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding: 0 0 calc(156rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
  background: #0f1413;
}

.stage-main {
  padding: 12rpx 40rpx 0;
  box-sizing: border-box;
}

.empty {
  margin-top: 120rpx;
  color: #8b9290;
  text-align: center;
  line-height: 44rpx;
}

.record {
  background: #181d1c;
  border: 1px solid rgba(65, 72, 70, 0.85);
  border-radius: 8rpx;
  padding: 20rpx 22rpx;
  margin-bottom: 16rpx;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.brief {
  color: #8b9290;
  font-size: 22rpx;
  line-height: 32rpx;
}

.question,
.brief {
  overflow: hidden;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.brief {
  -webkit-line-clamp: 1;
}

.question {
  font-size: 28rpx;
  line-height: 40rpx;
}

</style>
