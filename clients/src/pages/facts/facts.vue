<!-- Generated from miniprogram/pages/facts/facts; edit the source and run npm run sync. -->
<template>
<view class="page">
  <nav-bar title="记在心里的事" :show-back="(true)" />
  <view :class="&quot;flow &quot; + (motion)">
    <view v-if="loading" class="empty">
      <ritual-wait label="正在翻开记下的事" />
    </view>
    <view v-else-if="!facts.length" class="empty">还没有整理出稳定的事实。</view>
    <view v-else class="list">
      <view v-for="(item, index) in facts" :key="item.id" class="card">
        <text class="kicker">{{item.label}}</text>
        <text class="body">{{item.content}}</text>
        <text v-if="item.until" class="when mono">至 {{item.until}}</text>
      </view>
    </view>
  </view>
  <veil />
</view>

</template>
<script>
import { definePage } from '../../platform/legacy'
import C0 from '../../components/nav-bar/nav-bar.vue'
import C1 from '../../components/ritual-wait/ritual-wait.vue'
import C2 from '../../components/veil/veil.vue'
import api from "../../utils/api"
import cache from "../../utils/cache"

const CATEGORY = {
  basic: "基本情况",
  topic: "正在关心",
  event: "近期的事",
  preference: "偏好",
}

function formatDay(iso) {
  if (!iso) return ""
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return String(iso).slice(0, 10).replace(/-/g, ".")
  const pad = (value) => String(value).padStart(2, "0")
  return `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())}`
}

function present(facts) {
  return (facts || []).map((item) => ({
    id: item.id,
    label: CATEGORY[item.category] || item.category,
    content: item.content,
    until: formatDay(item.valid_until),
  }))
}

const definition = definePage({
  data: {
    motion: "page-enter",
    loading: true,
    facts: [],
  },
  onShow() {
    const memory = cache.peek("memory", true)
    if (memory) this.setData({ loading: false, facts: present(memory.facts) })
    else this.setData({ loading: true })
    this.load()
  },
  async load() {
    const cached = cache.peek("memory", true)
    try {
      const result = await cache.revalidate("memory", {
        scoped: true,
        stamp: "/memory/revision",
        load: async () => {
          const data = await api.get("/memory")
          return { facts: data.facts || [], episodes: data.episodes || [] }
        },
      })
      this.setData({ loading: false, facts: present(result.body.facts) })
    } catch (error) {
      this.setData({ loading: false })
      if (!cached) {
        this.setData({ facts: [] })
        api.fail(error.message)
      }
    }
  },
})

definition.components = { "nav-bar": C0, "ritual-wait": C1, "veil": C2 }
export default definition
</script>
<style scoped>
.page {
  min-height: 100vh;
  padding: 8rpx 40rpx calc(48rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}

.empty {
  margin-top: 120rpx;
  color: #8b9290;
  text-align: center;
  line-height: 44rpx;
}

.card {
  background: #181d1c;
  border: 1px solid rgba(65, 72, 70, 0.8);
  border-radius: 8rpx;
  padding: 22rpx 24rpx;
  margin-bottom: 16rpx;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.body {
  color: #c1c8c5;
  font-size: 28rpx;
  line-height: 44rpx;
}

.when {
  color: #8b9290;
  font-size: 22rpx;
  line-height: 34rpx;
}

</style>
