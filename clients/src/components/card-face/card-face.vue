<!-- Generated from miniprogram/components/card-face/card-face; edit the source and run npm run sync. -->
<template>
<view :class="&quot;face &quot; + (selected ? 'selected' : '') + &quot; &quot; + (quiet ? 'quiet' : '') + &quot; &quot; + (bare ? 'bare' : '')">
  <view :class="&quot;inner &quot; + (reversed ? 'reversed' : '')" :style="(localSrc &amp;&amp; !failed ? edgeStyle : '')">
    <image v-if="localSrc &amp;&amp; !failed" class="img" :src="(localSrc)" mode="aspectFit" @error="onError" />
    <view v-else class="fallback">
      <text class="kicker">{{kicker}}</text>
      <text class="name">{{name}}</text>
    </view>
  </view>
</view>

</template>
<script>
import { defineComponent } from '../../platform/legacy'

import { cached, localize } from "../../utils/images"
import { edgeFill } from "../../utils/card-edges"

const definition = defineComponent({
  properties: {
    src: { type: String, value: "" },
    name: { type: String, value: "" },
    kicker: { type: String, value: "" },
    reversed: { type: Boolean, value: false },
    selected: { type: Boolean, value: false },
    quiet: { type: Boolean, value: false },
    bare: { type: Boolean, value: false },
  },
  data: { failed: false, localSrc: "", edgeStyle: "" },
  observers: {
    src(src) {
      const hit = cached(src)
      this.setData({ failed: false, localSrc: hit, edgeStyle: edgeFill(src) })
      if (!src || hit) return
      localize(src).then((localSrc) => {
        if (this.properties.src !== src) return
        this.setData({ localSrc, failed: false })
      }).catch(() => {
        if (this.properties.src !== src) return
        this.setData({ failed: true, localSrc: "" })
      })
    },
  },
  methods: {
    onError() {
      this.setData({ failed: true })
    },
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

.face {
  position: relative;
  width: 100%;
  padding-bottom: 150%;
  border-radius: 12rpx;
  overflow: hidden;
  background: #181d1c;
  border: 2rpx solid rgba(233, 193, 118, 0.65);
  box-sizing: border-box;
}

.face.quiet {
  border-color: rgba(65, 72, 70, 0.95);
  opacity: 0.92;
}

.face.selected {
  border-color: #e9c176;
  box-shadow: 0 0 0 4rpx rgba(233, 193, 118, 0.35);
  opacity: 1;
}

.face.bare,
.face.bare.quiet,
.face.bare.selected {
  border-color: transparent;
  box-shadow: none;
  background: #101615;
  border-radius: 8rpx;
  opacity: 1;
}

.inner,
.img,
.fallback {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  width: 100%;
  height: 100%;
}

.reversed {
  transform: rotate(180deg);
}

.fallback {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  padding: 12rpx;
  box-sizing: border-box;
  background:
    linear-gradient(180deg, rgba(233, 193, 118, 0.16), transparent 28%),
    radial-gradient(circle at 50% 40%, #1d3b36, #101615 72%);
}

.kicker {
  color: #e9c176;
  font-size: 22rpx;
  letter-spacing: 2rpx;
}

.name {
  color: #dfe3e1;
  font-size: 24rpx;
  line-height: 32rpx;
  text-align: center;
}

</style>
