const SECONDS = 18

const LINES = [
  "闭上眼。让这句话落进呼吸里，牌会照见你真正在问的事。",
  "先把想要的结果放下。你只要把这句话，再念清楚一遍。",
  "这一阵静默，是你和宇宙之间的连接。牌在听。",
  "意念所至，牌序已在暗中排好。你只需默念。",
  "三次默念，是三次把问题交出去。不必急着要答案。",
  "吸气时记住这句话，呼气时把它交给牌。",
  "心静下来的这一刻，你已经和更高处的指引连上了。",
  "别追问结局。先让这句话在胸口停住。",
  "牌是一面镜子。你念出的这一句，会从镜子里走回来。",
  "把杂念放下。只留这一句，与宇宙对齐。",
  "星辰已经就位。你要做的，只是把问题说全。",
  "这一次呼吸，是你与牌的约定。念完三遍，再伸手。",
]

Page({
  data: {
    motion: "",
    focus: "",
    line: "",
    left: SECONDS,
    bar: 100,
  },
  onLoad() {
    const ritual = getApp().globalData.ritual
    if (!ritual || !ritual.question || !ritual.spreadId) {
      wx.reLaunch({ url: "/pages/home/home" })
      return
    }
    if (ritual.mode !== "offline" && !ritual.cut) {
      wx.redirectTo({ url: "/pages/shuffle/shuffle" })
      return
    }
    const line = LINES[Math.floor(Math.random() * LINES.length)]
    this.setData({
      focus: (ritual.focus || ritual.question).trim(),
      line,
      left: SECONDS,
      bar: 100,
      motion: "page-enter",
    })
    this._end = Date.now() + SECONDS * 1000
    this._timer = setInterval(() => this.tick(), 200)
  },
  onUnload() {
    if (this._timer) clearInterval(this._timer)
  },
  tick() {
    if (this._gone) return
    const remain = Math.max(0, this._end - Date.now())
    const left = Math.ceil(remain / 1000)
    const bar = (remain / (SECONDS * 1000)) * 100
    this.setData({ left, bar: Number(bar.toFixed(1)) })
    if (remain <= 0) this.goDraw()
  },
  goDraw() {
    if (this._gone) return
    this._gone = true
    if (this._timer) clearInterval(this._timer)
    wx.redirectTo({ url: "/pages/draw/draw" })
  },
})
