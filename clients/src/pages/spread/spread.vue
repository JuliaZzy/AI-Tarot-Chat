<!-- Generated from miniprogram/pages/spread/spread; edit the source and run npm run sync. -->
<template>
<view class="page">
  <nav-bar title="选择牌阵" :show-back="(true)" />
  <view :class="&quot;flow &quot; + (motion)">
    <view v-if="loadError" class="pending">
      <text>{{loadError}}</text>
      <button class="btn-secondary retry" hover-class="pressed" @tap="bootstrap">重试</button>
    </view>
    <view v-else-if="!ready" class="pending">
      <ritual-wait label="正在展开牌阵" />
    </view>
    <template v-else>
      <view class="head">
        <text class="kicker mono">AI 推荐 · {{cards.length}} 副</text>
        <text class="title serif">选一副牌阵</text>
      </view>
      <view class="list">
        <view v-for="(item, index) in cards" :key="item.id" class="spread-card" hover-class="down" :data-id="(item.id)" @tap="pick">
          <view class="card-top">
            <text class="card-name serif">{{item.name}}</text>
            <text class="count mono">抽 {{item.count}} 张</text>
          </view>
          <text v-if="item.tag" class="tag">{{item.tag}}</text>
          <text class="reason">{{item.reason}}</text>
          <view class="positions">
            <view v-for="(pos, index) in item.positions" :key="pos.index" class="pos">
              <text class="pos-index mono">{{pos.index}}</text>
              <view class="pos-copy">
                <text class="pos-name">{{pos.name}}</text>
                <text class="pos-hint">{{pos.hint}}</text>
              </view>
            </view>
          </view>
          <text class="enter">用这副牌阵  ›</text>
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
import C2 from '../../components/veil/veil.vue'
import navigation from "../../utils/navigation"
import api from "../../utils/api"
import cache from "../../utils/cache"

const definition = definePage({
  data: {
    ready: false,
    loadError: "",
    motion: "",
    cards: [],
  },
  onLoad() {
    this.bootstrap()
  },
  async bootstrap() {
    const ritual = getApp().globalData.ritual
    if (!ritual || !ritual.question) {
      uni.reLaunch({ url: "/pages/home/home" })
      return
    }
    const opened = Date.now()
    const show = (spreads, cached) => {
      const timing = ritual.recommendTiming
      const shown = this.showSpreads(spreads, ritual.recommendations || [], () => {
        if (!timing) return
        const ready = Date.now()
        console.info("[tarot:recommend-ready]", {
          rec_id: timing.recId, cached,
          navigation_ms: opened - timing.received,
          page_ms: ready - opened,
          elapsed_ms: ready - timing.started,
        })
      })
      if (shown) delete ritual.recommendTiming
      return shown
    }
    const cached = cache.peek("spreads")
    const shown = cached && show(cached, true)
    if (!shown) this.setData({ loadError: "", ready: false })
    try {
      const result = await cache.revalidate("spreads", {
        stamp: "/spreads/revision",
        load: async () => {
          const data = await api.get("/spreads")
          return data.spreads || []
        },
      })
      if (!shown || result.fresh) {
        if (!show(result.body, false)) throw new Error("没有可展示的牌阵")
      }
    } catch (error) {
      if (!shown) this.setData({ loadError: error.message || "牌阵加载失败", ready: false })
    }
  },
  showSpreads(spreads, recommendations, onReady) {
    const byId = {}
    ;(spreads || []).forEach((item) => {
      byId[item.id] = item
    })
    const cards = (recommendations || [])
      .map((rec) => {
        const spread = byId[rec.spread_id]
        if (!spread) return null
        const positions = spread.positions || []
        return {
          id: spread.id,
          name: spread.name_zh,
          reason: rec.reason || spread.description || "",
          count: spread.card_count || positions.length,
          tag: (spread.tags && spread.tags[0]) || "",
          positions: positions.map((position, index) => ({
            index: String(index + 1).padStart(2, "0"),
            name: position.name_zh,
            hint: position.hint,
          })),
        }
      })
      .filter(Boolean)
    if (!cards.length) return false
    this.setData({ cards, ready: true, motion: "page-enter", loadError: "" }, onReady)
    return true
  },
  pick(e) {
    const id = e.currentTarget.dataset.id
    const card = this.data.cards.find((item) => item.id === id)
    if (!card) return
    const ritual = getApp().globalData.ritual || {}
    getApp().globalData.ritual = {
      ...ritual,
      spreadId: card.id,
      spreadName: card.name,
      mode: "online",
      drawId: "",
      drawToken: "",
      cut: false,
      significator: null,
      drawSpent: false,
    }
    navigation.open({ url: "/pages/shuffle/shuffle" })
  },
})

definition.components = { "nav-bar": C0, "ritual-wait": C1, "veil": C2 }
export default definition
</script>
<style scoped>
.page {
  min-height: 100vh;
  padding: 8rpx 40rpx calc(48rpx + env(safe-area-inset-bottom));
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
  flex-direction: column;
  gap: 8rpx;
  padding: 8rpx 4rpx 4rpx;
}

.title {
  color: #e9c176;
  font-size: 52rpx;
  line-height: 64rpx;
  font-weight: 600;
}

.list {
  margin-top: 28rpx;
  display: flex;
  flex-direction: column;
  gap: 24rpx;
}

.spread-card {
  background: #1c2120;
  border: 1px solid rgba(233, 193, 118, 0.32);
  border-radius: 28rpx;
  padding: 32rpx 28rpx 24rpx;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
  box-sizing: border-box;
  transition: transform 360ms cubic-bezier(0.4, 0, 0.15, 1);
}

.spread-card.down {
  transform: scale(0.98);
}

.card-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16rpx;
}

.card-name {
  flex: 1;
  color: #e9c176;
  font-size: 44rpx;
  line-height: 56rpx;
  font-weight: 600;
}

.count {
  flex-shrink: 0;
  margin-top: 8rpx;
  padding: 4rpx 16rpx;
  border-radius: 999rpx;
  border: 1px solid rgba(233, 193, 118, 0.45);
  color: #e9c176;
  font-size: 22rpx;
  line-height: 32rpx;
  letter-spacing: 1rpx;
}

.tag {
  align-self: flex-start;
  color: #adcdc6;
  font-size: 22rpx;
  line-height: 32rpx;
}

.reason {
  color: #dfe3e1;
  font-size: 28rpx;
  line-height: 44rpx;
}

.positions {
  display: flex;
  flex-direction: column;
  margin-top: 4rpx;
}

.pos {
  display: flex;
  gap: 16rpx;
  padding: 16rpx 0;
  border-top: 1px solid rgba(65, 72, 70, 0.55);
}

.pos-index {
  width: 48rpx;
  flex-shrink: 0;
  color: #e9c176;
  font-size: 22rpx;
  line-height: 36rpx;
  padding-top: 2rpx;
}

.pos-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4rpx;
}

.pos-name {
  font-size: 28rpx;
  line-height: 40rpx;
  font-weight: 600;
}

.pos-hint {
  color: #8b9290;
  font-size: 24rpx;
  line-height: 36rpx;
}

.enter {
  align-self: flex-end;
  color: #e9c176;
  font-size: 26rpx;
  line-height: 40rpx;
  font-weight: 600;
  letter-spacing: 1rpx;
}

@media (prefers-reduced-motion: reduce) {
  .spread-card {
    transition: none !important;
  }
}

</style>
