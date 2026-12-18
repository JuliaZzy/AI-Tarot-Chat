const LOADING_LINES = [
  "占卜师正在翻看你的牌",
  "烛火晃了一下，牌面渐渐清晰",
  "牌在低声交谈，占卜师在认真听",
  "占卜师泡了杯茶，正在慢慢琢磨",
  "星星们在开小会，马上出结论",
  "夜灯调亮了一点，正在看清牌面",
  "正在连接牌的故事",
  "宇宙的提示有点长，占卜师正在翻译成人话",
  "占卜师对着牌面点了点头",
  "正在翻阅古老的牌义手册",
  "好牌值得慢慢读，再等一下下",
  "牌面信息有点多，占卜师正在整理",
]

Component({
  properties: {
    label: { type: String, value: "" },
    cover: { type: Boolean, value: false },
    compact: { type: Boolean, value: false },
    cycle: { type: Boolean, value: false },
  },
  data: {
    shown: "",
    dots: ".",
    phase: "in",
  },
  lifetimes: {
    attached() {
      if (this.data.cycle) this.startCycle()
    },
    detached() {
      this.stopCycle()
    },
  },
  methods: {
    noop() {},
    startCycle() {
      this.stopCycle()
      this._index = Math.floor(Math.random() * LOADING_LINES.length)
      this._dots = 1
      this.setData({ shown: LOADING_LINES[this._index], dots: ".", phase: "in" })
      this._dotTimer = setInterval(() => {
        this._dots = this._dots >= 6 ? 1 : this._dots + 1
        this.setData({ dots: ".".repeat(this._dots) })
      }, 400)
      this._lineTimer = setInterval(() => {
        this.setData({ phase: "out" })
        this._swapTimer = setTimeout(() => {
          let next = this._index
          while (LOADING_LINES.length > 1 && next === this._index) {
            next = Math.floor(Math.random() * LOADING_LINES.length)
          }
          this._index = next
          this.setData({ shown: LOADING_LINES[this._index], phase: "in" })
        }, 520)
      }, 4000)
    },
    stopCycle() {
      if (this._dotTimer) clearInterval(this._dotTimer)
      if (this._lineTimer) clearInterval(this._lineTimer)
      if (this._swapTimer) clearTimeout(this._swapTimer)
      this._dotTimer = null
      this._lineTimer = null
      this._swapTimer = null
    },
  },
})
