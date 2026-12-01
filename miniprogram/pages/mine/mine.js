const api = require("../../utils/api")

function formatTime(iso) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ""
  const pad = (value) => String(value).padStart(2, "0")
  return `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())}`
}

Page({
  data: {
    loading: true,
    facts: [],
    episodes: [],
  },
  onShow() {
    this.load()
  },
  async load() {
    this.setData({ loading: true })
    try {
      const data = await api.get("/memory")
      this.setData({
        loading: false,
        facts: data.facts || [],
        episodes: (data.episodes || []).map((item) => ({
          ...item,
          when: formatTime(item.created_at),
        })),
      })
    } catch (error) {
      this.setData({ loading: false, facts: [], episodes: [] })
      api.fail(error.message)
    }
  },
})
