<!-- Generated from miniprogram/pages/mine/mine; edit the source and run npm run sync. -->
<template>
<view class="page">
  <nav-bar title="本命" />

  <view class="section">
    <text class="kicker">牌面</text>
    <text class="lead">点开卡片，看这一套的全部牌面。右边的小牌框打勾，抽牌、自选和旧录就换成它。</text>
    <view v-if="!decks.length" class="card muted">牌面列表暂时打不开。</view>
    <view v-else class="deck-list">
      <view v-for="(item, index) in decks" :key="item.id" :class="&quot;deck-card &quot; + (item.id === deckId ? 'on' : '')" :data-id="(item.id)" hover-class="held" hover-stay-time="70" @tap="openDeck">
        <view class="corn tl"></view>
        <view class="corn tr"></view>
        <view class="corn bl"></view>
        <view class="corn br"></view>
        <view class="plate">
          <card-face :src="(item.preview)" :name="(item.name)" :bare="(true)" />
          <view class="corn sm tl"></view>
          <view class="corn sm tr"></view>
          <view class="corn sm bl"></view>
          <view class="corn sm br"></view>
        </view>
        <view class="deck-copy">
          <text class="deck-name serif">{{item.name}}</text>
          <text class="deck-en">{{item.nameEn}}</text>
          <text class="deck-meta mono">{{item.cards}} 张</text>
        </view>
        <view :class="&quot;check &quot; + (item.id === deckId ? 'on' : '')" :data-id="(item.id)" @tap.stop="chooseDeck" hover-class="held" hover-stay-time="70">
          <view class="check-box">
            <text v-if="item.id === deckId" class="tick">✓</text>
          </view>
          <text class="check-label">{{item.id === deckId ? '使用中' : '选用'}}</text>
        </view>
      </view>
    </view>
  </view>

  <view v-if="loading" class="empty">
    <ritual-wait label="正在翻开本命" />
  </view>
  <template v-else>
    <view class="intro">
      <text class="kicker mono">THE SEEKER</text>
      <text class="lead">跨次占卜留下的长期记忆会收在这里。一次会话沉静之后，才会写入。</text>
    </view>

    <view class="section">
      <text class="kicker">记在心里的事</text>
      <view v-if="!facts.length" class="card muted">还没有整理出稳定的事实。</view>
      <view v-for="(item, index) in facts" :key="item.id" class="card">
        <text class="kicker">{{item.category}}</text>
        <text class="body">{{item.content}}</text>
      </view>
    </view>

    <view class="section">
      <text class="kicker">过往会话</text>
      <view v-if="!episodes.length" class="card muted">还没有跨次摘要。</view>
      <view v-for="(item, index) in episodes" :key="item.id" class="card">
        <text class="when mono">{{item.when}}</text>
        <text class="body">{{item.summary}}</text>
      </view>
    </view>
  </template>
  <tab-bar current="self" />
  <veil />
</view>

</template>
<script>
import { definePage } from '../../platform/legacy'
import C0 from '../../components/nav-bar/nav-bar.vue'
import C1 from '../../components/tab-bar/tab-bar.vue'
import C2 from '../../components/ritual-wait/ritual-wait.vue'
import C3 from '../../components/card-face/card-face.vue'
import C4 from '../../components/veil/veil.vue'
import api from "../../utils/api"
import cache from "../../utils/cache"
import deck from "../../utils/deck"

function formatTime(iso) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ""
  const pad = (value) => String(value).padStart(2, "0")
  return `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())}`
}

function formatTime(iso) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ""
  const pad = (value) => String(value).padStart(2, "0")
  return `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())}`
}

const definition = definePage({
  data: {
    loading: true,
    facts: [],
    episodes: [],
    decks: [],
    deckId: deck.current(),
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
    uni.navigateTo({ url: `/pages/deck/deck?id=${id}` })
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
definition.components = { "nav-bar": C0, "tab-bar": C1, "ritual-wait": C2, "card-face": C3, "veil": C4 }
export default definition
</script>
<style scoped>
.page {
  min-height: 100vh;
  padding: 8rpx 40rpx calc(140rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 28rpx;
}

.intro,
.section {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.lead,
.body,
.empty,
.muted {
  color: #c1c8c5;
  font-size: 28rpx;
  line-height: 44rpx;
}

.empty {
  margin-top: 80rpx;
  color: #8b9290;
  text-align: center;
}

.card {
  background: #181d1c;
  border: 1px solid rgba(65, 72, 70, 0.8);
  border-radius: 8rpx;
  padding: 22rpx 24rpx;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.muted,
.when {
  color: #8b9290;
  font-size: 22rpx;
  line-height: 34rpx;
}

.deck-list {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
  margin-top: 8rpx;
}

.deck-card {
  position: relative;
  display: flex;
  align-items: center;
  gap: 22rpx;
  padding: 18rpx 16rpx 18rpx 18rpx;
  background: #181d1c;
  border-radius: 22rpx;
  border: 2rpx solid rgba(233, 193, 118, 0.42);
  box-shadow:
    inset 0 0 0 8rpx rgba(15, 20, 19, 0.92),
    inset 0 0 0 10rpx rgba(173, 205, 198, 0.28);
  box-sizing: border-box;
  transition: transform 360ms cubic-bezier(0.4, 0, 0.15, 1);
}

.deck-card.on {
  border-color: rgba(233, 193, 118, 0.85);
  background: #1c2118;
}

.deck-card.held {
  transform: scale(0.985);
}

.plate {
  position: relative;
  width: 148rpx;
  flex-shrink: 0;
  padding: 12rpx;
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
  width: 18rpx;
  height: 18rpx;
  border-color: #e9c176;
  border-style: solid;
  border-width: 0;
  pointer-events: none;
  z-index: 2;
}

.corn.tl { top: 8rpx; left: 8rpx; border-top-width: 2rpx; border-left-width: 2rpx; }
.corn.tr { top: 8rpx; right: 8rpx; border-top-width: 2rpx; border-right-width: 2rpx; }
.corn.bl { bottom: 8rpx; left: 8rpx; border-bottom-width: 2rpx; border-left-width: 2rpx; }
.corn.br { bottom: 8rpx; right: 8rpx; border-bottom-width: 2rpx; border-right-width: 2rpx; }

.corn.sm {
  width: 12rpx;
  height: 12rpx;
}

.corn.sm.tl { top: 5rpx; left: 5rpx; }
.corn.sm.tr { top: 5rpx; right: 5rpx; }
.corn.sm.bl { bottom: 5rpx; left: 5rpx; }
.corn.sm.br { bottom: 5rpx; right: 5rpx; }

.deck-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}

.deck-name {
  color: #e9c176;
  font-size: 40rpx;
  line-height: 52rpx;
  font-weight: 600;
}

.deck-en,
.deck-meta,
.check-label {
  color: #8b9290;
  font-size: 22rpx;
  line-height: 32rpx;
}

.check {
  width: 108rpx;
  flex-shrink: 0;
  align-self: stretch;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  margin: 6rpx 0;
  padding-left: 8rpx;
  border-left: 1px solid rgba(233, 193, 118, 0.22);
  box-sizing: border-box;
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

</style>
