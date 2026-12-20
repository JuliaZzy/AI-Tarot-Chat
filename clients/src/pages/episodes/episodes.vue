<!-- Generated from miniprogram/pages/episodes/episodes; edit the source and run npm run sync. -->
<template>
<view class="page">
  <nav-bar title="过往会话" :show-back="(true)" />
  <view :class="&quot;flow &quot; + (motion)">
    <view v-if="loading" class="empty">
      <ritual-wait label="正在翻开过往会话" />
    </view>
    <view v-else-if="!episodes.length" class="empty">还没有跨次摘要。</view>
    <view v-else class="list">
      <view v-for="(item, index) in episodes" :key="item.id" class="card">
        <text class="when mono">{{item.when}}</text>
        <text class="body">{{item.summary}}</text>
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

function formatTime(iso) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ""
  const pad = (value) => String(value).padStart(2, "0")
  return `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())}`
}

function present(episodes) {
  return (episodes || []).map((item) => ({
    id: item.id,
    summary: item.summary,
    when: item.when || formatTime(item.created_at),
  }))
}

const definition = definePage({
  data: {
    motion: "page-enter",
    loading: true,
    episodes: [],
  },
  onShow() {
    const memory = cache.peek("memory", true)
    if (memory) this.setData({ loading: false, episodes: present(memory.episodes) })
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
          return {
            facts: data.facts || [],
            episodes: (data.episodes || []).map((item) => ({
              ...item,
              when: formatTime(item.created_at),
            })),
          }
        },
      })
      this.setData({ loading: false, episodes: present(result.body.episodes) })
    } catch (error) {
      this.setData({ loading: false })
      if (!cached) {
        this.setData({ episodes: [] })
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
