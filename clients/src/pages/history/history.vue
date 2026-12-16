<!-- Generated from miniprogram/pages/history/history; edit the source and run npm run sync. -->
<template>
<view class="page">
  <nav-bar title="旧录" />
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
import api from "../../utils/api"
import deck from "../../utils/deck"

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
    image: deck.face(card.card_id),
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
      image: deck.face(significator.card_id),
      hint: "切牌后取出的第 1 张，作为这次的主题",
    },
    ...mapped.map((card, index) => ({ ...card, index: String(index + 2).padStart(2, "0") })),
  ]
}

const definition = definePage({
  data: {
    draws: [],
    loading: true,
    waitLabel: "",
  },
  onShow() {
    this.load()
  },
  onPullDownRefresh() {
    this.load().finally(() => uni.stopPullDownRefresh())
  },
  async load() {
    if (!this.data.draws.length) this.setData({ loading: true })
    try {
      const data = await api.get("/history/draws", { limit: 100 })
      const draws = (data.draws || []).map((item) => ({
        ...item,
        when: formatTime(item.created_at),
        how: item.method === "manual" ? "线下录入" : "线上抽牌",
        brief: (item.cards || []).map((card) => `${card.name} ${side(card.orientation)}`).join(" · "),
      }))
      this.setData({ draws, loading: false })
    } catch (error) {
      this.setData({ loading: false })
      api.fail(error.message)
    }
  },
  async open(e) {
    const id = e.currentTarget.dataset.id
    this.setData({ waitLabel: "打开记录" })
    try {
      const detail = await api.get(`/history/draws/${id}`)
      getApp().globalData.readingView = {
        question: detail.question,
        spreadName: detail.spread_name,
        sessionId: detail.session_id,
        drawId: detail.id,
        readingId: detail.reading && detail.reading.id,
        content: (detail.reading && detail.reading.content) || "",
        followups: detail.followups || [],
        cards: readingCards(detail.cards, detail.significator),
      }
      uni.navigateTo({ url: "/pages/reading/reading" })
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
  padding: 12rpx 40rpx calc(140rpx + env(safe-area-inset-bottom));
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
