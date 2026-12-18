<!-- Generated from miniprogram/components/ritual-wait/ritual-wait; edit the source and run npm run sync. -->
<template>
<view v-if="cover" class="wait cover" @touchmove.stop="noop">
  <view class="mark">
    <view class="halo"></view>
    <view class="card"><card-back /></view>
  </view>
  <text v-if="cycle ? shown : label" :class="&quot;label line &quot; + (cycle ? phase : '')">{{cycle ? shown + dots : label}}</text>
</view>
<view v-else-if="compact" class="wait compact">
  <view class="mark">
    <view class="halo"></view>
    <text class="spark">✦</text>
  </view>
  <text v-if="cycle ? shown : label" :class="&quot;label line &quot; + (cycle ? phase : '')">{{cycle ? shown + dots : label}}</text>
</view>
<view v-else class="wait">
  <view class="mark">
    <view class="halo"></view>
    <view class="card"><card-back /></view>
  </view>
  <text v-if="cycle ? shown : label" :class="&quot;label line &quot; + (cycle ? phase : '')">{{cycle ? shown + dots : label}}</text>
</view>

</template>
<script>
import { defineComponent } from '../../platform/legacy'
import C0 from '../../components/card-back/card-back.vue'
const LOADING_LINES = [
  "占卜师正在翻看你的牌",
  "烛火晃了一下，牌面渐渐清晰",
  "牌在低声交谈，占卜师在认真听",
  "占卜师泡了杯茶，正在慢慢琢磨",
  "星星们在开小会，马上出结论",
  "夜灯调亮了一点，正在看清牌面",
  "正在连接牌的故事",
  "宇宙的提示有点长，占卜师正在翻译成人话",
  "占卜师对着牌面点了点头",
  "正在翻阅古老的牌义手册",
  "好牌值得慢慢读，再等一下下",
  "牌面信息有点多，占卜师正在整理",
]

const definition = defineComponent({
  properties: {
    label: { type: String, value: "" },
    cover: { type: Boolean, value: false },
    compact: { type: Boolean, value: false },
    cycle: { type: Boolean, value: false },
  },
  data: {
    shown: "",
    dots: ".",
    phase: "in",
  },
  lifetimes: {
    attached() {
      if (this.data.cycle) this.startCycle()
    },
    detached() {
      this.stopCycle()
    },
  },
  methods: {
    noop() {},
    startCycle() {
      this.stopCycle()
      this._index = Math.floor(Math.random() * LOADING_LINES.length)
      this._dots = 1
      this.setData({ shown: LOADING_LINES[this._index], dots: ".", phase: "in" })
      this._dotTimer = setInterval(() => {
        this._dots = this._dots >= 6 ? 1 : this._dots + 1
        this.setData({ dots: ".".repeat(this._dots) })
      }, 400)
      this._lineTimer = setInterval(() => {
        this.setData({ phase: "out" })
        this._swapTimer = setTimeout(() => {
          let next = this._index
          while (LOADING_LINES.length > 1 && next === this._index) {
            next = Math.floor(Math.random() * LOADING_LINES.length)
          }
          this._index = next
          this.setData({ shown: LOADING_LINES[this._index], phase: "in" })
        }, 520)
      }, 4000)
    },
    stopCycle() {
      if (this._dotTimer) clearInterval(this._dotTimer)
      if (this._lineTimer) clearInterval(this._lineTimer)
      if (this._swapTimer) clearTimeout(this._swapTimer)
      this._dotTimer = null
      this._lineTimer = null
      this._swapTimer = null
    },
  },
})

definition.components = { "card-back": C0 }
export default definition
</script>
<style scoped>
.wait {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 28rpx;
  padding: 48rpx 0;
}

.cover {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 50;
  justify-content: center;
  padding: 40rpx;
  background: rgba(10, 15, 14, 0.82);
  animation: veil-in 880ms cubic-bezier(0.4, 0, 0.15, 1);
}

.compact {
  flex-direction: row;
  justify-content: flex-start;
  gap: 12rpx;
  padding: 0;
}

.mark {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
}

.card {
  width: 144rpx;
  animation: card-rest 3.8s ease-in-out infinite;
}

.halo {
  position: absolute;
  top: -16rpx;
  right: -16rpx;
  bottom: -16rpx;
  left: -16rpx;
  border-radius: 20rpx;
  border: 2rpx solid rgba(233, 193, 118, 0.85);
  animation: halo 3.8s ease-in-out infinite;
}

.compact .mark {
  width: 36rpx;
  height: 36rpx;
}

.compact .halo {
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  border-radius: 8rpx;
}

.spark {
  position: relative;
  color: #e9c176;
  font-size: 28rpx;
  line-height: 1;
}

.label {
  color: #c1c8c5;
  font-size: 28rpx;
  line-height: 44rpx;
  text-align: center;
}

.line {
  transition: opacity 480ms ease;
}

.line.out {
  opacity: 0;
}

.compact .label {
  font-size: 26rpx;
  line-height: 36rpx;
}

@keyframes card-rest {
  0%,
  100% { transform: rotate(-1.5deg); }
  50% { transform: rotate(1.5deg); }
}

@keyframes halo {
  0%,
  100% { opacity: 0.28; }
  50% { opacity: 0.9; }
}

@keyframes veil-in {
  from { opacity: 0; }
  to { opacity: 1; }
}

@media (prefers-reduced-motion: reduce) {
  .card,
  .halo,
  .cover {
    animation: none !important;
  }

  .line {
    transition: none;
  }

  .halo {
    opacity: 0.7;
  }
}

</style>
