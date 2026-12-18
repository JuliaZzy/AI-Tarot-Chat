<!-- Generated from miniprogram/components/nav-bar/nav-bar; edit the source and run npm run sync. -->
<template>
<view class="bar" :style="&quot;padding-top: &quot; + (statusBar) + &quot;px; padding-right: &quot; + (padRight) + &quot;px&quot;">
  <view class="row">
    <template v-if="brand">
      <view class="brand">
        <text class="spark">✦</text>
        <text class="brand-name serif">秘境塔罗</text>
      </view>
    </template>
    <template v-else>
      <view v-if="showBack" class="icon" hover-class="pressed" @tap="onBack">‹</view>
      <view v-else class="icon ghost"></view>
      <text class="title serif">{{title}}</text>
    </template>
    <view class="end">
      <view v-if="!brand &amp;&amp; showBookmark" class="icon" hover-class="pressed" @tap="onBookmark">☆</view>
      <text v-else-if="!brand &amp;&amp; rightText" class="count mono">{{rightText}}</text>
      <view :class="&quot;icon speaker &quot; + (musicOn ? 'on' : '')" hover-class="pressed" @touchstart.stop="keepMusic" @tap.stop="onMusic">
        <view class="horn">
          <view class="horn-base"></view>
          <view class="horn-cone"></view>
          <view v-if="musicOn" class="horn-wave near"></view>
          <view v-if="musicOn" class="horn-wave far"></view>
          <view v-else class="horn-slash"></view>
        </view>
      </view>
    </view>
  </view>
</view>
<view :style="&quot;height: &quot; + (spacer) + &quot;px&quot;"></view>

</template>
<script>
import { defineComponent } from '../../platform/legacy'

import music from "../../utils/music"

const definition = defineComponent({
  properties: {
    title: { type: String, value: "" },
    brand: { type: Boolean, value: false },
    showBack: { type: Boolean, value: false },
    backHome: { type: Boolean, value: false },
    showBookmark: { type: Boolean, value: false },
    rightText: { type: String, value: "" },
  },
  data: {
    statusBar: 20,
    spacer: 64,
    padRight: 16,
    musicOn: true,
  },
  lifetimes: {
    attached() {
      const info = uni.getWindowInfo ? uni.getWindowInfo() : uni.getSystemInfoSync()
      const statusBar = info.statusBarHeight || 20
      const menu = uni.getMenuButtonBoundingClientRect ? uni.getMenuButtonBoundingClientRect() : null
      const width = info.windowWidth || 375
      let padRight = 16
      if (menu && menu.left > 0 && menu.left < width) padRight = Math.max(16, width - menu.left + 8)
      this.setData({ statusBar, spacer: statusBar + 44, padRight, musicOn: music.isOn() })
    },
  },
  pageLifetimes: {
    show() {
      if (this.data.musicOn !== music.isOn()) this.setData({ musicOn: music.isOn() })
    },
  },
  methods: {
    onBack() {
      if (this._leaving) return
      this.triggerEvent("back")
      const go = () => {
        if (this.properties.backHome) {
          uni.reLaunch({ url: "/pages/home/home" })
          return
        }
        uni.navigateBack({
          fail() {
            uni.reLaunch({ url: "/pages/home/home" })
          },
        })
      }
      const page = (getCurrentPages().slice(-1)[0]?.$vm || getCurrentPages().slice(-1)[0])
      if (!page || !page.data || page.data.motion !== "page-enter") {
        go()
        return
      }
      this._leaving = true
      page.setData({ motion: "page-leave" })
      setTimeout(go, 620)
    },
    onHistory() {
      this.triggerEvent("history")
    },
    onBookmark() {
      this.triggerEvent("bookmark")
    },
    keepMusic() {},
    onMusic() {
      this.setData({ musicOn: music.toggle() })
    },
  },
})

definition.components = {  }
export default definition
</script>
<style scoped>
.bar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 40;
  transform: none;
  background: rgba(15, 20, 19, 0.96);
  padding-left: 40rpx;
  box-sizing: border-box;
}

.row {
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.brand {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.spark {
  color: #e9c176;
  font-size: 36rpx;
}

.brand-name,
.title {
  color: #dfe3e1;
  font-size: 40rpx;
  font-weight: 600;
  letter-spacing: 2rpx;
  font-family: "Songti SC", "STSong", "Noto Serif SC", serif;
}

.title {
  font-size: 36rpx;
  max-width: 380rpx;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.icon {
  width: 72rpx;
  height: 72rpx;
  border-radius: 999rpx;
  border: 1px solid rgba(65, 72, 70, 0.9);
  background: #1c2120;
  color: #c1c8c5;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 34rpx;
}

.icon.ghost {
  background: transparent;
  border-color: transparent;
}

.end {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12rpx;
  flex-shrink: 0;
}

.count {
  color: #e9c176;
  font-size: 22rpx;
  min-width: 72rpx;
  text-align: right;
}

.speaker.on {
  border-color: rgba(233, 193, 118, 0.7);
  color: #e9c176;
}

.horn {
  position: relative;
  width: 40rpx;
  height: 28rpx;
}

.horn-base {
  position: absolute;
  left: 0;
  top: 8rpx;
  width: 8rpx;
  height: 12rpx;
  background: currentColor;
  border-radius: 1rpx 0 0 1rpx;
}

.horn-cone {
  position: absolute;
  left: 6rpx;
  top: 0;
  width: 0;
  height: 12rpx;
  border-style: solid;
  border-width: 8rpx 16rpx 8rpx 0;
  border-color: transparent currentColor transparent transparent;
}

.horn-wave {
  position: absolute;
  border: 2rpx solid currentColor;
  border-left-color: transparent;
  border-radius: 0 40rpx 40rpx 0;
  box-sizing: border-box;
}

.horn-wave.near {
  width: 6rpx;
  height: 12rpx;
  right: 8rpx;
  top: 8rpx;
}

.horn-wave.far {
  width: 8rpx;
  height: 20rpx;
  right: 0;
  top: 4rpx;
}

.horn-slash {
  position: absolute;
  right: 2rpx;
  top: 2rpx;
  width: 2rpx;
  height: 24rpx;
  background: currentColor;
  border-radius: 2rpx;
  transform: rotate(32deg);
  transform-origin: center;
}

.pressed {
  opacity: 0.72;
}

</style>
