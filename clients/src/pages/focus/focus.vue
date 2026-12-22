<!-- Generated from miniprogram/pages/focus/focus; edit the source and run npm run sync. -->
<template>
<view class="page">
  <nav-bar title="默念" :show-back="(true)" />
  <view :class="&quot;flow &quot; + (motion)" v-if="!crisis">
    <view :class="&quot;mantra &quot; + (focus.length > 25 ? 'original' : '')">
      <view class="ask place">
        <template v-if="focus">
          <text class="mark">请在心里默念3遍你的问题</text>
          <text class="mantra-text serif in">「{{focus}}」</text>
        </template>
        <template v-else>
          <view class="status">
            <text class="mark">占卜师正在总结你的问题</text>
            <text class="mark dots">{{dots}}</text>
          </view>
          <view class="breath"></view>
        </template>
      </view>
      <view class="ask hold">
        <template v-if="focus">
          <text class="mark">请在心里默念3遍你的问题</text>
          <text class="mantra-text">「{{focus}}」</text>
        </template>
        <template v-else>
          <view class="status">
            <text class="mark">占卜师正在总结你的问题</text>
            <text class="mark dots">{{dots}}</text>
          </view>
          <view class="breath"></view>
        </template>
      </view>
      <view class="aside">
        <text class="lead">{{intro}}</text>
        <text class="note">{{outro}}</text>
      </view>
    </view>
    <button class="btn-primary block ready" hover-class="pressed" :disabled="(!focus)" @tap="goDraw">我念好了</button>
  </view>
  <view :class="&quot;flow &quot; + (motion)" v-else>
    <text class="lead">{{crisisMessage}}</text>
    <view class="grow"></view>
    <button class="btn-primary block ready" hover-class="pressed" @tap="goHome">先回到首页</button>
  </view>
  <veil />
</view>

</template>
<script>
import { definePage } from '../../platform/legacy'
import C0 from '../../components/nav-bar/nav-bar.vue'
import C1 from '../../components/veil/veil.vue'
import api from "../../utils/api"

const INTRO_LINES = [
  "闭上眼。让这句话落进呼吸里，牌会照见你真正在问的事。",
  "先把想要的结果放下。你只要把这句话，再念清楚一遍。",
  "把杂念放下。只留这一句，与宇宙对齐。",
  "吸气时记住这句话，呼气时把它交给牌。",
  "别追问结局。先让这句话在胸口停住。",
  "牌是一面镜子。你念出的这一句，会从镜子里走回来。",
  "先停一停，慢慢吸一口气。你想问的，就是这一句。",
  "不用急着想答案，只要记住这句话。",
  "让肩膀松下来。这一句，是你想问牌的事。",
  "把今天的嘈杂先放一放，心里只留下这一句。",
]

const OUTRO_LINES = [
  "把问题轻轻放下，剩下的，交给牌。",
  "与牌约定之前，先让心安静一会儿。",
  "星辰已经就位，只等你把心事交出来。",
  "牌序已在暗中排好，静静等你开口。",
  "牌已经在听了，不必着急，慢慢来。",
  "不必出声，心里想着就好，牌会听见。",
  "心里的话放轻一点，牌自会读懂。",
  "先深呼吸一次，让思绪慢慢沉下来。",
  "问题交出去之前，再看一眼自己的心。",
  "接下来交给牌，你只需要安心等待。",
  "夜色正好，灯还亮着，牌会陪你把心事听完。",
  "不用急着要答案，先让问题在心里站稳。",
  "把此刻最想知道的事，轻轻放在牌面上。",
  "你带着问题而来，牌带着回应而来。",
  "闭上眼睛，想着它，再睁开眼，交给牌。",
]

function pickLine(lines) {
  return lines[Math.floor(Math.random() * lines.length)]
}

function validFocus(question, focus) {
  if (!focus || Array.from(focus).length > 25) return false
  return focus === question || !question.startsWith(focus)
}

const definition = definePage({
  data: {
    motion: "",
    focus: "",
    intro: "",
    outro: "",
    dots: ".",
    settling: false,
    crisis: false,
    crisisMessage: "",
  },
  onLoad() {
    const ritual = getApp().globalData.ritual
    if (!ritual || !ritual.question || !ritual.spreadId) {
      uni.reLaunch({ url: "/pages/home/home" })
      return
    }
    if (ritual.mode !== "offline" && !ritual.cut) {
      uni.redirectTo({ url: "/pages/shuffle/shuffle" })
      return
    }
    const question = ritual.question.trim()
    const intentFocus = ((ritual.intent || {}).short_question || "").trim()
    const cached = (ritual.focus || "").trim()
    const focus = [intentFocus, cached].find((text) => validFocus(question, text))
    // 只有自选牌阵的长问题可能需要单独生成静心短句。
    const recommended = ritual.intent || (ritual.recommendations || []).length
    const needsSummary = !recommended && !focus && Array.from(question).length > 25
    this.setData({
      intro: pickLine(INTRO_LINES),
      outro: pickLine(OUTRO_LINES),
      focus: needsSummary ? "" : (focus || question),
      settling: needsSummary,
      motion: "page-enter",
    })
    if (needsSummary) {
      this.startDots()
      return this.settle(question)
    }
  },
  onUnload() {
    this._left = true
    this.stopDots()
  },
  startDots() {
    this.stopDots()
    let count = 1
    this._dotTimer = setInterval(() => {
      count = count >= 6 ? 1 : count + 1
      this.setData({ dots: ".".repeat(count) })
    }, 400)
  },
  stopDots() {
    if (!this._dotTimer) return
    clearInterval(this._dotTimer)
    this._dotTimer = null
  },
  async settle(question) {
    try {
      const data = await api.post("/spreads/focus", { question })
      if (this._left) return
      if (data.status === "crisis") {
        this.stopDots()
        this.setData({
          crisis: true,
          crisisMessage: data.message || "先停在这里。塔罗在这个时候帮不上忙。",
          settling: false,
        })
        return
      }
      const summary = (data.focus || "").trim()
      const focus = validFocus(question, summary) ? summary : question
      const ritual = getApp().globalData.ritual || {}
      getApp().globalData.ritual = { ...ritual, focus }
      this.stopDots()
      this.setData({ focus, settling: false })
    } catch (error) {
      if (this._left) return
      this.stopDots()
      this.setData({ focus: question, settling: false })
    }
  },
  goDraw() {
    if (this._gone || this.data.settling || !this.data.focus || this.data.crisis) return
    this._gone = true
    uni.redirectTo({ url: "/pages/draw/draw" })
  },
  goHome() {
    uni.reLaunch({ url: "/pages/home/home" })
  },
})

definition.components = { "nav-bar": C0, "veil": C1 }
export default definition
</script>
<style scoped>
.page {
  min-height: 100vh;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
}

.flow {
  flex: 1;
  display: flex;
  flex-direction: column;
  padding: 16rpx 40rpx calc(48rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}

.lead,
.note {
  display: block;
  margin: 0;
  color: #c1c8c5;
  font-size: 28rpx;
  line-height: 48rpx;
  text-align: center;
  white-space: pre-line;
}

.mantra {
  position: relative;
  flex: 1;
  margin-top: 12rpx;
  padding: 64rpx 40rpx;
  border-radius: 28rpx;
  border: 1px solid rgba(233, 193, 118, 0.45);
  background: radial-gradient(circle at 50% 0%, rgba(29, 59, 54, 0.9), rgba(16, 22, 21, 0.96) 70%);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 48rpx;
  text-align: center;
  box-sizing: border-box;
}

.ask {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 48rpx;
}

.ask.place {
  position: absolute;
  left: 40rpx;
  right: 40rpx;
  width: auto;
  top: 38.2%;
  transform: translateY(-50%);
}

.ask.hold {
  visibility: hidden;
}

.original .ask.place {
  position: static;
  transform: none;
  width: 100%;
}

.original .ask.hold {
  display: none;
}

.original .mantra-text {
  font-size: 32rpx;
  line-height: 52rpx;
  word-break: break-all;
}

.aside {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20rpx;
  padding: 14rpx 0;
  box-sizing: content-box;
}

.mark {
  color: #e9c176;
  font-size: 32rpx;
  line-height: 48rpx;
  letter-spacing: 2rpx;
  font-weight: 600;
}

.status {
  display: flex;
  flex-direction: row;
  align-items: baseline;
  justify-content: center;
}

.dots {
  width: 108rpx;
  text-align: left;
  letter-spacing: 1rpx;
}

.mantra-text {
  color: #f3dcaf;
  font-size: 44rpx;
  line-height: 64rpx;
  font-weight: 600;
}

.mantra-text.in {
  animation: rise-in 0.7s ease;
}

.breath {
  width: 144rpx;
  height: 144rpx;
  border-radius: 50%;
  border: 1px solid rgba(233, 193, 118, 0.55);
  background: radial-gradient(circle, rgba(233, 193, 118, 0.28), rgba(233, 193, 118, 0.02) 70%);
  animation: breath 3.2s ease-in-out infinite;
}

.grow {
  flex: 1;
  min-height: 48rpx;
}

.ready {
  flex: none;
  margin-top: 28rpx;
}

@keyframes breath {
  0%,
  100% {
    transform: scale(0.82);
    opacity: 0.45;
  }
  50% {
    transform: scale(1);
    opacity: 1;
  }
}

@keyframes rise-in {
  from {
    opacity: 0;
    transform: translateY(8rpx);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

</style>
