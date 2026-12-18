<!-- Generated from miniprogram/pages/mine/mine; edit the source and run npm run sync. -->
<template>
<view class="page">
  <nav-bar title="本命" />
  <view class="tab-stage" :style="(tabShift)">
    <view class="stage-main">

    <view class="identity">
      <text class="seeker mono">THE SEEKER</text>
      <text class="lead">跨次占卜留下的长期记忆收在这里。一次会话沉静之后，才会写入。</text>
    </view>

    <view class="sheet">
      <view class="row" hover-class="pressed" @tap="openDecks">
        <view class="row-copy">
          <text class="row-title">牌面</text>
          <text class="row-sub">{{deckLine}}</text>
        </view>
        <text class="chev">›</text>
      </view>
      <view class="hair"></view>
      <view class="row" hover-class="pressed" @tap="openFacts">
        <view class="row-copy">
          <text class="row-title">记在心里的事</text>
          <text class="row-sub">会带到下次占卜里的事实</text>
        </view>
        <text v-if="factCount !== ''" class="count mono">{{factCount}}</text>
        <text class="chev">›</text>
      </view>
      <view class="hair"></view>
      <view class="row" hover-class="pressed" @tap="openEpisodes">
        <view class="row-copy">
          <text class="row-title">过往会话</text>
          <text class="row-sub">每次会话沉静后的摘要</text>
        </view>
        <text v-if="episodeCount !== ''" class="count mono">{{episodeCount}}</text>
        <text class="chev">›</text>
      </view>
    </view>
    </view>
  </view>
  <tab-bar current="self" />
  <veil />
</view>

</template>
<script>
import { definePage } from '../../platform/legacy'
import C0 from '../../components/nav-bar/nav-bar.vue'
import C1 from '../../components/tab-bar/tab-bar.vue'
import C2 from '../../components/veil/veil.vue'
import navigation from "../../utils/navigation"
import api from "../../utils/api"
import cache from "../../utils/cache"
import deck from "../../utils/deck"
import tabSlide from "../../utils/tab-slide"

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

const definition = definePage({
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

definition.components = { "nav-bar": C0, "tab-bar": C1, "veil": C2 }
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
  padding: 0 0 calc(156rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
  background: #0f1413;
}

.stage-main {
  display: flex;
  flex-direction: column;
  gap: 36rpx;
  padding: 8rpx 40rpx 0;
  box-sizing: border-box;
}

.identity {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
  padding: 12rpx 8rpx 4rpx;
}

.seeker {
  color: #e9c176;
  font-size: 22rpx;
  line-height: 32rpx;
}

.lead {
  color: #c1c8c5;
  font-size: 28rpx;
  line-height: 44rpx;
}

.sheet {
  background: #181d1c;
  border: 1px solid rgba(65, 72, 70, 0.8);
  border-radius: 16rpx;
  overflow: hidden;
}

.row {
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 28rpx 24rpx;
}

.row-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}

.row-title {
  color: #dfe3e1;
  font-size: 30rpx;
  line-height: 42rpx;
}

.row-sub {
  color: #8b9290;
  font-size: 22rpx;
  line-height: 32rpx;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.count {
  color: #adcdc6;
  font-size: 24rpx;
  line-height: 32rpx;
}

.chev {
  color: #8b9290;
  font-size: 40rpx;
  line-height: 40rpx;
}

.hair {
  height: 1px;
  margin-left: 24rpx;
  background: rgba(65, 72, 70, 0.8);
}

</style>
