<!-- Generated from miniprogram/components/card-back/card-back; edit the source and run npm run sync. -->
<template>
<view class="back">
  <view class="frame">
    <template v-if="!quiet">
      <view class="diamond"></view>
      <image v-if="!hideMark" class="mark" src="/static/spark.png" mode="aspectFit" />
      <text class="latin">ARCANA</text>
    </template>
  </view>
</view>

</template>
<script>
import { defineComponent } from '../../platform/legacy'

const definition = defineComponent({
  properties: {
    quiet: { type: Boolean, value: false },
    hideMark: { type: Boolean, value: false },
  },
})

definition.components = {  }
export default definition
</script>
<style scoped>
:host {
  display: block;
  width: 100%;
}

.back {
  position: relative;
  width: 100%;
  padding-bottom: 150%;
  container-type: inline-size;
}

.frame {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  border-radius: 12rpx;
  border-radius: min(12rpx, 5.5cqw);
  border: 2rpx solid rgba(233, 193, 118, 0.7);
  background: radial-gradient(circle at 50% 42%, #1d3b36 0%, #101615 68%);
  box-shadow: inset 0 0 0 12rpx rgba(15, 20, 19, 0.55), inset 0 0 0 14rpx rgba(233, 193, 118, 0.28);
  box-shadow: inset 0 0 0 min(12rpx, 5.5cqw) rgba(15, 20, 19, 0.55), inset 0 0 0 min(14rpx, 6.4cqw) rgba(233, 193, 118, 0.28);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.diamond {
  position: absolute;
  left: 50%;
  top: 42%;
  width: 120rpx;
  width: 54cqw;
  height: 120rpx;
  height: 54cqw;
  border: 2rpx solid rgba(173, 205, 198, 0.7);
  transform: translate(-50%, -50%) rotate(45deg);
}

.mark {
  position: relative;
  z-index: 1;
  width: 36rpx;
  height: 36rpx;
  width: 18cqw;
  height: 18cqw;
}

.latin {
  position: relative;
  margin-top: 28rpx;
  margin-top: 12cqw;
  color: #adcdc6;
  font-size: 20rpx;
  font-size: 9cqw;
  letter-spacing: 6rpx;
  letter-spacing: 0.28em;
}

</style>
