<!-- Generated from miniprogram/components/ritual-wait/ritual-wait; edit the source and run npm run sync. -->
<template>
<view v-if="cover" class="wait cover" @touchmove.stop="noop">
  <view class="mark">
    <view class="halo"></view>
    <view class="card"><card-back /></view>
  </view>
  <text v-if="label" class="label">{{label}}</text>
</view>
<view v-else-if="compact" class="wait compact">
  <view class="mark">
    <view class="halo"></view>
    <text class="spark">✦</text>
  </view>
  <text v-if="label" class="label">{{label}}</text>
</view>
<view v-else class="wait">
  <view class="mark">
    <view class="halo"></view>
    <view class="card"><card-back /></view>
  </view>
  <text v-if="label" class="label">{{label}}</text>
</view>

</template>
<script>
import { defineComponent } from '../../platform/legacy'
import C0 from '../../components/card-back/card-back.vue'
const definition = defineComponent({
  properties: {
    label: { type: String, value: "" },
    cover: { type: Boolean, value: false },
    compact: { type: Boolean, value: false },
  },
  methods: {
    noop() {},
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

  .halo {
    opacity: 0.7;
  }
}

</style>
