const tabSlide = require("../../utils/tab-slide")

const TABS = [
  { key: "ask", label: "问卜", mark: "✦", url: "/pages/home/home" },
  { key: "archive", label: "旧录", mark: "✧", url: "/pages/history/history" },
  { key: "self", label: "本命", mark: "◇", url: "/pages/mine/mine" },
]

Component({
  properties: {
    current: { type: String, value: "ask" },
  },
  data: {
    tabs: TABS,
  },
  methods: {
    go(e) {
      const key = e.currentTarget.dataset.key
      const url = e.currentTarget.dataset.url
      if (!url || key === this.data.current) return
      tabSlide.open(this.data.current, key, url)
    },
  },
})
