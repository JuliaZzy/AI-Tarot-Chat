<!-- Generated from miniprogram/components/nav-bar/nav-bar; edit the source and run npm run sync. -->
<template>
<view :class="&quot;bar &quot; + (band === 'stage' ? 'stage' : '')" :style="(band === 'stage' ? 'top:' + chromeSpacer + 'px;' : 'padding-top:' + statusBar + 'px;')">
  <view v-if="band !== 'stage'" class="mark-row" :style="&quot;height: &quot; + (markHeight) + &quot;px; margin-top: &quot; + (markTop) + &quot;px; padding-right: &quot; + (markPad) + &quot;px;&quot;">
    <view class="brand">
      <text class="spark">✦</text>
      <text class="brand-name serif">阿塔小夜灯</text>
    </view>
  </view>
  <view v-if="band !== 'chrome'" class="row" :style="&quot;margin-top: &quot; + (band === 'stage' ? 0 : rowGap) + &quot;px; padding-top: &quot; + (band === 'stage' ? rowGap : 0) + &quot;px; padding-right: &quot; + (band === 'stage' ? 0 : padRight) + &quot;px;&quot;">
    <template v-if="!brand">
      <view v-if="showBack" class="icon" hover-class="pressed" @tap="onBack">‹</view>
      <view v-else class="icon ghost"></view>
      <text class="title serif">{{title}}</text>
    </template>
    <view class="end">
      <view v-if="!brand &amp;&amp; showBookmark" class="icon" hover-class="pressed" @tap="onBookmark">☆</view>
      <text v-else-if="!brand &amp;&amp; rightText" class="count mono">{{rightText}}</text>
      <view :class="&quot;icon speaker &quot; + (musicOn ? 'on' : '')" hover-class="pressed" @touchend.stop="onMusic" @tap.stop="onMusic">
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
<view v-if="band !== 'stage'" :style="&quot;height: &quot; + (band === 'chrome' ? chromeSpacer : spacer) + &quot;px&quot;"></view>

</template>
<script>
import { defineComponent } from '../../platform/legacy'

import navigation from "../../utils/navigation"
import music from "../../utils/music"

const definition = defineComponent({
  properties: {
    title: { type: String, value: "" },
    brand: { type: Boolean, value: false },
    showBack: { type: Boolean, value: false },
    backHome: { type: Boolean, value: false },
    showBookmark: { type: Boolean, value: false },
    rightText: { type: String, value: "" },
    band: { type: String, value: "" },
  },
  data: {
    statusBar: 20,
    markTop: 4,
    markHeight: 32,
    markPad: 16,
    rowGap: 8,
    spacer: 108,
    chromeSpacer: 56,
    padRight: 16,
    musicOn: true,
  },
  lifetimes: {
    attached() {
      const info = uni.getWindowInfo ? uni.getWindowInfo() : uni.getSystemInfoSync()
      const statusBar = info.statusBarHeight || 20
      const menu = uni.getMenuButtonBoundingClientRect ? uni.getMenuButtonBoundingClientRect() : null
      const width = info.windowWidth || 375
      const side = Math.round(width * 40 / 750)
      let markTop = 4
      let markHeight = 32
      let markPad = side
      const rowGap = 8
      if (menu && menu.height) {
        markTop = Math.max(0, Math.round((menu.top || statusBar) - statusBar))
        markHeight = Math.round(menu.height)
        if (menu.left > 0 && menu.left < width) markPad = Math.max(side, Math.round(width - menu.left + 8))
      }
      const chromeSpacer = statusBar + markTop + markHeight
      this.setData({
        statusBar,
        markTop,
        markHeight,
        markPad,
        rowGap,
        padRight: side,
        chromeSpacer,
        spacer: chromeSpacer + rowGap + 44,
        musicOn: music.isOn(),
      })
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
          navigation.reset()
          uni.reLaunch({ url: "/pages/home/home" })
          return
        }
        navigation.back({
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

.bar.stage {
  position: sticky;
  left: auto;
  right: auto;
  z-index: 4;
  flex-shrink: 0;
  padding-right: 40rpx;
  background: rgba(15, 20, 19, 0.96);
}

.mark-row {
  display: flex;
  align-items: center;
  box-sizing: border-box;
  pointer-events: none;
}

.row {
  position: relative;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  box-sizing: border-box;
}

.brand {
  display: flex;
  align-items: center;
  min-width: 0;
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

.brand-name {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.title {
  position: absolute;
  left: 50%;
  top: 50%;
  z-index: 1;
  transform: translate(-50%, -50%);
  max-width: calc(100% - 420rpx);
  font-size: 36rpx;
  line-height: 44px;
  text-align: center;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  pointer-events: none;
}

.icon {
  position: relative;
  z-index: 2;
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
  position: relative;
  z-index: 2;
  margin-left: auto;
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
