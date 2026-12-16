<!-- Generated from miniprogram/components/veil/veil; edit the source and run npm run sync. -->
<template>
<view v-if="shown" :class="&quot;veil &quot; + (closing ? 'closing' : '')" @touchmove.stop="noop">
  <view class="dim" @tap="onDim"></view>
  <view class="card">
    <text class="title">{{title}}</text>
    <text class="content">{{content}}</text>
    <view class="actions">
      <view v-if="showCancel" class="act quiet" hover-class="pressed" @tap="onCancel">{{cancelText}}</view>
      <view :class="&quot;act gold &quot; + (showCancel ? '' : 'solo')" hover-class="pressed" @tap="onConfirm">{{confirmText}}</view>
    </view>
  </view>
</view>

</template>
<script>
import { defineComponent } from '../../platform/legacy'

const definition = defineComponent({
  data: {
    shown: false,
    closing: false,
    title: "提示",
    content: "",
    confirmText: "确定",
    cancelText: "取消",
    showCancel: false,
  },
  pageLifetimes: {
    show() {
      const app = getApp()
      app.globalData.veil = this
      const queued = app.globalData.veilQueue
      if (queued) {
        app.globalData.veilQueue = null
        this.present(queued)
      }
    },
    hide() {
      const app = getApp()
      if (app.globalData.veil === this) app.globalData.veil = null
    },
  },
  lifetimes: {
    detached() {
      const app = getApp()
      if (app.globalData.veil === this) app.globalData.veil = null
    },
  },
  methods: {
    present(options) {
      this._success = options.success || null
      this.setData({
        shown: true,
        closing: false,
        title: options.title || "提示",
        content: options.content || "",
        confirmText: options.confirmText || "确定",
        cancelText: options.cancelText || "取消",
        showCancel: !!options.showCancel,
      })
    },
    noop() {},
    onDim() {
      this.close(!this.data.showCancel)
    },
    onCancel() {
      this.close(false)
    },
    onConfirm() {
      this.close(true)
    },
    close(confirm) {
      if (!this.data.shown || this.data.closing) return
      this.setData({ closing: true })
      const success = this._success
      this._success = null
      setTimeout(() => {
        this.setData({ shown: false, closing: false })
        if (success) success({ confirm, cancel: !confirm })
      }, 680)
    },
  },
})

definition.components = {  }
export default definition
</script>
<style scoped>
.veil {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 80;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 64rpx;
  box-sizing: border-box;
}

.dim {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  background: rgba(10, 15, 14, 0.5);
  animation: veil-in 880ms cubic-bezier(0.4, 0, 0.15, 1);
}

.card {
  position: relative;
  z-index: 1;
  width: 100%;
  background: rgba(38, 43, 42, 0.86);
  border: 1px solid rgba(233, 193, 118, 0.4);
  border-radius: 32rpx;
  padding: 44rpx 40rpx 28rpx;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 20rpx;
  animation: lift-in 960ms cubic-bezier(0.4, 0, 0.15, 1) 220ms both;
}

.veil.closing .dim,
.veil.closing .card {
  animation: fade-out 680ms cubic-bezier(0.4, 0, 0.2, 1) forwards;
}

.title {
  display: block;
  color: #e9c176;
  font-size: 40rpx;
  line-height: 52rpx;
  font-weight: 600;
  text-align: center;
  font-family: "Songti SC", "STSong", "Source Han Serif SC", "Noto Serif SC", serif;
}

.content {
  display: block;
  color: #c1c8c5;
  font-size: 28rpx;
  line-height: 44rpx;
  text-align: center;
}

.actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16rpx;
  margin-top: 8rpx;
  padding-top: 20rpx;
  border-top: 1px solid rgba(65, 72, 70, 0.45);
}

.act {
  flex: 1;
  text-align: center;
  padding: 16rpx 12rpx;
  border-radius: 999rpx;
  font-size: 30rpx;
  line-height: 44rpx;
  font-weight: 600;
  letter-spacing: 1rpx;
}

.solo {
  flex: none;
  min-width: 220rpx;
  padding: 16rpx 48rpx;
}

.quiet {
  color: #c1c8c5;
}

.gold {
  color: #412d00;
  background: rgba(233, 193, 118, 0.92);
}

.pressed {
  opacity: 0.82;
}

@keyframes veil-in {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes lift-in {
  from {
    opacity: 0;
    transform: translateY(72rpx);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes fade-out {
  to { opacity: 0; }
}

@media (prefers-reduced-motion: reduce) {
  .dim,
  .card,
  .veil.closing .dim,
  .veil.closing .card {
    animation: none !important;
  }
}

</style>
