<!-- Generated from miniprogram/pages/decks/decks; edit the source and run npm run sync. -->
<template>
<view class="page">
  <nav-bar title="牌面" :show-back="(true)" />
  <view :class="&quot;flow &quot; + (motion)">
    <text class="lead">点开牌组预览牌面。勾选右侧小牌框，抽牌、自选和旧录就会使用这套牌。牌面不全的牌组仅供预览。</text>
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
          <text class="deck-meta mono">{{item.cards}}{{item.locked ? '/78' : ''}} 张</text>
        </view>
        <view v-if="item.locked" class="check">
          <view class="deck-lock"></view>
          <text class="check-label">仅预览</text>
        </view>
        <view v-else :class="&quot;check &quot; + (item.id === deckId ? 'on' : '')" :data-id="(item.id)" @tap.stop="chooseDeck" hover-class="held" hover-stay-time="70">
          <view class="check-box">
            <text v-if="item.id === deckId" class="tick">✓</text>
          </view>
          <text class="check-label">{{item.id === deckId ? '使用中' : '选用'}}</text>
        </view>
      </view>
    </view>
  </view>
  <veil />
</view>

</template>
<script>
import { definePage } from '../../platform/legacy'
import C0 from '../../components/nav-bar/nav-bar.vue'
import C1 from '../../components/card-face/card-face.vue'
import C2 from '../../components/veil/veil.vue'
import navigation from "../../utils/navigation"
import api from "../../utils/api"
import cache from "../../utils/cache"
import deck from "../../utils/deck"

const definition = definePage({
  data: {
    motion: "page-enter",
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
      locked: deck.isLocked(item.id, item.cards),
      preview: api.media(`/decks/${item.id}/cards/${item.preview}`),
    }))
    decks.sort((a, b) => Number(a.locked) - Number(b.locked))
    this.setData({ decks, deckId: deck.current(decks) })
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
    const item = this.data.decks.find((row) => row.id === id)
    if (!item || !deck.choose(id, item.cards)) return
    this.setData({ deckId: id })
  },
  openDeck(e) {
    const id = e.currentTarget.dataset.id
    if (!id) return
    navigation.open({ url: `/pages/deck/deck?id=${id}` })
  },
})

definition.components = { "nav-bar": C0, "card-face": C1, "veil": C2 }
export default definition
</script>
<style scoped>
.page {
  min-height: 100vh;
  padding: 8rpx 40rpx calc(48rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}

.page,
.flow {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.lead,
.muted {
  color: #c1c8c5;
  font-size: 28rpx;
  line-height: 44rpx;
}

.card {
  background: #181d1c;
  border: 1px solid rgba(65, 72, 70, 0.8);
  border-radius: 8rpx;
  padding: 22rpx 24rpx;
}

.muted {
  color: #8b9290;
  font-size: 22rpx;
  line-height: 34rpx;
}

.deck-list {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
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
