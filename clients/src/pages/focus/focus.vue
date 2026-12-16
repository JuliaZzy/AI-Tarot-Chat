<!-- Generated from miniprogram/pages/focus/focus; edit the source and run npm run sync. -->
<template>
<view class="page">
  <nav-bar title="默念" :show-back="(true)" />
  <view :class="&quot;flow &quot; + (motion)">
    <text class="kicker mono">与牌对齐</text>
    <text class="title serif">把这句话默念三遍</text>
    <view class="mantra">
      <text class="mark">✦</text>
      <text class="mantra-text serif">{{focus}}</text>
    </view>
    <text class="oracle">{{line}}</text>
    <view class="grow"></view>
    <view class="count-wrap">
      <text class="count serif">{{left}}</text>
      <text class="count-label">秒后抽牌</text>
    </view>
    <view class="track">
      <view class="fill" :style="&quot;width: &quot; + (bar) + &quot;%;&quot;"></view>
    </view>
  </view>
  <veil />
</view>

</template>
<script>
import { definePage } from '../../platform/legacy'
import C0 from '../../components/nav-bar/nav-bar.vue'
import C1 from '../../components/veil/veil.vue'
const SECONDS = 18

const LINES = [
  "闭上眼。让这句话落进呼吸里，牌会照见你真正在问的事。",
  "先把想要的结果放下。你只要把这句话，再念清楚一遍。",
  "这一阵静默，是你和宇宙之间的连接。牌在听。",
  "意念所至，牌序已在暗中排好。你只需默念。",
  "三次默念，是三次把问题交出去。不必急着要答案。",
  "吸气时记住这句话，呼气时把它交给牌。",
  "心静下来的这一刻，你已经和更高处的指引连上了。",
  "别追问结局。先让这句话在胸口停住。",
  "牌是一面镜子。你念出的这一句，会从镜子里走回来。",
  "把杂念放下。只留这一句，与宇宙对齐。",
  "星辰已经就位。你要做的，只是把问题说全。",
  "这一次呼吸，是你与牌的约定。念完三遍，再伸手。",
]

const definition = definePage({
  data: {
    motion: "",
    focus: "",
    line: "",
    left: SECONDS,
    bar: 100,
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
    const line = LINES[Math.floor(Math.random() * LINES.length)]
    this.setData({
      focus: (ritual.focus || ritual.question).trim(),
      line,
      left: SECONDS,
      bar: 100,
      motion: "page-enter",
    })
    this._end = Date.now() + SECONDS * 1000
    this._timer = setInterval(() => this.tick(), 200)
  },
  onUnload() {
    if (this._timer) clearInterval(this._timer)
  },
  tick() {
    if (this._gone) return
    const remain = Math.max(0, this._end - Date.now())
    const left = Math.ceil(remain / 1000)
    const bar = (remain / (SECONDS * 1000)) * 100
    this.setData({ left, bar: Number(bar.toFixed(1)) })
    if (remain <= 0) this.goDraw()
  },
  goDraw() {
    if (this._gone) return
    this._gone = true
    if (this._timer) clearInterval(this._timer)
    uni.redirectTo({ url: "/pages/draw/draw" })
  },
})

definition.components = { "nav-bar": C0, "veil": C1 }
export default definition
</script>
<style scoped>
.page {
  min-height: 100vh;
  box-sizing: border-box;
}

.flow {
  min-height: 72vh;
  display: flex;
  flex-direction: column;
  padding: 16rpx 40rpx calc(48rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}

.title {
  display: block;
  margin-top: 12rpx;
  color: #e9c176;
  font-size: 52rpx;
  line-height: 64rpx;
  font-weight: 600;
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
}

.mantra-text {
  color: #f3dcaf;
  font-size: 44rpx;
  line-height: 64rpx;
  font-weight: 600;
}

.oracle {
  display: block;
  margin-top: 36rpx;
  color: #c1c8c5;
  font-size: 28rpx;
  line-height: 46rpx;
  text-align: center;
}

.grow {
  flex: 1;
  min-height: 48rpx;
}

.count-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
  margin-bottom: 28rpx;
}

.count {
  color: #e9c176;
  font-size: 112rpx;
  line-height: 1;
  font-weight: 600;
}

.count-label {
  color: #8b9290;
  font-size: 24rpx;
  line-height: 36rpx;
  letter-spacing: 2rpx;
}

.track {
  height: 6rpx;
  border-radius: 999rpx;
  background: rgba(65, 72, 70, 0.9);
  overflow: hidden;
}

.fill {
  height: 100%;
  border-radius: 999rpx;
  background: linear-gradient(90deg, #adcdc6, #e9c176);
  transition: width 480ms linear;
}

</style>
