<!-- Generated from miniprogram/components/table-stage/table-stage; edit the source and run npm run sync. -->
<template>
<view class="table">
  <image class="table-img" src="/static/table.jpg" mode="scaleToFill" />
  <view class="felt">
    <slot></slot>
  </view>
</view>

</template>
<script>
import { defineComponent } from '../../platform/legacy'

const definition = defineComponent({})

definition.components = {  }
export default definition
</script>
<style scoped>
:host {
  display: block;
  width: 100%;
}

.table {
  position: relative;
  width: 100%;
  /* Reserve table.jpg's 1451 × 1084 frame before percentage-based card motion starts. */
  padding-top: 74.7071%;
  background: radial-gradient(ellipse 76% 62% at 50% 56%, rgba(46, 30, 18, 0.72), rgba(15, 20, 19, 0) 74%);
}

.table::after {
  content: "";
  position: absolute;
  left: 16%;
  right: 16%;
  bottom: 7%;
  height: 10%;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.5);
  filter: blur(18px);
  pointer-events: none;
}

.table-img {
  position: absolute;
  left: 0;
  top: 0;
  z-index: 1;
  display: block;
  width: 100%;
  height: 100%;
  -webkit-mask-image: radial-gradient(ellipse 90% 84% at 50% 48%, #000 58%, rgba(0, 0, 0, 0.45) 78%, transparent 100%);
  mask-image: radial-gradient(ellipse 90% 84% at 50% 48%, #000 58%, rgba(0, 0, 0, 0.45) 78%, transparent 100%);
  filter: contrast(1.04) saturate(1.08) brightness(1.02);
}

.felt {
  position: absolute;
  z-index: 2;
  left: 16%;
  right: 16%;
  top: 18%;
  bottom: 20%;
  display: flex;
  align-items: center;
  justify-content: center;
}

</style>
