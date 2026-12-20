const api = require("../../utils/api")
const cache = require("../../utils/cache")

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

Page({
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
