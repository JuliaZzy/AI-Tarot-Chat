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
    wave: { type: Boolean, value: false },
  },
  data: {
    shown: "",
    letters: [],
    phase: "in",
  },
  lifetimes: {
    attached() {
      if (!this.data.wave) return
      if (this.data.label) this.showLine(this.data.label)
      else this.startCycle()
    },
    detached() {
      this.stopCycle()
    },
  },
  methods: {
    noop() {},
    showLine(shown) {
      const letters = Array.from(shown, (char, id) => ({ char, id, delay: id * 72 }))
      this.setData({ shown, letters, phase: "in" })
    },
    startCycle() {
      this.stopCycle()
      this._index = Math.floor(Math.random() * LOADING_LINES.length)
      this.showLine(LOADING_LINES[this._index])
      this._lineTimer = setInterval(() => {
        this.setData({ phase: "out" })
        this._swapTimer = setTimeout(() => {
          let next = this._index
          while (LOADING_LINES.length > 1 && next === this._index) {
            next = Math.floor(Math.random() * LOADING_LINES.length)
          }
          this._index = next
          this.showLine(LOADING_LINES[this._index])
        }, 520)
      }, 4000)
    },
    stopCycle() {
      if (this._lineTimer) clearInterval(this._lineTimer)
      if (this._swapTimer) clearTimeout(this._swapTimer)
      this._lineTimer = null
      this._swapTimer = null
    },
  },
})
