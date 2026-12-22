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
    this.finishShuffle()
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
      sessionId: (ritual.drawId && ritual.drawSessionId) || ritual.sessionId || "",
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
    if (this._left || this.data.leaving) return
    // Older servers may ignore the flag; keep the explicit shuffle as a fallback.
    this._initialShuffleReady = data.state === "shuffled"
    const ritual = getApp().globalData.ritual || {}
    ritual.drawId = data.draw_id
    ritual.drawToken = data.token || ""
    // A new online session is only persisted after all cards are picked.
    ritual.drawSessionId = data.session_id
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
    // Keep the original split, staggered riffle and square-up choreography.
    return new Promise((resolve) => {
      this._shuffleDone = resolve
      const steps = [["split", 300], ["riffle", 580], ["square", 260], ["", 40]]
      const run = (index) => {
        if (this._left || this._shuffleDone !== resolve) return
        const [deckPose, duration] = steps[index]
        this.setData({ deckPose }, () => {
          if (this._left || this._shuffleDone !== resolve) return
          this._motionTimer = setTimeout(() => {
            if (index + 1 < steps.length) run(index + 1)
            else this.finishShuffle()
          }, duration)
        })
      }
      run(0)
    })
  },
  finishShuffle() {
    if (this._motionTimer) clearTimeout(this._motionTimer)
    const done = this._shuffleDone
    this._shuffleDone = null
    if (!this._left && done) this.setData({ deckPose: "" })
    if (done) done()
  },
  async shuffle() {
    if (this.data.leaving || this._shuffleLock) return
    this._shuffleLock = true
    const motion = this.playShuffle()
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
      await motion
      if (!this._left && !this.data.leaving) this.setData({ shuffled: true, note: "洗好了。可以再洗，或切牌" })
    } catch (error) {
      await motion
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
      ritual.drawSessionId = this.data.sessionId
      ritual.cut = true
      ritual.significator = significator
      ritual.mode = "online"
      ritual.drawSpent = false
      getApp().globalData.ritual = ritual
      const pose = significator ? "cutting-sig" : "cutting"
      this.setData({ leaving: true, deckPose: pose, note: "" }, () => {
        this._leaveTimer = setTimeout(() => {
          if (this._left) return
          uni.redirectTo({ url: "/pages/focus/focus" })
        }, significator ? 1460 : 1180)
      })
    } catch (error) {
      api.fail(error.message)
      this.setData({ busy: false })
    }
  },
  enterOffline() {
    if (this.data.leaving || this.data.busy) return
    this.setData({ leaving: true })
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
  transition: width 480ms ease, transform 480ms ease, opacity 480ms ease;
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
  transform: translateX(-50%) scaleX(2.4);
  opacity: 0.4;
}

.leaf {
  position: absolute;
  top: 0;
  left: 0;
  z-index: var(--z);
  width: 72rpx;
  height: 108rpx;
  border-radius: 6rpx;
  overflow: hidden;
  transform-origin: 50% 100%;
  transition: transform 280ms cubic-bezier(0.22, 0.75, 0.24, 1);
  transform: translate3d(calc(var(--x) * 1rpx), calc(var(--y) * 1rpx), 0);
  box-shadow: 0 6rpx 12rpx rgba(0, 0, 0, 0.28);
}
/* Scalar offsets keep zero values valid inside calc after rpx conversion. */
.i0 { --x: 6; --y: 18; --z: 1; }
.i1 { --x: 6; --y: 15; --z: 2; }
.i2 { --x: 6; --y: 12; --z: 3; }
.i3 { --x: 3; --y: 12; --z: 4; }
.i4 { --x: 3; --y: 9; --z: 5; }
.i5 { --x: 3; --y: 6; --z: 6; }
.i6 { --x: 3; --y: 6; --z: 7; }
.i7 { --x: 0; --y: 3; --z: 8; }
.i8 { --x: 0; --y: 3; --z: 9; }
.i9 { --x: 0; --y: 0; --z: 10; }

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

/* Lift and travel follow a single arc. The next packet starts before this one lands. */
.deck.cutting .leaf,
.deck.cutting-sig .leaf {
  will-change: transform;
  transform-origin: 50% 50%;
  transition: none;
  animation: cut-top 620ms linear forwards;
}

.deck.cutting .i0,
.deck.cutting .i1,
.deck.cutting .i2,
.deck.cutting .i3,
.deck.cutting .i4,
.deck.cutting-sig .i0,
.deck.cutting-sig .i1,
.deck.cutting-sig .i2,
.deck.cutting-sig .i3 {
  animation: cut-cover 780ms linear 340ms both, cut-stack 780ms step-end 340ms both;
}

.deck.cutting-sig .i0,
.deck.cutting-sig .i1,
.deck.cutting-sig .i2,
.deck.cutting-sig .i3 {
  animation-delay: 620ms;
}

.deck.cutting-sig .i4 {
  animation: cut-significator 440ms linear 380ms both;
}

@keyframes cut-top {
  0% { transform: translate3d(calc(var(--x) * 1rpx + -0.000rpx), calc(var(--y) * 1rpx + 0.000rpx), 0) rotate(-0.000deg); }
  5% { transform: translate3d(calc(var(--x) * 1rpx + -0.798rpx), calc(var(--y) * 1rpx + -1.190rpx), 0) rotate(-0.114deg); }
  10% { transform: translate3d(calc(var(--x) * 1rpx + -3.080rpx), calc(var(--y) * 1rpx + -4.591rpx), 0) rotate(-0.439deg); }
  15% { transform: translate3d(calc(var(--x) * 1rpx + -6.683rpx), calc(var(--y) * 1rpx + -9.909rpx), 0) rotate(-0.948deg); }
  20% { transform: translate3d(calc(var(--x) * 1rpx + -11.440rpx), calc(var(--y) * 1rpx + -16.743rpx), 0) rotate(-1.605deg); }
  25% { transform: translate3d(calc(var(--x) * 1rpx + -17.188rpx), calc(var(--y) * 1rpx + -24.529rpx), 0) rotate(-2.357deg); }
  30% { transform: translate3d(calc(var(--x) * 1rpx + -23.760rpx), calc(var(--y) * 1rpx + -32.518rpx), 0) rotate(-3.138deg); }
  35% { transform: translate3d(calc(var(--x) * 1rpx + -30.992rpx), calc(var(--y) * 1rpx + -39.821rpx), 0) rotate(-3.870deg); }
  40% { transform: translate3d(calc(var(--x) * 1rpx + -38.720rpx), calc(var(--y) * 1rpx + -45.507rpx), 0) rotate(-4.469deg); }
  45% { transform: translate3d(calc(var(--x) * 1rpx + -46.778rpx), calc(var(--y) * 1rpx + -48.754rpx), 0) rotate(-4.863deg); }
  50% { transform: translate3d(calc(var(--x) * 1rpx + -55.000rpx), calc(var(--y) * 1rpx + -49.000rpx), 0) rotate(-5.000deg); }
  55% { transform: translate3d(calc(var(--x) * 1rpx + -63.223rpx), calc(var(--y) * 1rpx + -46.063rpx), 0) rotate(-4.863deg); }
  60% { transform: translate3d(calc(var(--x) * 1rpx + -71.280rpx), calc(var(--y) * 1rpx + -40.179rpx), 0) rotate(-4.469deg); }
  65% { transform: translate3d(calc(var(--x) * 1rpx + -79.008rpx), calc(var(--y) * 1rpx + -31.964rpx), 0) rotate(-3.870deg); }
  70% { transform: translate3d(calc(var(--x) * 1rpx + -86.240rpx), calc(var(--y) * 1rpx + -22.294rpx), 0) rotate(-3.138deg); }
  75% { transform: translate3d(calc(var(--x) * 1rpx + -92.812rpx), calc(var(--y) * 1rpx + -12.154rpx), 0) rotate(-2.357deg); }
  80% { transform: translate3d(calc(var(--x) * 1rpx + -98.560rpx), calc(var(--y) * 1rpx + -2.487rpx), 0) rotate(-1.605deg); }
  85% { transform: translate3d(calc(var(--x) * 1rpx + -103.317rpx), calc(var(--y) * 1rpx + 5.904rpx), 0) rotate(-0.948deg); }
  90% { transform: translate3d(calc(var(--x) * 1rpx + -106.920rpx), calc(var(--y) * 1rpx + 12.401rpx), 0) rotate(-0.439deg); }
  95% { transform: translate3d(calc(var(--x) * 1rpx + -109.203rpx), calc(var(--y) * 1rpx + 16.549rpx), 0) rotate(-0.114deg); }
  100% { transform: translate3d(calc(var(--x) * 1rpx + -110.000rpx), calc(var(--y) * 1rpx + 18.000rpx), 0) rotate(-0.000deg); }
}

@keyframes cut-cover {
  0% { transform: translate3d(calc(var(--x) * 1rpx + -0.000rpx), calc(var(--y) * 1rpx + -0.000rpx), 0) rotate(-0.000deg); }
  5% { transform: translate3d(calc(var(--x) * 1rpx + -0.798rpx), calc(var(--y) * 1rpx + -1.770rpx), 0) rotate(-0.091deg); }
  10% { transform: translate3d(calc(var(--x) * 1rpx + -3.080rpx), calc(var(--y) * 1rpx + -6.829rpx), 0) rotate(-0.351deg); }
  15% { transform: translate3d(calc(var(--x) * 1rpx + -6.683rpx), calc(var(--y) * 1rpx + -14.752rpx), 0) rotate(-0.759deg); }
  20% { transform: translate3d(calc(var(--x) * 1rpx + -11.440rpx), calc(var(--y) * 1rpx + -24.980rpx), 0) rotate(-1.284deg); }
  25% { transform: translate3d(calc(var(--x) * 1rpx + -17.188rpx), calc(var(--y) * 1rpx + -36.753rpx), 0) rotate(-1.886deg); }
  30% { transform: translate3d(calc(var(--x) * 1rpx + -23.760rpx), calc(var(--y) * 1rpx + -49.082rpx), 0) rotate(-2.511deg); }
  35% { transform: translate3d(calc(var(--x) * 1rpx + -30.992rpx), calc(var(--y) * 1rpx + -60.800rpx), 0) rotate(-3.096deg); }
  40% { transform: translate3d(calc(var(--x) * 1rpx + -38.720rpx), calc(var(--y) * 1rpx + -70.693rpx), 0) rotate(-3.575deg); }
  45% { transform: translate3d(calc(var(--x) * 1rpx + -46.778rpx), calc(var(--y) * 1rpx + -77.678rpx), 0) rotate(-3.890deg); }
  50% { transform: translate3d(calc(var(--x) * 1rpx + -55.000rpx), calc(var(--y) * 1rpx + -81.000rpx), 0) rotate(-4.000deg); }
  55% { transform: translate3d(calc(var(--x) * 1rpx + -63.223rpx), calc(var(--y) * 1rpx + -80.369rpx), 0) rotate(-3.890deg); }
  60% { transform: translate3d(calc(var(--x) * 1rpx + -71.280rpx), calc(var(--y) * 1rpx + -76.021rpx), 0) rotate(-3.575deg); }
  65% { transform: translate3d(calc(var(--x) * 1rpx + -79.008rpx), calc(var(--y) * 1rpx + -68.657rpx), 0) rotate(-3.096deg); }
  70% { transform: translate3d(calc(var(--x) * 1rpx + -86.240rpx), calc(var(--y) * 1rpx + -59.306rpx), 0) rotate(-2.511deg); }
  75% { transform: translate3d(calc(var(--x) * 1rpx + -92.812rpx), calc(var(--y) * 1rpx + -49.128rpx), 0) rotate(-1.886deg); }
  80% { transform: translate3d(calc(var(--x) * 1rpx + -98.560rpx), calc(var(--y) * 1rpx + -39.236rpx), 0) rotate(-1.284deg); }
  85% { transform: translate3d(calc(var(--x) * 1rpx + -103.317rpx), calc(var(--y) * 1rpx + -30.565rpx), 0) rotate(-0.759deg); }
  90% { transform: translate3d(calc(var(--x) * 1rpx + -106.920rpx), calc(var(--y) * 1rpx + -23.821rpx), 0) rotate(-0.351deg); }
  95% { transform: translate3d(calc(var(--x) * 1rpx + -109.203rpx), calc(var(--y) * 1rpx + -19.509rpx), 0) rotate(-0.091deg); }
  100% { transform: translate3d(calc(var(--x) * 1rpx + -110.000rpx), calc(var(--y) * 1rpx + -18.000rpx), 0) rotate(-0.000deg); }
}

@keyframes cut-significator {
  0% { transform: translate3d(calc(var(--x) * 1rpx + 0.000rpx), calc(var(--y) * 1rpx + -0.000rpx), 0) rotate(-0.000deg); }
  5% { transform: translate3d(calc(var(--x) * 1rpx + 0.841rpx), calc(var(--y) * 1rpx + -0.656rpx), 0) rotate(-0.137deg); }
  10% { transform: translate3d(calc(var(--x) * 1rpx + 3.248rpx), calc(var(--y) * 1rpx + -2.532rpx), 0) rotate(-0.527deg); }
  15% { transform: translate3d(calc(var(--x) * 1rpx + 7.047rpx), calc(var(--y) * 1rpx + -5.471rpx), 0) rotate(-1.138deg); }
  20% { transform: translate3d(calc(var(--x) * 1rpx + 12.064rpx), calc(var(--y) * 1rpx + -9.272rpx), 0) rotate(-1.926deg); }
  25% { transform: translate3d(calc(var(--x) * 1rpx + 18.125rpx), calc(var(--y) * 1rpx + -13.660rpx), 0) rotate(-2.828deg); }
  30% { transform: translate3d(calc(var(--x) * 1rpx + 25.056rpx), calc(var(--y) * 1rpx + -18.284rpx), 0) rotate(-3.766deg); }
  35% { transform: translate3d(calc(var(--x) * 1rpx + 32.683rpx), calc(var(--y) * 1rpx + -22.731rpx), 0) rotate(-4.644deg); }
  40% { transform: translate3d(calc(var(--x) * 1rpx + 40.832rpx), calc(var(--y) * 1rpx + -26.570rpx), 0) rotate(-5.363deg); }
  45% { transform: translate3d(calc(var(--x) * 1rpx + 49.329rpx), calc(var(--y) * 1rpx + -29.417rpx), 0) rotate(-5.835deg); }
  50% { transform: translate3d(calc(var(--x) * 1rpx + 58.000rpx), calc(var(--y) * 1rpx + -31.000rpx), 0) rotate(-6.000deg); }
  55% { transform: translate3d(calc(var(--x) * 1rpx + 66.671rpx), calc(var(--y) * 1rpx + -31.211rpx), 0) rotate(-5.835deg); }
  60% { transform: translate3d(calc(var(--x) * 1rpx + 75.168rpx), calc(var(--y) * 1rpx + -30.122rpx), 0) rotate(-5.363deg); }
  65% { transform: translate3d(calc(var(--x) * 1rpx + 83.317rpx), calc(var(--y) * 1rpx + -27.969rpx), 0) rotate(-4.644deg); }
  70% { transform: translate3d(calc(var(--x) * 1rpx + 90.944rpx), calc(var(--y) * 1rpx + -25.100rpx), 0) rotate(-3.766deg); }
  75% { transform: translate3d(calc(var(--x) * 1rpx + 97.875rpx), calc(var(--y) * 1rpx + -21.910rpx), 0) rotate(-2.828deg); }
  80% { transform: translate3d(calc(var(--x) * 1rpx + 103.936rpx), calc(var(--y) * 1rpx + -18.776rpx), 0) rotate(-1.926deg); }
  85% { transform: translate3d(calc(var(--x) * 1rpx + 108.953rpx), calc(var(--y) * 1rpx + -16.013rpx), 0) rotate(-1.138deg); }
  90% { transform: translate3d(calc(var(--x) * 1rpx + 112.752rpx), calc(var(--y) * 1rpx + -13.860rpx), 0) rotate(-0.527deg); }
  95% { transform: translate3d(calc(var(--x) * 1rpx + 115.159rpx), calc(var(--y) * 1rpx + -12.482rpx), 0) rotate(-0.137deg); }
  100% { transform: translate3d(calc(var(--x) * 1rpx + 116.000rpx), calc(var(--y) * 1rpx + -12.000rpx), 0) rotate(-0.000deg); }
}

@keyframes cut-stack {
  0% { z-index: var(--z); }
  20%, 100% { z-index: calc(var(--z) + 10); }
}

.pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20rpx;
  margin-top: 12rpx;
}

.pair .btn-secondary,
.pair .btn-primary {
  width: 100%;
  min-width: 0;
  height: 88rpx;
  box-sizing: border-box;
  padding: 0 24rpx;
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
