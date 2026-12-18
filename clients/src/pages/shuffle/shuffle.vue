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
        <table-stage>
          <view :class="&quot;deck &quot; + (deckPose)">
            <view class="deck-shadow"></view>
            <view v-for="(item, index) in leaves" :key="item.id" :class="&quot;leaf i&quot; + (item.i)">
              <card-back />
            </view>
          </view>
        </table-stage>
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
import C1 from '../../components/table-stage/table-stage.vue'
import C2 from '../../components/card-back/card-back.vue'
import C3 from '../../components/ritual-wait/ritual-wait.vue'
import C4 from '../../components/veil/veil.vue'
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
    drawToken: "",
    shuffled: false,
    shuffling: false,
    busy: false,
    leaving: false,
    deckPose: "",
    note: "",
    leaves: [
      { id: "c0", i: 0 },
      { id: "c1", i: 1 },
      { id: "c2", i: 2 },
      { id: "c3", i: 3 },
      { id: "c4", i: 4 },
      { id: "c5", i: 5 },
      { id: "c6", i: 6 },
      { id: "c7", i: 7 },
      { id: "c8", i: 8 },
      { id: "c9", i: 9 },
    ],
  },
  onLoad() {
    this.bootstrap()
  },
  onUnload() {
    this._left = true
    this._motionGen = (this._motionGen || 0) + 1
    if (this._motionTimer) clearTimeout(this._motionTimer)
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
      drawToken: ritual.drawToken || "",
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
    ritual.drawToken = data.token || ""
    ritual.sessionId = data.session_id
    ritual.cut = false
    ritual.significator = null
    ritual.drawSpent = false
    ritual.mode = "online"
    getApp().globalData.ritual = ritual
    this.setData({
      drawId: data.draw_id,
      drawToken: data.token || "",
      sessionId: data.session_id,
      shuffled: false,
    })
  },
  playShuffle() {
    if (this.data.deckPose === "cutting" || this.data.leaving) return
    this._motionGen = (this._motionGen || 0) + 1
    const gen = this._motionGen
    // One gentle riffle: split, cascade together, press the deck square.
    const steps = [
      ["split", 300],
      ["riffle", 580],
      ["square", 260],
      ["", 40],
    ]
    const run = (index) => {
      if (this._left || this._motionGen !== gen || this.data.leaving) return
      const step = steps[index]
      this.setData({ deckPose: step[0] })
      this._motionTimer = setTimeout(() => {
        if (this._left || this._motionGen !== gen || this.data.leaving) return
        const next = index + 1
        if (next < steps.length) run(next)
      }, step[1])
    }
    run(0)
  },
  async shuffle() {
    if (this.data.leaving || this._shuffleLock) return
    this.playShuffle()
    this._shuffleLock = true
    this.setData({ shuffling: true, shuffled: false, note: "正在洗牌，请稍候…" })
    try {
      await this.ensureDraw()
      if (this._initialShuffleReady) {
        this._initialShuffleReady = false
      } else {
        const data = await api.post(`/draws/${this.data.drawId}/shuffle`, { token: this.data.drawToken })
        if (data.token) {
          const ritual = getApp().globalData.ritual || {}
          ritual.drawToken = data.token
          getApp().globalData.ritual = ritual
          this.setData({ drawToken: data.token })
        }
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
      const data = await api.post(`/draws/${this.data.drawId}/cut`, { token: this.data.drawToken })
      this._motionGen = (this._motionGen || 0) + 1
      if (this._motionTimer) clearTimeout(this._motionTimer)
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
      ritual.drawToken = data.token || this.data.drawToken
      ritual.sessionId = this.data.sessionId
      ritual.cut = true
      ritual.significator = significator
      ritual.mode = "online"
      ritual.drawSpent = false
      getApp().globalData.ritual = ritual
      const pose = significator ? "cutting-sig" : "cutting"
      this.setData({ leaving: true, deckPose: pose, note: "" })
      this._leaveTimer = setTimeout(() => {
        if (this._left) return
        uni.redirectTo({ url: "/pages/focus/focus" })
      }, significator ? 2100 : 2500)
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

definition.components = { "nav-bar": C0, "table-stage": C1, "card-back": C2, "ritual-wait": C3, "veil": C4 }
export default definition
</script>
<style scoped>
.page {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
}

.flow {
  flex: 1;
  min-height: 0;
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
  min-height: 420rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 8rpx -40rpx 4rpx;
  background: radial-gradient(ellipse 90% 80% at 50% 58%, rgba(32, 22, 14, 0.95), rgba(15, 20, 19, 0) 70%);
}

.deck {
  position: relative;
  width: 72rpx;
  height: 108rpx;
}

.deck-shadow {
  position: absolute;
  z-index: 0;
  left: 50%;
  bottom: 0;
  width: 92%;
  height: 12rpx;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.5);
  filter: blur(6rpx);
  transform: translateX(-50%);
  transition: width 480ms ease, opacity 480ms ease;
}

.deck.split .deck-shadow {
  width: 340rpx;
  opacity: 0.35;
}

.deck.riffle .deck-shadow,
.deck.square .deck-shadow {
  width: 160rpx;
  opacity: 0.5;
}

.deck.cutting .deck-shadow,
.deck.cutting-sig .deck-shadow {
  width: 300rpx;
  opacity: 0.4;
}

.leaf {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 1;
  width: 72rpx;
  height: 108rpx;
  border-radius: 6rpx;
  overflow: hidden;
  transform-origin: 50% 100%;
  transition: transform 280ms cubic-bezier(0.22, 0.75, 0.24, 1);
  box-shadow: 0 6rpx 12rpx rgba(0, 0, 0, 0.28);
}

.i0 { z-index: 1; transform: translate(6rpx, 18rpx) rotate(0deg); }
.i1 { z-index: 2; transform: translate(6rpx, 15rpx) rotate(0deg); }
.i2 { z-index: 3; transform: translate(6rpx, 12rpx) rotate(0deg); }
.i3 { z-index: 4; transform: translate(3rpx, 12rpx) rotate(0deg); }
.i4 { z-index: 5; transform: translate(3rpx, 9rpx) rotate(0deg); }
.i5 { z-index: 6; transform: translate(3rpx, 6rpx) rotate(0deg); }
.i6 { z-index: 7; transform: translate(3rpx, 6rpx) rotate(0deg); }
.i7 { z-index: 8; transform: translate(0rpx, 3rpx) rotate(0deg); }
.i8 { z-index: 9; transform: translate(0rpx, 3rpx) rotate(0deg); }
.i9 { z-index: 10; transform: translate(0, 0) rotate(0deg); }

/* One riffle. Even cards go left, odd cards go right, then they fall back together. */
.deck.split .i0 { transform: translate(-108rpx, 26rpx) rotate(-11deg); }
.deck.split .i2 { transform: translate(-116rpx, 10rpx) rotate(-9deg); }
.deck.split .i4 { transform: translate(-122rpx, -4rpx) rotate(-7deg); }
.deck.split .i6 { transform: translate(-116rpx, -16rpx) rotate(-5deg); }
.deck.split .i8 { transform: translate(-106rpx, -26rpx) rotate(-3deg); }
.deck.split .i1 { transform: translate(108rpx, 28rpx) rotate(11deg); }
.deck.split .i3 { transform: translate(116rpx, 12rpx) rotate(9deg); }
.deck.split .i5 { transform: translate(122rpx, -2rpx) rotate(7deg); }
.deck.split .i7 { transform: translate(116rpx, -14rpx) rotate(5deg); }
.deck.split .i9 { transform: translate(106rpx, -24rpx) rotate(3deg); }

.deck.riffle .leaf {
  transition-duration: 240ms;
  transition-timing-function: cubic-bezier(0.16, 0.84, 0.28, 1);
}

.deck.riffle .i0 { transition-delay: 0ms; transform: translate(-10rpx, 16rpx) rotate(-4deg); }
.deck.riffle .i1 { transition-delay: 36ms; transform: translate(10rpx, 14rpx) rotate(4deg); }
.deck.riffle .i2 { transition-delay: 72ms; transform: translate(-8rpx, 12rpx) rotate(-3deg); }
.deck.riffle .i3 { transition-delay: 108ms; transform: translate(8rpx, 10rpx) rotate(3deg); }
.deck.riffle .i4 { transition-delay: 144ms; transform: translate(-6rpx, 8rpx) rotate(-2deg); }
.deck.riffle .i5 { transition-delay: 180ms; transform: translate(6rpx, 6rpx) rotate(2deg); }
.deck.riffle .i6 { transition-delay: 216ms; transform: translate(-4rpx, 4rpx) rotate(-1deg); }
.deck.riffle .i7 { transition-delay: 252ms; transform: translate(3rpx, 2rpx) rotate(1deg); }
.deck.riffle .i8 { transition-delay: 288ms; transform: translate(-2rpx, 1rpx) rotate(0deg); }
.deck.riffle .i9 { transition-delay: 324ms; transform: translate(0, -2rpx) rotate(0deg); }

.deck.square .leaf {
  transition-duration: 240ms;
  transition-delay: 0ms;
  transition-timing-function: cubic-bezier(0.18, 1.15, 0.36, 1);
}

.deck.cutting .leaf,
.deck.cutting-sig .leaf {
  transition: none;
}

.deck.cutting .i9 { animation: cut-top-9 1400ms cubic-bezier(0.4, 0.08, 0.2, 1) both; }
.deck.cutting .i8 { animation: cut-top-8 1400ms cubic-bezier(0.4, 0.08, 0.2, 1) both; }
.deck.cutting .i7 { animation: cut-top-7 1400ms cubic-bezier(0.4, 0.08, 0.2, 1) both; }
.deck.cutting .i6 { animation: cut-top-6 1400ms cubic-bezier(0.4, 0.08, 0.2, 1) both; }
.deck.cutting .i5 { animation: cut-top-5 1400ms cubic-bezier(0.4, 0.08, 0.2, 1) both; }
.deck.cutting .i4 { animation: cut-cover-4 1400ms cubic-bezier(0.4, 0.08, 0.2, 1) both, cut-z4 1400ms linear both; }
.deck.cutting .i3 { animation: cut-cover-3 1400ms cubic-bezier(0.4, 0.08, 0.2, 1) both, cut-z3 1400ms linear both; }
.deck.cutting .i2 { animation: cut-cover-2 1400ms cubic-bezier(0.4, 0.08, 0.2, 1) both, cut-z2 1400ms linear both; }
.deck.cutting .i1 { animation: cut-cover-1 1400ms cubic-bezier(0.4, 0.08, 0.2, 1) both, cut-z1 1400ms linear both; }
.deck.cutting .i0 { animation: cut-cover-0 1400ms cubic-bezier(0.4, 0.08, 0.2, 1) both, cut-z0 1400ms linear both; }

.deck.cutting-sig .i9 { animation: sig-top-9 1800ms cubic-bezier(0.4, 0.08, 0.2, 1) both; }
.deck.cutting-sig .i8 { animation: sig-top-8 1800ms cubic-bezier(0.4, 0.08, 0.2, 1) both; }
.deck.cutting-sig .i7 { animation: sig-top-7 1800ms cubic-bezier(0.4, 0.08, 0.2, 1) both; }
.deck.cutting-sig .i6 { animation: sig-top-6 1800ms cubic-bezier(0.4, 0.08, 0.2, 1) both; }
.deck.cutting-sig .i5 { animation: sig-top-5 1800ms cubic-bezier(0.4, 0.08, 0.2, 1) both; }
.deck.cutting-sig .i4 { animation: cut-sig-card 1800ms cubic-bezier(0.4, 0.08, 0.2, 1) both, cut-sig-z 1800ms linear both; }
.deck.cutting-sig .i3 { animation: cut-sig-cover-3 1800ms cubic-bezier(0.4, 0.08, 0.2, 1) both, sig-z3 1800ms linear both; }
.deck.cutting-sig .i2 { animation: cut-sig-cover-2 1800ms cubic-bezier(0.4, 0.08, 0.2, 1) both, sig-z2 1800ms linear both; }
.deck.cutting-sig .i1 { animation: cut-sig-cover-1 1800ms cubic-bezier(0.4, 0.08, 0.2, 1) both, sig-z1 1800ms linear both; }
.deck.cutting-sig .i0 { animation: cut-sig-cover-0 1800ms cubic-bezier(0.4, 0.08, 0.2, 1) both, sig-z0 1800ms linear both; }

@keyframes cut-top-9 {
  0% { transform: translate(0, 0); }
  24% { transform: translate(120rpx, 0); }
  42% { transform: translate(0, -70rpx) rotate(-5deg); }
  58%, 100% { transform: translate(-120rpx, 4rpx) rotate(0deg); }
}
@keyframes cut-top-8 {
  0% { transform: translate(0, 3rpx); }
  24% { transform: translate(120rpx, 3rpx); }
  42% { transform: translate(2rpx, -66rpx) rotate(-5deg); }
  58%, 100% { transform: translate(-120rpx, 8rpx) rotate(0deg); }
}
@keyframes cut-top-7 {
  0% { transform: translate(0, 3rpx); }
  24% { transform: translate(120rpx, 3rpx); }
  42% { transform: translate(4rpx, -62rpx) rotate(-5deg); }
  58%, 100% { transform: translate(-120rpx, 12rpx) rotate(0deg); }
}
@keyframes cut-top-6 {
  0% { transform: translate(3rpx, 6rpx); }
  24% { transform: translate(122rpx, 6rpx); }
  42% { transform: translate(6rpx, -58rpx) rotate(-5deg); }
  58%, 100% { transform: translate(-122rpx, 16rpx) rotate(0deg); }
}
@keyframes cut-top-5 {
  0% { transform: translate(3rpx, 6rpx); }
  24% { transform: translate(122rpx, 6rpx); }
  42% { transform: translate(8rpx, -54rpx) rotate(-5deg); }
  58%, 100% { transform: translate(-122rpx, 20rpx) rotate(0deg); }
}
@keyframes cut-cover-4 {
  0% { transform: translate(3rpx, 9rpx); }
  24%, 58% { transform: translate(122rpx, 9rpx); }
  78% { transform: translate(0, -36rpx) rotate(-3deg); }
  100% { transform: translate(-124rpx, -16rpx) rotate(0deg); }
}
@keyframes cut-cover-3 {
  0% { transform: translate(3rpx, 12rpx); }
  24%, 58% { transform: translate(122rpx, 12rpx); }
  78% { transform: translate(4rpx, -30rpx) rotate(-2deg); }
  100% { transform: translate(-124rpx, -12rpx) rotate(0deg); }
}
@keyframes cut-cover-2 {
  0% { transform: translate(6rpx, 12rpx); }
  24%, 58% { transform: translate(124rpx, 12rpx); }
  78% { transform: translate(8rpx, -24rpx) rotate(-1deg); }
  100% { transform: translate(-124rpx, -8rpx) rotate(0deg); }
}
@keyframes cut-cover-1 {
  0% { transform: translate(6rpx, 15rpx); }
  24%, 58% { transform: translate(126rpx, 15rpx); }
  78% { transform: translate(10rpx, -18rpx) rotate(0deg); }
  100% { transform: translate(-122rpx, -4rpx) rotate(0deg); }
}
@keyframes cut-cover-0 {
  0% { transform: translate(6rpx, 18rpx); }
  24%, 58% { transform: translate(126rpx, 18rpx); }
  78% { transform: translate(12rpx, -12rpx) rotate(0deg); }
  100% { transform: translate(-122rpx, 0) rotate(0deg); }
}
@keyframes cut-z4 { 0%, 70% { z-index: 5; } 71%, 100% { z-index: 15; } }
@keyframes cut-z3 { 0%, 70% { z-index: 4; } 71%, 100% { z-index: 14; } }
@keyframes cut-z2 { 0%, 70% { z-index: 3; } 71%, 100% { z-index: 13; } }
@keyframes cut-z1 { 0%, 70% { z-index: 2; } 71%, 100% { z-index: 12; } }
@keyframes cut-z0 { 0%, 70% { z-index: 1; } 71%, 100% { z-index: 11; } }

@keyframes sig-top-9 {
  0% { transform: translate(0, 0); }
  20% { transform: translate(120rpx, 0); }
  34% { transform: translate(0, -70rpx) rotate(-5deg); }
  46%, 100% { transform: translate(-120rpx, 4rpx) rotate(0deg); }
}
@keyframes sig-top-8 {
  0% { transform: translate(0, 3rpx); }
  20% { transform: translate(120rpx, 3rpx); }
  34% { transform: translate(2rpx, -66rpx) rotate(-5deg); }
  46%, 100% { transform: translate(-120rpx, 8rpx) rotate(0deg); }
}
@keyframes sig-top-7 {
  0% { transform: translate(0, 3rpx); }
  20% { transform: translate(120rpx, 3rpx); }
  34% { transform: translate(4rpx, -62rpx) rotate(-5deg); }
  46%, 100% { transform: translate(-120rpx, 12rpx) rotate(0deg); }
}
@keyframes sig-top-6 {
  0% { transform: translate(3rpx, 6rpx); }
  20% { transform: translate(122rpx, 6rpx); }
  34% { transform: translate(6rpx, -58rpx) rotate(-5deg); }
  46%, 100% { transform: translate(-122rpx, 16rpx) rotate(0deg); }
}
@keyframes sig-top-5 {
  0% { transform: translate(3rpx, 6rpx); }
  20% { transform: translate(122rpx, 6rpx); }
  34% { transform: translate(8rpx, -54rpx) rotate(-5deg); }
  46%, 100% { transform: translate(-122rpx, 20rpx) rotate(0deg); }
}
@keyframes cut-sig-card {
  0% { transform: translate(3rpx, 9rpx); }
  20%, 46% { transform: translate(122rpx, 9rpx); }
  58% { transform: translate(168rpx, -30rpx) rotate(-8deg); }
  70%, 100% { transform: translate(214rpx, -18rpx) rotate(-4deg); }
}
@keyframes cut-sig-z { 0%, 48% { z-index: 5; } 49%, 100% { z-index: 20; } }
@keyframes cut-sig-cover-3 {
  0% { transform: translate(3rpx, 12rpx); }
  20%, 68% { transform: translate(122rpx, 12rpx); }
  84% { transform: translate(0, -32rpx) rotate(-2deg); }
  100% { transform: translate(-124rpx, -12rpx) rotate(0deg); }
}
@keyframes cut-sig-cover-2 {
  0% { transform: translate(6rpx, 12rpx); }
  20%, 68% { transform: translate(124rpx, 12rpx); }
  84% { transform: translate(6rpx, -26rpx) rotate(-1deg); }
  100% { transform: translate(-124rpx, -8rpx) rotate(0deg); }
}
@keyframes cut-sig-cover-1 {
  0% { transform: translate(6rpx, 15rpx); }
  20%, 68% { transform: translate(126rpx, 15rpx); }
  84% { transform: translate(10rpx, -20rpx) rotate(0deg); }
  100% { transform: translate(-122rpx, -4rpx) rotate(0deg); }
}
@keyframes cut-sig-cover-0 {
  0% { transform: translate(6rpx, 18rpx); }
  20%, 68% { transform: translate(126rpx, 18rpx); }
  84% { transform: translate(14rpx, -14rpx) rotate(0deg); }
  100% { transform: translate(-122rpx, 0) rotate(0deg); }
}
@keyframes sig-z3 { 0%, 76% { z-index: 4; } 77%, 100% { z-index: 14; } }
@keyframes sig-z2 { 0%, 76% { z-index: 3; } 77%, 100% { z-index: 13; } }
@keyframes sig-z1 { 0%, 76% { z-index: 2; } 77%, 100% { z-index: 12; } }
@keyframes sig-z0 { 0%, 76% { z-index: 1; } 77%, 100% { z-index: 11; } }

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
  .leaf,
  .deck-shadow,
  .deck.cutting .leaf,
  .deck.cutting-sig .leaf {
    animation: none !important;
    transition: none !important;
  }
}

</style>
