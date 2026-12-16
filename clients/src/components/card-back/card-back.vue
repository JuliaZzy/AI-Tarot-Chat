<!-- Generated from miniprogram/components/card-back/card-back; edit the source and run npm run sync. -->
<template>
<view class="back">
  <view class="frame">
    <template v-if="!quiet">
      <view class="diamond"></view>
      <text class="mark">✦</text>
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
}

.frame {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  border-radius: 12rpx;
  border: 2rpx solid rgba(233, 193, 118, 0.7);
  background: radial-gradient(circle at 50% 42%, #1d3b36 0%, #101615 68%);
  box-shadow: inset 0 0 0 12rpx rgba(15, 20, 19, 0.55), inset 0 0 0 14rpx rgba(233, 193, 118, 0.28);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.diamond {
  position: absolute;
  width: 120rpx;
  height: 120rpx;
  border: 2rpx solid rgba(173, 205, 198, 0.7);
  transform: rotate(45deg);
}

.mark {
  position: relative;
  color: #e9c176;
  font-size: 48rpx;
  line-height: 1;
}

.latin {
  position: relative;
  margin-top: 28rpx;
  color: #adcdc6;
  font-size: 20rpx;
  letter-spacing: 6rpx;
}

</style>
