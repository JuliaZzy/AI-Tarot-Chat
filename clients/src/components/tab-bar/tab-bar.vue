<!-- Generated from miniprogram/components/tab-bar/tab-bar; edit the source and run npm run sync. -->
<template>
<view class="dock">
  <view v-for="(item, index) in tabs" :key="item.key" :class="&quot;item &quot; + (current === item.key ? 'on' : '')" :data-key="(item.key)" :data-url="(item.url)" hover-class="pressed" @tap="go">
    <text class="mark">{{item.mark}}</text>
    <text class="label serif">{{item.label}}</text>
  </view>
</view>

</template>
<script>
import { defineComponent } from '../../platform/legacy'

import tabSlide from "../../utils/tab-slide"

const TABS = [
  { key: "ask", label: "问卜", mark: "✦", url: "/pages/home/home" },
  { key: "archive", label: "旧录", mark: "✧", url: "/pages/history/history" },
  { key: "self", label: "本命", mark: "◇", url: "/pages/mine/mine" },
]

const definition = defineComponent({
  properties: {
    current: { type: String, value: "ask" },
  },
  data: {
    tabs: TABS,
  },
  methods: {
    go(e) {
      const key = e.currentTarget.dataset.key
      const url = e.currentTarget.dataset.url
      if (!url || key === this.data.current) return
      tabSlide.open(this.data.current, key, url)
    },
  },
})

definition.components = {  }
export default definition
</script>
<style scoped>
.dock {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 25;
  display: flex;
  background: rgba(15, 20, 19, 0.98);
  border-top: 1px solid rgba(233, 193, 118, 0.28);
  padding: 10rpx 8rpx calc(10rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}

.item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2rpx;
  padding: 8rpx 0 6rpx;
  color: #8b9290;
}

.item.on {
  color: #e9c176;
}

.mark {
  font-size: 22rpx;
  line-height: 28rpx;
}

.label {
  font-size: 24rpx;
  line-height: 34rpx;
  letter-spacing: 4rpx;
}

.item.on .label {
  font-weight: 600;
}

.pressed {
  opacity: 0.72;
}

</style>
