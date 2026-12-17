<!-- Generated from miniprogram/pages/focus/focus; edit the source and run npm run sync. -->
<template>
<view class="page">
  <nav-bar title="默念" :show-back="(true)" />
  <view :class="&quot;flow &quot; + (motion)" v-if="!crisis">
    <text class="lead">{{intro}}</text>
    <view class="grow"></view>
    <view class="mantra">
      <text class="mark">你的问题</text>
      <view v-if="settling" class="breath"></view>
      <template v-else>
        <textarea v-if="editing" class="mantra-edit serif" maxlength="40" :value="(draft)" :focus="(editing)" @input="onDraft" />
        <text v-else :class="&quot;mantra-text serif &quot; + (shown ? 'in' : '')">「{{focus}}」</text>
      </template>
      <text class="count-hint">心里说清楚就好</text>
      <text v-if="shown" class="rephrase" hover-class="pressed" @tap="toggleEdit">{{editing ? '就用这句' : '换个说法'}}</text>
    </view>
    <view class="grow"></view>
    <text class="note">{{outro}}</text>
    <button class="btn-primary block ready" hover-class="pressed" :disabled="(settling)" @tap="goDraw">我念好了</button>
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
  "先停一停，慢慢吸一口气。你想问的，就是下面这一句。",
  "不用急着想答案，只要记住这句话。",
  "让肩膀松下来。接下来这句话，是你想问牌的事。",
  "把今天的嘈杂先放一放，心里只留下这一句。",
]

const OUTRO_LINES = [
  "把问题交出去。不必急着要答案。",
  "这一次呼吸，是你与牌的约定。想好了，再伸手。",
  "星辰已经就位。你要做的，只是把问题说全。",
  "意念至，牌序已在暗中排好。你只需默念。",
  "心静下来的这一刻，牌已经在听了。",
  "念得清楚就好。牌等得起。",
  "不必出声，心里说清楚就好。",
  "心里的话放轻一点。",
  "深呼吸一次，然后点下面的按钮。",
  "问题已经交出去了。接下来，交给牌。",
]

function pickLine(lines, lastIndex) {
  let index = lastIndex
  do {
    index = Math.floor(Math.random() * lines.length)
  } while (lines.length > 1 && index === lastIndex)
  return index
}

const definition = definePage({
  data: {
    motion: "",
    focus: "",
    draft: "",
    editing: false,
    intro: "",
    outro: "",
    settling: false,
    shown: false,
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
    const focus = (ritual.focus || question).trim()
    const needsSummary = question.length > 20 && focus === question
    this.setData({
      intro: INTRO_LINES[pickLine(INTRO_LINES, -1)],
      outro: OUTRO_LINES[pickLine(OUTRO_LINES, -1)],
      focus: needsSummary ? "" : focus,
      settling: needsSummary,
      shown: !needsSummary,
      motion: "page-enter",
    })
    if (needsSummary) this.settle(question)
  },
  async settle(question) {
    try {
      const data = await api.post("/spreads/focus", { question })
      if (data.status === "crisis") {
        this.setData({
          crisis: true,
          crisisMessage: data.message || "先停在这里。塔罗在这个时候帮不上忙。",
          settling: false,
          shown: false,
        })
        return
      }
      const focus = (data.focus || "").trim() || question
      const ritual = getApp().globalData.ritual || {}
      getApp().globalData.ritual = { ...ritual, focus }
      this.setData({ focus, settling: false, shown: true })
    } catch (error) {
      this.setData({ focus: question, settling: false, shown: true })
    }
  },
  onDraft(e) {
    this.setData({ draft: e.detail.value })
  },
  toggleEdit() {
    if (!this.data.shown || this.data.crisis) return
    if (!this.data.editing) {
      this.setData({ editing: true, draft: this.data.focus })
      return
    }
    const next = (this.data.draft || "").trim() || this.data.focus
    const ritual = getApp().globalData.ritual || {}
    getApp().globalData.ritual = { ...ritual, focus: next }
    this.setData({ editing: false, focus: next })
  },
  goDraw() {
    if (this._gone || this.data.settling || this.data.crisis) return
    if (this.data.editing) this.toggleEdit()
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
  color: #c1c8c5;
  font-size: 28rpx;
  line-height: 48rpx;
  text-align: center;
  white-space: pre-line;
}

.lead {
  margin-top: 24rpx;
}

.mantra {
  margin-top: 48rpx;
  padding: 56rpx 36rpx 48rpx;
  border-radius: 28rpx;
  border: 1px solid rgba(233, 193, 118, 0.45);
  background: radial-gradient(circle at 50% 0%, rgba(29, 59, 54, 0.9), rgba(16, 22, 21, 0.96) 70%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24rpx;
  text-align: center;
}

.mark {
  color: #e9c176;
  font-size: 28rpx;
  line-height: 1;
  letter-spacing: 4rpx;
}

.mantra-text,
.mantra-edit {
  color: #f3dcaf;
  font-size: 44rpx;
  line-height: 64rpx;
  font-weight: 600;
}

.mantra-text.in {
  animation: rise-in 0.7s ease;
}

.mantra-edit {
  width: 100%;
  min-height: 128rpx;
  text-align: center;
  background: transparent;
}

.breath {
  width: 144rpx;
  height: 144rpx;
  border-radius: 50%;
  border: 1px solid rgba(233, 193, 118, 0.55);
  background: radial-gradient(circle, rgba(233, 193, 118, 0.28), rgba(233, 193, 118, 0.02) 70%);
  animation: breath 3.2s ease-in-out infinite;
}

.count-hint,
.rephrase {
  color: #adcdc6;
  font-size: 24rpx;
  line-height: 36rpx;
  letter-spacing: 2rpx;
}

.note {
  margin-top: 36rpx;
}

.grow {
  flex: 1;
  min-height: 48rpx;
}

.ready {
  margin-top: 36rpx;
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
