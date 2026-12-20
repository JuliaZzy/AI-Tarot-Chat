const api = require("../../utils/api")
const cache = require("../../utils/cache")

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

Page({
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
