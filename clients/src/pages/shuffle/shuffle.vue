<!-- Generated from miniprogram/pages/shuffle/shuffle; edit the source and run npm run sync. -->
<template>
<view class="page">
  <nav-bar :title="(spreadName || '洗牌')" :show-back="(true)" />
  <view :class="&quot;flow &quot; + (motion)">
    <view v-if="loadError" class="pending">
      <text>{{loadError}}</text>
      <button class="btn-secondary retry" hover-class="pressed" @tap="bootstrap">重试</button>
      <view class="offline" hover-class="pressed" @tap="enterOffline">手边有实体牌，直接录入</view>
    </view>
    <view v-else-if="!ready" class="pending">
      <ritual-wait label="牌正在就位" />
    </view>
    <template v-else>
      <view class="intro">
        <text class="kicker mono">洗牌 · 切牌</text>
        <text class="title serif">把问题揉进牌里</text>
        <text class="lead">洗牌不限次数。一切牌，牌序即定，不能再洗。</text>
      </view>
      <view class="stage">
        <view :class="&quot;deck &quot; + (deckPose)">
          <view class="deck-edge"></view>
          <view class="deck-card c1"><card-back /></view>
          <view class="deck-card c2"><card-back /></view>
          <view class="deck-card c3"><card-back /></view>
          <view class="deck-card c4"><card-back /></view>
        </view>
      </view>
      <text v-if="note" class="note">{{note}}</text>
      <view class="pair">
        <button class="btn-secondary" hover-class="pressed" :disabled="(shuffling || leaving)" @tap="shuffle">{{shuffling ? '洗牌中…' : '↻ 洗牌'}}</button>
        <button class="btn-primary" hover-class="pressed" :disabled="(busy || shuffling || !shuffled || leaving)" @tap="cut">✂ 切牌</button>
      </view>
      <view class="offline" hover-class="pressed" @tap="enterOffline">手边有实体牌，直接录入</view>
    </template>
  </view>
  <veil />
</view>

</template>
<script>
import { definePage } from '../../platform/legacy'
import C0 from '../../components/nav-bar/nav-bar.vue'
import C1 from '../../components/card-back/card-back.vue'
import C2 from '../../components/ritual-wait/ritual-wait.vue'
import C3 from '../../components/veil/veil.vue'
import api from "../../utils/api"
import deck from "../../utils/deck"

const definition = definePage({
  data: {
    ready: false,
    loadError: "",
    motion: "",
    spreadName: "",
    question: "",
    intent: null,
    spreadId: "",
    sessionId: "",
    drawId: "",
    shuffled: false,
    shuffling: false,
    busy: false,
    leaving: false,
    deckPose: "",
    note: "",
  },
  onLoad() {
    this.bootstrap()
  },
  onUnload() {
    this._left = true
    if (this._fanTimer) clearTimeout(this._fanTimer)
    if (this._leaveTimer) clearTimeout(this._leaveTimer)
  },
  bootstrap() {
    const ritual = getApp().globalData.ritual
    if (!ritual || !ritual.question || !ritual.spreadId) {
      uni.reLaunch({ url: "/pages/home/home" })
      return
    }
    this._prepareError = null
    this._initialShuffleReady = false
    this.setData({
      question: ritual.question,
      intent: ritual.intent || null,
      spreadId: ritual.spreadId,
      spreadName: ritual.spreadName || "洗牌",
      sessionId: ritual.sessionId || "",
      drawId: ritual.drawId || "",
      loadError: "",
      ready: true,
      motion: "page-enter",
      note: "",
      shuffled: false,
      leaving: false,
      deckPose: "",
    })
    if (ritual.drawId) {
      this._prepare = null
      return
    }
    this._prepare = this.createDraw().catch((error) => {
      this._prepareError = error
      if (!this._left) this.setData({ loadError: error.message || "洗牌还没准备好" })
    })
  },
  async ensureDraw() {
    if (this.data.drawId) return
    if (this._prepare) await this._prepare
    if (this._prepareError) throw this._prepareError
    if (!this.data.drawId) throw new Error("抽牌还没准备好")
  },
  async createDraw() {
    const payload = {
      question: this.data.question,
      spread_id: this.data.spreadId,
      shuffle: true,
    }
    if (this.data.intent) payload.intent = this.data.intent
    if (this.data.sessionId) payload.session_id = this.data.sessionId
    const data = await api.post("/draws", payload)
    // Older servers may ignore the flag; keep the explicit shuffle as a fallback.
    this._initialShuffleReady = data.state === "shuffled"
    const ritual = getApp().globalData.ritual || {}
    ritual.drawId = data.draw_id
    ritual.sessionId = data.session_id
    ritual.cut = false
    ritual.significator = null
    ritual.drawSpent = false
    ritual.mode = "online"
    getApp().globalData.ritual = ritual
    this.setData({
      drawId: data.draw_id,
      sessionId: data.session_id,
      shuffled: false,
    })
  },
  fanDeck() {
    if (this.data.deckPose === "cutting" || this.data.leaving) return
    if (this._fanTimer) clearTimeout(this._fanTimer)
    const open = () => {
      this.setData({ deckPose: "fanned" })
      this._fanTimer = setTimeout(() => {
        if (this.data.deckPose === "fanned") this.setData({ deckPose: "" })
      }, 720)
    }
    if (this.data.deckPose === "fanned") {
      this.setData({ deckPose: "" })
      this._fanTimer = setTimeout(open, 80)
      return
    }
    open()
  },
  async shuffle() {
    if (this.data.leaving || this._shuffleLock) return
    this.fanDeck()
    this._shuffleLock = true
    this.setData({ shuffling: true, shuffled: false, note: "正在洗牌，请稍候…" })
    try {
      await this.ensureDraw()
      if (this._initialShuffleReady) {
        this._initialShuffleReady = false
      } else {
        await api.post(`/draws/${this.data.drawId}/shuffle`)
      }
      if (!this._left && !this.data.leaving) this.setData({ shuffled: true, note: "洗好了。可以再洗，或切牌" })
    } catch (error) {
      if (!this._left) this.setData({ note: "洗牌未完成，请重试" })
      if (!this.data.loadError) api.fail(error.message)
    } finally {
      this._shuffleLock = false
      if (!this._left) this.setData({ shuffling: false })
    }
  },
  async cut() {
    if (this.data.busy || this.data.shuffling || !this.data.shuffled || this.data.leaving) return
    if (!this.data.drawId) return api.fail("抽牌还没准备好")
    this.setData({ busy: true })
    try {
      const data = await api.post(`/draws/${this.data.drawId}/cut`, {})
      if (this._fanTimer) clearTimeout(this._fanTimer)
      const significator = data.significator
        ? {
            card_id: data.significator.card_id,
            name: data.significator.name,
            orientation: data.significator.orientation,
            image: deck.face(data.significator.card_id),
          }
        : null
      const ritual = getApp().globalData.ritual || {}
      ritual.drawId = this.data.drawId
      ritual.sessionId = this.data.sessionId
      ritual.cut = true
      ritual.significator = significator
      ritual.mode = "online"
      ritual.drawSpent = false
      getApp().globalData.ritual = ritual
      this.setData({ leaving: true, deckPose: "cutting", note: "" })
      this._leaveTimer = setTimeout(() => {
        if (this._left) return
        uni.redirectTo({ url: "/pages/focus/focus" })
      }, 980)
    } catch (error) {
      api.fail(error.message)
      this.setData({ busy: false })
    }
  },
  enterOffline() {
    if (this.data.leaving || this.data.busy) return
    const ritual = getApp().globalData.ritual || {}
    ritual.mode = "offline"
    ritual.cut = false
    ritual.significator = null
    getApp().globalData.ritual = ritual
    uni.redirectTo({ url: "/pages/draw/draw" })
  },
})

definition.components = { "nav-bar": C0, "card-back": C1, "ritual-wait": C2, "veil": C3 }
export default definition
</script>
<style scoped>
.page {
  min-height: 100vh;
  box-sizing: border-box;
}

.flow {
  min-height: 70vh;
  display: flex;
  flex-direction: column;
  padding: 12rpx 40rpx calc(40rpx + env(safe-area-inset-bottom));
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

.intro {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.title {
  color: #e9c176;
  font-size: 52rpx;
  line-height: 64rpx;
  font-weight: 600;
}

.lead,
.note,
.offline {
  color: #c1c8c5;
  font-size: 28rpx;
  line-height: 44rpx;
}

.note {
  text-align: center;
  color: #adcdc6;
  font-size: 24rpx;
  line-height: 36rpx;
  min-height: 36rpx;
}

.stage {
  flex: 1;
  min-height: 460rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.deck {
  position: relative;
  width: 220rpx;
  height: 330rpx;
}

.deck-edge,
.deck-card {
  position: absolute;
  top: 0;
  width: 220rpx;
  height: 330rpx;
  box-sizing: border-box;
}

.deck-edge {
  z-index: 0;
  left: 14rpx;
  top: -14rpx;
  border-radius: 16rpx;
  background: #14211e;
  border: 2rpx solid rgba(233, 193, 118, 0.35);
}

.deck-card {
  left: 0;
  z-index: 1;
  overflow: hidden;
  border-radius: 16rpx;
  transition: transform 640ms cubic-bezier(0.4, 0, 0.15, 1);
  transform-origin: center bottom;
}

.deck-card.c2 { z-index: 2; }
.deck-card.c3 { z-index: 3; }
.deck-card.c4 { z-index: 4; }

.deck.fanned .deck-card {
  transition-duration: 640ms;
}

.deck.fanned .c1 { transform: rotate(-14deg); }
.deck.fanned .c2 { transform: rotate(-5deg); }
.deck.fanned .c3 { transform: rotate(5deg); }
.deck.fanned .c4 { transform: rotate(14deg); }

.deck.cutting .c1,
.deck.cutting .c2 {
  animation: cut-left 900ms cubic-bezier(0.4, 0, 0.15, 1);
}

.deck.cutting .c3,
.deck.cutting .c4 {
  animation: cut-right 900ms cubic-bezier(0.4, 0, 0.15, 1);
}

@keyframes cut-left {
  0% { transform: translateX(0); }
  42% { transform: translateX(-56rpx); }
  100% { transform: translateX(0); }
}

@keyframes cut-right {
  0% { transform: translateX(0); }
  42% { transform: translateX(56rpx); }
  100% { transform: translateX(0); }
}

.pair {
  display: flex;
  gap: 20rpx;
  margin-top: 12rpx;
}

.pair .btn-secondary,
.pair .btn-primary {
  flex: 1;
}

.offline {
  margin-top: 28rpx;
  text-align: center;
  color: #8b9290;
  font-size: 24rpx;
  line-height: 36rpx;
}

@media (prefers-reduced-motion: reduce) {
  .deck-card,
  .deck.cutting .c1,
  .deck.cutting .c2,
  .deck.cutting .c3,
  .deck.cutting .c4 {
    animation: none !important;
    transition: none !important;
  }
}

</style>
