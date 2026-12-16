<!-- Generated from miniprogram/pages/deck/deck; edit the source and run npm run sync. -->
<template>
<view class="page">
  <nav-bar :title="(name || '牌面')" :show-back="(true)" />
  <view :class="&quot;flow &quot; + (motion)">
    <view v-if="loadError" class="pending">
      <text>{{loadError}}</text>
      <button class="btn-secondary retry" hover-class="pressed" @tap="load">重试</button>
    </view>
    <view v-else-if="!ready" class="pending">
      <ritual-wait label="正在展开牌面" />
    </view>
    <template v-else>
      <view class="head">
        <view class="head-copy">
          <text class="title serif">{{name}}</text>
          <text class="sub">{{nameEn}} · {{count}} 张</text>
        </view>
        <view :class="&quot;check &quot; + (using ? 'on' : '')" @tap.stop="choose" hover-class="held" hover-stay-time="70">
          <view class="check-box">
            <text v-if="using" class="tick">✓</text>
          </view>
          <text class="check-label">{{using ? '使用中' : '选用'}}</text>
        </view>
      </view>
      <view v-for="(item, index) in groups" :key="item.id" class="group">
        <text class="kicker">{{item.title}}</text>
        <view class="grid">
          <view v-for="(card, index) in item.cards" :key="card.id" class="cell">
            <view class="plate">
              <card-face :src="(card.src)" :name="(card.name)" :bare="(true)" />
              <view class="corn tl"></view>
              <view class="corn tr"></view>
              <view class="corn bl"></view>
              <view class="corn br"></view>
            </view>
            <text class="cell-name">{{card.name}}</text>
          </view>
        </view>
      </view>
    </template>
  </view>
  <veil />
</view>

</template>
<script>
import { definePage } from '../../platform/legacy'
import C0 from '../../components/nav-bar/nav-bar.vue'
import C1 from '../../components/ritual-wait/ritual-wait.vue'
import C2 from '../../components/card-face/card-face.vue'
import C3 from '../../components/veil/veil.vue'
import api from "../../utils/api"
import cache from "../../utils/cache"
import deck from "../../utils/deck"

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

const definition = definePage({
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
      count: data.count || cards.length,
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
    if (!this.deckId || this.data.using) return
    deck.choose(this.deckId)
    this.setData({ using: true })
  },
})
definition.components = { "nav-bar": C0, "ritual-wait": C1, "card-face": C2, "veil": C3 }
export default definition
</script>
<style scoped>
.page {
  min-height: 100vh;
  padding: 8rpx 36rpx calc(48rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}

.pending {
  margin-top: 160rpx;
  color: #8b9290;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24rpx;
}

.retry {
  min-width: 200rpx;
}

.head {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 12rpx 8rpx 8rpx;
}

.head-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}

.title {
  color: #e9c176;
  font-size: 52rpx;
  line-height: 64rpx;
  font-weight: 600;
}

.sub,
.check-label {
  color: #8b9290;
  font-size: 22rpx;
  line-height: 32rpx;
}

.check {
  width: 108rpx;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
}

.check-box {
  width: 52rpx;
  height: 70rpx;
  border-radius: 8rpx;
  border: 2rpx solid rgba(233, 193, 118, 0.72);
  box-shadow:
    inset 0 0 0 4rpx #121716,
    inset 0 0 0 6rpx rgba(233, 193, 118, 0.38);
  background: #121716;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
}

.check.on .check-box {
  background: rgba(233, 193, 118, 0.16);
}

.check.on .check-label {
  color: #e9c176;
}

.tick {
  color: #e9c176;
  font-size: 30rpx;
  line-height: 1;
  font-weight: 700;
}

.group {
  margin-top: 36rpx;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.grid {
  display: flex;
  flex-wrap: wrap;
  gap: 28rpx 16rpx;
}

.cell {
  width: calc((100% - 32rpx) / 3);
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.plate {
  position: relative;
  width: 100%;
  padding: 10rpx;
  box-sizing: border-box;
  background: #121716;
  border-radius: 14rpx;
  border: 2rpx solid rgba(233, 193, 118, 0.72);
  box-shadow:
    inset 0 0 0 5rpx #121716,
    inset 0 0 0 7rpx rgba(233, 193, 118, 0.42);
}

.corn {
  position: absolute;
  width: 12rpx;
  height: 12rpx;
  border-color: #e9c176;
  border-style: solid;
  border-width: 0;
  pointer-events: none;
  z-index: 2;
}

.corn.tl { top: 4rpx; left: 4rpx; border-top-width: 2rpx; border-left-width: 2rpx; }
.corn.tr { top: 4rpx; right: 4rpx; border-top-width: 2rpx; border-right-width: 2rpx; }
.corn.bl { bottom: 4rpx; left: 4rpx; border-bottom-width: 2rpx; border-left-width: 2rpx; }
.corn.br { bottom: 4rpx; right: 4rpx; border-bottom-width: 2rpx; border-right-width: 2rpx; }

.cell-name {
  color: #dfe3e1;
  font-size: 22rpx;
  line-height: 30rpx;
  text-align: center;
}

</style>
