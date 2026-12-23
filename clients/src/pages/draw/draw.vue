<!-- Generated from miniprogram/pages/draw/draw; edit the source and run npm run sync. -->
<template>
<view class="page">
  <nav-bar :title="(spread &amp;&amp; spread.name_zh || '牌阵')" :show-back="(true)" :right-text="(progress)" />

  <view :class="&quot;flow &quot; + (motion) + &quot; &quot; + (revealing ? 'revealing' : '')" :style="(scrollPad ? 'padding-bottom:' + scrollPad + 'px' : '')">
  <view v-if="loadError" class="pending">
    <text>{{loadError}}</text>
    <button class="btn-secondary retry" hover-class="pressed" @tap="bootstrap">重试</button>
  </view>
  <view v-else-if="!ready" class="pending">
    <ritual-wait label="正在展开牌阵" />
  </view>

  <template v-else>
    <view :class="&quot;mode &quot; + (complete &amp;&amp; !revealing ? 'gone' : '')">
      <view :class="&quot;mode-thumb &quot; + (mode === 'offline' ? 'to-right' : '')"></view>
      <view :class="&quot;mode-item &quot; + (mode === 'online' ? 'on' : '')" data-mode="online" @tap="onMode">线上仪式抽牌</view>
      <view :class="&quot;mode-item &quot; + (mode === 'offline' ? 'on' : '')" data-mode="offline" @tap="onMode">线下实体牌录入</view>
    </view>

    <view class="deck-window" @touchstart="onDeckStart" @touchend="onDeckEnd">
    <view :class="&quot;deck-track &quot; + (mode === 'offline' ? 'show-offline' : '')">
    <view class="deck-pane">
    <view id="online-drawn" :class="&quot;online-drawn &quot; + (gather ? 'gather' : '') + &quot; &quot; + (gatherMove ? 'move' : '')" :style="(gatherStyle)">
    <view v-if="significator" class="sig">
      <view class="sig-face">
        <view :class="&quot;flip &quot; + (sigFlipped ? 'flipped' : '') + &quot; &quot; + (sigTurning ? 'turning' : '')">
          <view class="flip-face back">
            <card-back :hide-mark="(true)" />
          </view>
          <view class="flip-face front">
            <card-face :src="(significator.image)" :name="(sigFlipped ? significator.name : '')" :reversed="(significator.orientation === 'reversed')" />
          </view>
        </view>
      </view>
      <view class="sig-copy">
        <text class="sig-kicker mono">指示牌</text>
        <text :class="&quot;sig-name &quot; + (sigNamed ? '' : 'dim')">{{sigNamed ? significator.name + '（' + (significator.orientation === 'reversed' ? '逆位' : '正位') + '）' : '牌背朝上'}}</text>
        <text class="sig-note">切牌时取出，不占牌位</text>
      </view>
    </view>

    <view class="spread">
      <view v-for="(item, index) in slots" :key="item.positionId" class="slot">
        <view class="slot-face" :id="&quot;online-slot-&quot; + (index)" :data-index="(index)" @tap="onSlot">
          <view v-if="item.card" :class="&quot;flip &quot; + (item.flipped ? 'flipped' : '') + &quot; &quot; + (item.turning ? 'turning' : '') + &quot; &quot; + (item.landing ? 'landing' : '')">
            <view class="flip-face back">
              <card-back :hide-mark="(true)" />
            </view>
            <view class="flip-face front">
              <card-face :src="(item.card.image)" :name="(item.flipped ? item.card.name : '')" :kicker="(item.flipped ? item.card.label : '')" :reversed="(item.card.orientation === 'reversed')" />
            </view>
          </view>
          <view v-else :class="&quot;empty &quot; + (item.state)">
            <view class="empty-inner">
              <text class="empty-index mono">{{item.index}}</text>
              <text class="empty-mark">{{item.state === 'next' ? '+' : '▢'}}</text>
              <text class="empty-label">{{item.state === 'next' ? (dealing ? '正在铺牌' : '请在桌面上抽牌') : '待抽'}}</text>
            </view>
          </view>
        </view>
        <text :class="&quot;slot-pos &quot; + (item.state === 'wait' ? 'dim' : '')">{{item.index}} · {{item.name}}</text>
        <text :class="&quot;slot-sub &quot; + (item.card ? (item.named ? 'named' : 'unnamed') : 'dim')">{{item.card && item.named ? item.card.name + ' · ' + (item.card.orientation === 'reversed' ? '逆位' : '正位') : '等待揭晓'}}</text>
      </view>
    </view>
    <button v-if="gather" :class="&quot;interpret-pill &quot; + (pillOn ? 'show' : '')" :style="(pillStyle)" hover-class="pressed" :disabled="(!pillOn || busy)" @tap="interpret"><text class="interpret-pill-text">查看牌面解析</text></button>
    </view>
    </view>

    <view v-if="!revealing" class="deck-pane">
    <view class="spread">
      <view v-for="(item, index) in slots" :key="item.positionId" class="slot">
        <view class="slot-face" :data-index="(index)" @tap="onSlot">
          <view v-if="item.card" :class="&quot;flip &quot; + (item.flipped ? 'flipped' : '') + &quot; &quot; + (item.turning ? 'turning' : '') + &quot; &quot; + (item.landing ? 'landing' : '')">
            <view class="flip-face back">
              <card-back :hide-mark="(true)" />
            </view>
            <view class="flip-face front">
              <card-face :src="(item.card.image)" :name="(item.flipped ? item.card.name : '')" :kicker="(item.flipped ? item.card.label : '')" :reversed="(item.card.orientation === 'reversed')" />
            </view>
          </view>
          <view v-else :class="&quot;empty &quot; + (item.state)">
            <view class="empty-inner">
              <text class="empty-index mono">{{item.index}}</text>
              <text class="empty-mark">{{item.state === 'next' ? '+' : '▢'}}</text>
              <text class="empty-label">{{item.state === 'next' ? '点此放入' : '待抽'}}</text>
            </view>
          </view>
        </view>
        <text :class="&quot;slot-pos &quot; + (item.state === 'wait' ? 'dim' : '')">{{item.index}} · {{item.name}}</text>
        <text :class="&quot;slot-sub &quot; + (item.card ? (item.named ? 'named' : 'unnamed') : 'dim')">{{item.card && item.named ? item.card.name + ' · ' + (item.card.orientation === 'reversed' ? '逆位' : '正位') : '等待揭晓'}}</text>
      </view>
    </view>
    <text v-if="!sealed &amp;&amp; !complete" class="footer">点击空白牌框，放入你抽到的实体牌</text>
    </view>
    </view>
    </view>

    <view :class="&quot;table-bed &quot; + (revealing ? 'fade' : '') + &quot; &quot; + (complete ? 'cleared' : '')">
      <table-stage>
        <view v-if="mode === 'online' &amp;&amp; !complete" :class="&quot;scatter &quot; + (dealing ? 'dealing' : '')" :style="(tableStyle)" @animationend="onDealEnd">
          <view v-for="(item, index) in tableCards" :key="item.n" :id="&quot;table-card-&quot; + (item.n)" :class="&quot;table-card &quot; + (item.taken ? 'taken' : '') + &quot; &quot; + (item.lift ? 'lift' : '')" :style="&quot;z-index:&quot; + (item.z || 0) + &quot;;&quot; + (dealing &amp;&amp; !item.taken ? item.dealStyle : '')" :data-n="(item.n)" @tap="onTableCard">
            <view class="table-card-back">
              <card-back />
            </view>
          </view>
        </view>
      </table-stage>
    </view>

    <view v-if="complete &amp;&amp; !gather" class="panel rise">
      <button class="btn-primary block" hover-class="pressed" :disabled="(busy)" @tap="interpret">查看牌面解析</button>
    </view>
  </template>
  </view>

  <view :class="&quot;sheet-mask &quot; + (sheetClosing ? 'closing' : '')" v-if="sheet || sheetClosing">
    <view class="sheet-dim" @tap="closeSheet" @touchmove.stop="noop"></view>
    <view class="sheet" @tap.stop="noop">
      <view class="sheet-head">
        <view>
          <text class="kicker mono">OFFLINE SELECTION · 牌位 {{sheetSlot.index}}</text>
          <text class="sheet-title serif">选择你抽到的实体牌</text>
        </view>
        <view class="close" hover-class="pressed" @tap="closeSheet">×</view>
      </view>

      <view class="search-box">
        <text class="search-icon">⌕</text>
        <input class="search" :value="(query)" placeholder="搜索牌名或编号，如：隐士、星星" placeholder-class="ph" confirm-type="search" @input="onQuery" @focus="onFocus" />
        <scroll-view v-if="dropdown" class="dropdown" scroll-y>
          <view v-if="searching" class="drop-empty">
            <ritual-wait compact label="正在搜索" />
          </view>
          <view v-else-if="!matches.length" class="drop-empty">没有匹配的牌</view>
          <view v-for="(item, index) in matches" :key="item.id" :class="&quot;drop-item &quot; + (item.id === selectedId ? 'on' : '') + &quot; &quot; + (item.used ? 'used' : '')" :data-id="(item.id)" @tap="chooseMatch">
            <text>{{item.label}} · {{item.name_zh}}{{item.used ? ' · 已放入' : ''}}</text>
            <text class="drop-en">{{item.name_en}}</text>
          </view>
        </scroll-view>
      </view>

      <scroll-view class="group-scroll" scroll-x>
        <view class="group-row">
          <view v-for="(item, index) in groups" :key="item.id" :class="&quot;chip &quot; + (group === item.id ? 'on' : '')" :data-id="(item.id)" @tap="onGroup">{{item.name}}</view>
        </view>
      </scroll-view>

      <view class="mode slim">
        <view :class="&quot;mode-thumb &quot; + (orientation === 'reversed' ? 'to-right' : '')"></view>
        <view :class="&quot;mode-item &quot; + (orientation === 'upright' ? 'on' : '')" data-id="upright" @tap="onOrientation">正位 · Upright</view>
        <view :class="&quot;mode-item &quot; + (orientation === 'reversed' ? 'on' : '')" data-id="reversed" @tap="onOrientation">逆位 · Reversed</view>
      </view>

      <scroll-view class="grid-scroll" scroll-y>
        <view v-if="!grid.length" class="drop-empty">这一组里没有匹配的牌</view>
        <view class="grid">
          <view v-for="(item, index) in grid" :key="item.id" :class="&quot;grid-card &quot; + (item.used ? 'used' : '')" :data-id="(item.id)" :data-used="(item.used)" @tap="chooseGrid">
            <card-face :src="(item.imageUrl)" :name="(item.name_zh)" :kicker="(item.label)" :selected="(item.id === selectedId)" :quiet="(item.id !== selectedId)" />
            <text :class="&quot;grid-name &quot; + (item.id === selectedId ? 'on' : '')">{{item.label}} · {{item.name_zh}}</text>
          </view>
        </view>
      </scroll-view>

      <button class="btn-primary block confirm" hover-class="pressed" @tap="confirmCard">{{confirmText}}</button>
    </view>
  </view>
  <view v-for="(item, index) in flyers" :key="item.id" :class="&quot;flyer &quot; + (item.move ? 'move' : '')" :data-id="(item.id)" @transitionend="onFlyerEnd" :style="&quot;left:&quot; + (item.left) + &quot;px;top:&quot; + (item.top) + &quot;px;width:&quot; + (item.width) + &quot;px;height:&quot; + (item.height) + &quot;px;transform:translate3d(&quot; + (item.dx) + &quot;px,&quot; + (item.dy) + &quot;px,0) scale(&quot; + (item.scaleX) + &quot;,&quot; + (item.scaleY) + &quot;);&quot;">
    <card-back />
  </view>
  <veil />
</view>

</template>
<script>
import { definePage } from '../../platform/legacy'
import C0 from '../../components/nav-bar/nav-bar.vue'
import C1 from '../../components/table-stage/table-stage.vue'
import C2 from '../../components/card-face/card-face.vue'
import C3 from '../../components/card-back/card-back.vue'
import C4 from '../../components/ritual-wait/ritual-wait.vue'
import C5 from '../../components/veil/veil.vue'
import navigation from "../../utils/navigation"
import api from "../../utils/api"
import cache from "../../utils/cache"
import dialog from "../../utils/dialog"
import deck from "../../utils/deck"
import { localize } from "../../utils/images"

const GROUPS = [
  { id: "major", name: "大阿卡纳" },
  { id: "wands", name: "权杖" },
  { id: "cups", name: "圣杯" },
  { id: "swords", name: "宝剑" },
  { id: "pentacles", name: "星币" },
]

function sideText(orientation) {
  return orientation === "reversed" ? "逆位" : "正位"
}

function readingCards(slots, significator) {
  const cards = slots.map((slot) => ({
    index: slot.index,
    position: slot.name,
    name: slot.card.name,
    orientation: slot.card.orientation,
    side: sideText(slot.card.orientation),
    image: slot.card.image,
    hint: slot.hint,
  }))
  if (!significator) return cards
  return [
    {
      index: "01",
      position: "指示牌",
      name: significator.name,
      orientation: significator.orientation,
      side: sideText(significator.orientation),
      image: significator.image,
      hint: "切牌后取出的第 1 张，作为这次的主题",
    },
    ...cards.map((card, index) => ({ ...card, index: String(index + 2).padStart(2, "0") })),
  ]
}

const TABLE_COLS = 13
const TABLE_ROWS = 6
const TABLE_GAP = 3
const DEAL_HOLD = 680
const DEAL_STEP = 9
const DEAL_TRAVEL = 620

function gridOffset(cells, layerOffset) {
  // Translate by whole card sizes plus the fixed gaps between grid cells.
  return `calc(${cells * 100 + layerOffset}% + ${cells * TABLE_GAP}px)`
}

function tableGrid(taken) {
  const cards = []
  const order = []
  for (let i = 0; i < TABLE_COLS * TABLE_ROWS; i++) {
    const card = { n: i + 1, taken: taken.has(i + 1), lift: false }
    cards.push(card)
    if (card.taken) continue
    const dx = (TABLE_COLS - 1) / 2 - i % TABLE_COLS
    const dy = (TABLE_ROWS - 1) / 2 - Math.floor(i / TABLE_COLS)
    order.push({ card, dx, dy, distance: Math.hypot(dx, dy) })
  }
  // Change only the deal order. CSS Grid keeps every numbered slot in place.
  order.sort((a, b) => b.distance - a.distance)
  order.forEach(({ card, dx, dy }, index) => {
    const layer = Math.floor(index / TABLE_COLS) - (TABLE_ROWS - 1) / 2
    const x = gridOffset(dx, layer * 4)
    const y = gridOffset(dy, layer * 6)
    const delay = DEAL_HOLD + index * DEAL_STEP
    card.z = order.length - index
    card.dealStyle = `transform:translate3d(${x},${y},0) scale(1.8);animation-delay:${delay}ms;animation-duration:${DEAL_TRAVEL}ms;`
  })
  return cards
}

const definition = definePage({
  data: {
    ready: false,
    loadError: "",
    question: "",
    intent: null,
    recommendations: [],
    spreads: [],
    spread: null,
    spreadId: "",
    reason: "",
    tag: "",
    mode: "online",
    slots: [],
    filledCount: 0,
    complete: false,
    hasCard: false,
    progress: "",
    nextIndex: "01",
    shuffled: false,
    cut: false,
    significator: null,
    shuffling: false,
    motion: "",
    panelFade: false,
    deckPose: "",
    sheetClosing: false,
    drawId: "",
    drawToken: "",
    sessionId: "",
    number: "",
    numberOpen: false,
    numberClosing: false,
    numberSlot: { index: "", name: "" },
    confirmedNumbers: [],
    sealed: false,
    sigFlipped: false,
    sigTurning: false,
    sigNamed: false,
    status: "",
    busy: false,
    searching: false,
    sheet: false,
    sheetIndex: -1,
    sheetSlot: null,
    catalog: [],
    groups: GROUPS,
    query: "",
    group: "major",
    orientation: "upright",
    selectedId: "",
    matches: [],
    grid: [],
    dropdown: false,
    confirmText: "请选择一张牌",
    tableStyle: `grid-template-columns:repeat(${TABLE_COLS},minmax(0,1fr));gap:${TABLE_GAP}px;`,
    tableCards: [],
    dealing: false,
    flyers: [],
    revealing: false,
    gather: false,
    gatherMove: false,
    gatherStyle: "",
    pillStyle: "",
    pillOn: false,
    scrollPad: 0,
  },
  onLoad() {
    this.resetPicks()
    this.bootstrap()
  },
  onUnload() {
    this._left = true
    clearTimeout(this._dealTimer)
    if (this._searchTimer) clearTimeout(this._searchTimer)
    if (this._fanTimer) clearTimeout(this._fanTimer)
    if (this._sheetTimer) clearTimeout(this._sheetTimer)
    if (this._numberTimer) clearTimeout(this._numberTimer)
    ;(this._flipTimers || []).forEach((timer) => clearTimeout(timer))
    this._flyerDone = new Map()
    this._modeToken = -1
  },
  noop() {},
  async bootstrap() {
    const ritual = getApp().globalData.ritual
    if (!ritual || !ritual.question || !ritual.spreadId) {
      uni.reLaunch({ url: "/pages/home/home" })
      return
    }
    const offline = ritual.mode === "offline"
    this.setData({
      question: ritual.question,
      intent: ritual.intent || null,
      recommendations: ritual.recommendations || [],
      spreadId: ritual.spreadId,
      mode: offline ? "offline" : "online",
      drawId: offline ? "" : ritual.drawId || "",
      drawToken: offline ? "" : ritual.drawToken || "",
      sessionId: (!offline && ritual.drawId && ritual.drawSessionId) || ritual.sessionId || "",
      significator: offline ? null : ritual.significator || null,
      shuffled: !offline && !!ritual.drawId,
      cut: !offline && !!ritual.cut,
      sealed: false,
      sigFlipped: false,
      sigTurning: false,
      sigNamed: false,
      loadError: "",
    })
    this._drawToken = offline ? "" : ritual.drawToken || ""
    if (!offline && ritual.significator && ritual.significator.image) {
      this.warmFace(ritual.significator.image)
    }
    const cached = cache.peek("spreads")
    let shown = !!(cached && this.applySpread(cached, ritual))
    if (!shown) this.setData({ ready: false })
    try {
      const result = await cache.revalidate("spreads", {
        stamp: "/spreads/revision",
        load: async () => {
          const data = await api.get("/spreads")
          return data.spreads || []
        },
      })
      if (!shown || result.fresh) {
        if (!this.applySpread(result.body, ritual)) throw new Error("牌阵不存在")
        shown = true
      }
    } catch (error) {
      if (!shown) {
        this.setData({ loadError: error.message || "牌阵加载失败", ready: false })
        return
      }
    }
    if (!offline && !ritual.drawId) {
      try {
        await this.createDraw()
      } catch (error) {
        this.showTable("offline", ritual, { status: error.message })
      }
    }
  },
  applySpread(spreads, ritual) {
    const spread = (spreads || []).find((item) => item.id === ritual.spreadId)
    if (!spread) return false
    const meta = this.spreadMeta(spread, ritual.recommendations || [])
    if (this._left || this.data.hasCard || (this._slotMap && this._slotMap.size)) return true
    const patch = { spreads, ready: true, motion: "page-enter", loadError: "", ...meta }
    // A background refresh of cached spread metadata must not replay the deal.
    if (this.data.ready) this.setData(patch)
    else this.showTable(this.data.mode, ritual, patch)
    this.commitSlots(this.makeSlots(spread))
    return true
  },
  spreadMeta(spread, recommendations) {
    const list = recommendations || this.data.recommendations
    const found = list.find((item) => item.spread_id === spread.id)
    return {
      spread,
      spreadId: spread.id,
      reason: (found && found.reason) || spread.description || "",
      tag: (spread.tags && spread.tags[0]) || "",
    }
  },
  showTable(mode, ritual, patch) {
    clearTimeout(this._dealTimer)
    const taken = new Set(ritual.significator ? [1] : [])
    const tableCards = mode === "online" ? tableGrid(taken) : []
    const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches
    const dealing = mode === "online" && !reduced
    const last = tableCards.find((card) => card.z === 1)
    this._lastDealNumber = last && last.n
    this.setData({ ...patch, mode, tableCards, dealing }, () => {
      if (this._left || !dealing || !this.data.dealing) return
      // Some mini program runtimes omit animationend.
      const lastDelay = DEAL_HOLD + (tableCards.length - taken.size - 1) * DEAL_STEP
      this._dealTimer = setTimeout(() => this.finishDeal(), lastDelay + DEAL_TRAVEL + 200)
      this.showDealInViewport()
    })
  },
  showDealInViewport() {
    // Tall spreads can place the whole stack below the fold.
    const query = uni.createSelectorQuery().in(this)
    query.select(".scatter").boundingClientRect()
    query.selectViewport().scrollOffset()
    query.exec(([table, viewport]) => {
      if (this._left || !this.data.dealing || !table || !viewport) return
      const overflow = table.bottom - this.windowSize().height
      if (overflow > 0) uni.pageScrollTo({ scrollTop: viewport.scrollTop + overflow + 36, duration: 220 })
    })
  },
  onDealEnd(e) {
    if (Number(e.target.dataset.n) === this._lastDealNumber) this.finishDeal()
  },
  finishDeal() {
    if (this._left || !this.data.dealing) return
    clearTimeout(this._dealTimer)
    this.setData({ dealing: false })
  },
  makeSlots(spread) {
    return (spread.positions || []).map((position, index) => ({
      positionId: position.id,
      name: position.name_zh,
      hint: position.hint,
      index: String(index + 1).padStart(2, "0"),
      card: null,
    }))
  },
  commitSlots(slots, extra = {}) {
    const filledCount = slots.filter((slot) => slot.card).length
    const next = slots.findIndex((slot) => !slot.card)
    const view = slots.map((slot, index) => ({
      ...slot,
      state: slot.card ? "done" : index === next ? "next" : "wait",
      flipped: !!slot.card && slot.flipped !== false,
      turning: !!slot.turning,
      named: !!slot.card && !!slot.named,
      landing: !!slot.landing,
    }))
    const current = next >= 0 ? view[next] : view[view.length - 1]
    const rest = { ...extra }
    delete rest.holdComplete
    this.setData({
      slots: view,
      filledCount,
      complete: extra.holdComplete ? false : view.length > 0 && filledCount === view.length,
      hasCard: filledCount > 0,
      progress: `${Math.max(filledCount, this._slotMap ? this._slotMap.size : 0)} / ${view.length}`,
      nextIndex: current ? current.index : "01",
      ...rest,
    })
  },
  async createDraw() {
    const payload = {
      question: this.data.question,
      spread_id: this.data.spreadId,
    }
    if (this.data.intent) payload.intent = this.data.intent
    if (this.data.sessionId) payload.session_id = this.data.sessionId
    const data = await api.post("/draws", payload)
    const ritual = getApp().globalData.ritual || {}
    ritual.drawId = data.draw_id
    ritual.drawToken = data.token || ""
    ritual.drawSessionId = data.session_id
    getApp().globalData.ritual = ritual
    this.setData({
      drawId: data.draw_id,
      drawToken: data.token || "",
      sessionId: data.session_id,
      shuffled: false,
      cut: false,
      significator: null,
      confirmedNumbers: [],
    })
  },
  onDeckStart(e) {
    const touch = e.touches && e.touches[0]
    this._deckX = touch ? touch.clientX : 0
  },
  onDeckEnd(e) {
    if (this.data.sealed || this.data.complete || this.data.busy || this._deckX == null) return
    const touch = e.changedTouches && e.changedTouches[0]
    if (!touch) return
    const delta = touch.clientX - this._deckX
    this._deckX = null
    if (Math.abs(delta) < 48) return
    const mode = delta < 0 ? "offline" : "online"
    if (mode === this.data.mode) return
    this.onMode({ currentTarget: { dataset: { mode } } })
  },
  onMode(e) {
    const mode = e.currentTarget.dataset.mode
    if (!mode || mode === this.data.mode || this.data.busy || this.data.sealed || this.data.complete) return
    const run = () => this.applyMode(mode)
    if (this.data.hasCard) {
      dialog.present({
        title: "换成另一种抽法",
        content: "换成之后，已经放下的牌会清空。",
        showCancel: true,
        success: (res) => {
          if (res.confirm) run()
        },
      })
      return
    }
    run()
  },
  async applyMode(mode) {
    if (this.data.sealed || this.data.complete) return
    const ritual = getApp().globalData.ritual || {}
    if (mode === "online" && (!ritual.drawId || !ritual.cut || ritual.drawSpent)) {
      getApp().globalData.ritual = {
        ...ritual,
        mode: "online",
        drawId: "",
        drawToken: "",
        cut: false,
        significator: null,
        drawSpent: false,
      }
      uni.redirectTo({ url: "/pages/shuffle/shuffle" })
      return
    }
    this.showTable(mode, ritual, {
      shuffled: mode === "online",
      cut: mode === "online" && !!ritual.cut,
      significator: mode === "online" ? ritual.significator || null : null,
      number: "",
      numberOpen: false,
      confirmedNumbers: [],
      status: "",
      sealed: false,
      sigFlipped: false,
      sigTurning: false,
      sigNamed: false,
      drawId: mode === "online" ? ritual.drawId || "" : "",
      drawToken: mode === "online" ? ritual.drawToken || "" : "",
      sessionId: (mode === "online" && ritual.drawSessionId) || ritual.sessionId || "",
      flyers: [],
    })
    this.resetPicks()
    this.commitSlots(this.makeSlots(this.data.spread))
    if (mode === "offline") {
      getApp().globalData.ritual = { ...ritual, mode: "offline" }
    }
  },
  resetPicks() {
    this._pickChain = Promise.resolve()
    this._slotMap = new Map()
    this._pickState = new Map()
    this._landedWait = new Map()
    this._landed = 0
    this._revealCards = null
    this._flyers = []
    this._flyerDone = new Map()
    this._tableCards = null
    this._drawToken = this.data.drawToken || ""
  },
  onTableCard(e) {
    const number = Number(e.currentTarget.dataset.n)
    if (!number) return
    this.pickCard(number)
  },
  async pickCard(number) {
    if (this.data.mode !== "online" || this.data.dealing || this.data.complete || this.data.sealed) return
    if (!this.data.shuffled) return api.fail("请先完成洗牌和切牌")
    if (!this._slotMap) this.resetPicks()
    if (this._slotMap.has(number)) return
    const card = (this.data.tableCards || []).find((item) => item.n === number)
    if (!card || card.taken) return
    const used = new Set(this._slotMap.values())
    let slotIndex = -1
    for (let i = 0; i < (this.data.slots || []).length; i += 1) {
      if (!used.has(i) && !(this.data.slots[i] && this.data.slots[i].card)) {
        slotIndex = i
        break
      }
    }
    if (slotIndex < 0) return
    this._slotMap.set(number, slotIndex)
    const base = this._tableCards || this.data.tableCards
    this._tableCards = base.map((item) => (item.n === number ? { ...item, taken: true, lift: true } : item))
    this.setData({
      tableCards: this._tableCards,
      progress: `${this._slotMap.size} / ${this.data.slots.length}`,
    })
    this.launchFlyer(number, slotIndex, () => this.onFlyerLanded(number, slotIndex))
    this._pickChain = (this._pickChain || Promise.resolve()).then(() => this.sendPick(number, slotIndex))
  },
  async sendPick(number, slotIndex) {
    try {
      const data = await api.post(`/draws/${this.data.drawId}/pick`, {
        numbers: [number],
        token: this._drawToken || this.data.drawToken,
      })
      const ritual = getApp().globalData.ritual || {}
      ritual.drawSpent = true
      if (data.token) this._drawToken = data.token
      ritual.drawToken = this._drawToken || ""
      getApp().globalData.ritual = ritual
      this.setData({ drawToken: this._drawToken || "" })
      if (data.state === "picked") {
        this._revealCards = data.cards || []
        // Start decoding while the last selected card is still travelling.
        this._revealCards.forEach((card) => this.warmFace(deck.face(card.card_id)))
      }
      this._pickState = this._pickState || new Map()
      this._pickState.set(number, "ok")
      if (this._landedWait && this._landedWait.has(number)) this.fillSlot(slotIndex)
    } catch (error) {
      api.fail(error.message)
      this._slotMap.delete(number)
      this._pickState = this._pickState || new Map()
      this._pickState.set(number, "fail")
      const id = `${number}-${slotIndex}`
      this._flyerDone.delete(id)
      this._flyers = (this._flyers || []).filter((item) => item.id !== id)
      const base = this._tableCards || this.data.tableCards
      this._tableCards = base.map((item) => (item.n === number ? { ...item, taken: false, lift: false } : item))
      this.setData({
        flyers: this._flyers,
        tableCards: this._tableCards,
        progress: `${this._slotMap.size} / ${this.data.slots.length}`,
      })
    }
  },
  onFlyerLanded(number, slotIndex) {
    if (this._pickState && this._pickState.get(number) === "fail") return
    if (!this._pickState || this._pickState.get(number) !== "ok") {
      this._landedWait = this._landedWait || new Map()
      this._landedWait.set(number, slotIndex)
      return
    }
    this.fillSlot(slotIndex)
  },
  fillSlot(slotIndex) {
    if (this.data.revealing || this.data.slots[slotIndex].card) return
    this._flyers = (this._flyers || []).filter((item) => item.slotIndex !== slotIndex)
    const slots = this.data.slots.map((slot, index) => {
      if (index !== slotIndex || slot.card) return slot
      return {
        ...slot,
        card: { card_id: "", name: "", orientation: "upright", image: "", label: "" },
        flipped: false,
        turning: false,
        named: false,
        landing: false,
      }
    })
    this._landed = (this._landed || 0) + 1
    // Swap the landed flyer and the slot back in the same render.
    this.commitSlots(slots, { holdComplete: true, flyers: this._flyers })
    if (this._revealCards && this._landed >= this._slotMap.size) {
      const cards = this._revealCards
      this._revealCards = null
      this.revealAll(cards)
    }
  },
  launchFlyer(number, slotIndex, done) {
    const id = `${number}-${slotIndex}`
    let finished = false
    const finish = () => {
      if (finished || this._left || this._flyerDone.get(id) !== finish) return
      finished = true
      this._flyerDone.delete(id)
      // Keep the back visible until the pick response can fill its slot.
      done()
    }
    this._flyerDone.set(id, finish)
    const query = uni.createSelectorQuery().in(this)
    query.select(`#table-card-${number}`).boundingClientRect()
    query.select(`#online-slot-${slotIndex}`).boundingClientRect()
    query.exec((rects) => {
      if (this._left || this._flyerDone.get(id) !== finish) return
      const src = rects && rects[0]
      const dst = rects && rects[1]
      if (!src || !dst || !src.width || !dst.width) {
        finish()
        return
      }
      const flyer = {
        id,
        slotIndex,
        move: false,
        left: src.left,
        top: src.top,
        width: src.width,
        height: src.height,
        dx: 0,
        dy: 0,
        scaleX: 1,
        scaleY: 1,
      }
      this._flyers = (this._flyers || []).concat(flyer)
      this.setData({ flyers: this._flyers }, () => {
        this.later(32, () => {
          if (this._left || this._flyerDone.get(id) !== finish) return
          this._flyers = (this._flyers || []).map((item) =>
            item.id === id
              ? {
                  ...item,
                  move: true,
                  dx: dst.left + dst.width / 2 - src.left - src.width / 2,
                  dy: dst.top + dst.height / 2 - src.top - src.height / 2,
                  scaleX: dst.width / src.width,
                  scaleY: dst.height / src.height,
                }
              : item
          )
          this.setData({ flyers: this._flyers }, () => {
            // Fallback for runtimes that omit transitionend, measured from movement.
            this.later(900, finish)
          })
        })
      })
    })
  },
  onFlyerEnd(e) {
    const done = this._flyerDone.get(e.currentTarget.dataset.id)
    if (done) done()
  },
  warmFace(src) {
    localize(src).then((path) => {
      if (this._left || !uni.getImageInfo) return
      uni.getImageInfo({ src: path, success() {}, fail() {} })
    }).catch(() => {})
  },
  revealAll(cards) {
    const slots = this.data.slots.map((slot, index) => {
      const card = cards[index]
      if (!card) return { ...slot, card: null, flipped: false, turning: false, named: false, landing: false }
      localize(deck.face(card.card_id)).catch(() => {})
      return {
        ...slot,
        card: {
          card_id: card.card_id,
          name: card.name,
          orientation: card.orientation,
          image: deck.face(card.card_id),
          label: "",
        },
        flipped: false,
        turning: false,
        named: false,
        landing: false,
      }
    })
    this.commitSlots(slots, { number: "", numberOpen: false, holdComplete: true })
    this.gatherThenFlip()
  },
  gatherThenFlip() {
    this.pinDrawn()
  },
  windowSize() {
    const info = uni.getSystemInfoSync()
    return { width: info.windowWidth, height: info.windowHeight }
  },
  pinDrawn() {
    this.setData({
      revealing: true,
      sealed: true,
      gather: true,
      gatherMove: true,
      pillOn: false,
      scrollPad: 0,
      pillStyle: "",
      gatherStyle: "transform:none;",
    }, () => {
      // Long spreads can scroll while picking. Return before removing the table,
      // so the browser never has to clamp a now-out-of-range scroll position.
      uni.pageScrollTo({ scrollTop: 0, duration: 1200 })
      // Turn while the cards are still enlarging and the table is fading.
      this.later(650, () => this.playFlipAll())
    })
  },
  playFlipAll() {
    const token = (this._flipAllToken || 0) + 1
    this._flipAllToken = token
    const alive = () => this._flipAllToken === token
    const slots = this.data.slots.map((slot) => (slot.card ? { ...slot, flipped: true, turning: true } : slot))
    const extra = { slots }
    if (this.data.significator) {
      extra.sigFlipped = true
      extra.sigTurning = true
    }
    this.setData(extra)
    this.later(1350, () => {
      if (!alive()) return
      const named = this.data.slots.map((slot) =>
        slot.card ? { ...slot, flipped: true, named: true, turning: false } : slot
      )
      this.setData({
        slots: named,
        complete: true,
        sigTurning: false,
        sigNamed: !!this.data.significator,
        pillOn: true,
      })
    })
  },
  setSlotFlags(index, flags) {
    const current = this.data.slots[index]
    if (!current) return
    const slots = this.data.slots.map((slot, i) => (i === index ? { ...slot, ...flags } : slot))
    this.setData({ slots })
  },
  later(ms, fn) {
    const timer = setTimeout(fn, ms)
    this._flipTimers = this._flipTimers || []
    this._flipTimers.push(timer)
    return timer
  },
  onSlot(e) {
    if (this.data.dealing || this.data.sealed || this.data.busy) return
    const index = Number(e.currentTarget.dataset.index)
    const slot = this.data.slots[index]
    if (!slot) return
    if (this.data.mode === "offline") {
      this.openSheet(index)
      return
    }
    if (slot.card) return
    api.fail("请在桌面上抽牌")
  },
  closeNumber() {
    if (this.data.busy || this.data.numberClosing) return
    this.dismissNumber()
  },
  dismissNumber(after) {
    if (this.data.numberClosing) return
    if (!this.data.numberOpen) {
      if (after) after()
      return
    }
    this.setData({ numberClosing: true })
    this._numberTimer = setTimeout(() => {
      this._numberTimer = null
      this.setData({ numberOpen: false, numberClosing: false, number: "" })
      if (after) after()
    }, 680)
  },
  ensureCatalog() {
    if (this._cardsTask) return this._cardsTask
    this._cardsTask = this.loadCards().catch((error) => {
      this._cardsTask = null
      throw error
    })
    return this._cardsTask
  },
  async loadCards() {
    const cached = cache.peek("cards")
    if (cached && cached.length && !this.data.catalog.length) this.setData({ catalog: cached })
    const result = await cache.revalidate("cards", {
      stamp: "/cards/revision",
      load: async () => {
        const data = await api.get("/cards")
        return data.cards || []
      },
    })
    if (!cached || result.fresh || !this.data.catalog.length) this.setData({ catalog: result.body || [] })
  },
  async openSheet(index) {
    const slot = this.data.slots[index]
    try {
      await this.ensureCatalog()
    } catch (error) {
      api.fail(error.message)
      return
    }
    const selectedId = slot.card ? slot.card.card_id : ""
    const orientation = slot.card ? slot.card.orientation : "upright"
    const picked = this.data.catalog.find((card) => card.id === selectedId)
    const group = picked ? (picked.arcana === "major" ? "major" : picked.suit) : "major"
    const query = slot.card ? slot.card.name : ""
    this.setData({
      sheet: true,
      sheetIndex: index,
      sheetSlot: slot,
      selectedId,
      orientation,
      group,
      query,
      dropdown: false,
      matches: [],
      sheetClosing: false,
      confirmText: this.confirmLabel(selectedId, orientation, slot),
    })
    this.refreshGrid(query, group)
  },
  closeSheet() {
    this.finishSheet()
  },
  finishSheet(done) {
    if (!this.data.sheet || this.data.sheetClosing) return
    this.setData({ sheetClosing: true, dropdown: false })
    this._sheetTimer = setTimeout(() => {
      this._sheetTimer = null
      this.setData({ sheet: false, sheetClosing: false })
      if (done) done()
    }, 560)
  },
  confirmLabel(selectedId, orientation, slot) {
    const card = this.data.catalog.find((item) => item.id === selectedId)
    const current = slot || this.data.slots[this.data.sheetIndex]
    if (!card || !current) return "请选择一张牌"
    return `确认放入牌位 ${current.index}（${card.name_zh} · ${sideText(orientation)}）`
  },
  isUsed(id) {
    return this.data.slots.some((slot, index) => index !== this.data.sheetIndex && slot.card && slot.card.card_id === id)
  },
  refreshGrid(query, group) {
    const needle = (query || "").trim().toLowerCase()
    const used = {}
    this.data.slots.forEach((slot, index) => {
      if (index !== this.data.sheetIndex && slot.card) used[slot.card.card_id] = true
    })
    const grid = this.data.catalog
      .filter((card) => {
        const inGroup = group === "major" ? card.arcana === "major" : card.suit === group
        if (!inGroup) return false
        if (!needle) return true
        const hay = [card.name_zh, card.name_en, card.label, String(card.number), card.id]
          .concat(card.aliases || [])
          .join("\n")
          .toLowerCase()
        return hay.includes(needle)
      })
      .map((card) => ({
        ...card,
        used: !!used[card.id],
        imageUrl: deck.face(card.id),
      }))
    this.setData({ grid })
  },
  onQuery(e) {
    const query = e.detail.value
    const current = query.trim()
    this.setData({ query, dropdown: !!current, searching: !!current })
    this.refreshGrid(query, this.data.group)
    if (this._searchTimer) clearTimeout(this._searchTimer)
    if (!current) {
      this.setData({ matches: [], searching: false })
      return
    }
    this._searchTimer = setTimeout(() => this.searchServer(current), 200)
  },
  async searchServer(query) {
    try {
      await this.ensureCatalog()
      if (query !== this.data.query.trim()) return
      const needle = query.trim().toLowerCase()
      const matches = (this.data.catalog || [])
        .filter((card) => {
          const hay = [card.name_zh, card.name_en, card.label, String(card.number), card.id]
            .concat(card.aliases || [])
            .join("\n")
            .toLowerCase()
          return hay.includes(needle)
        })
        .slice(0, 8)
        .map((card) => ({ ...card, used: this.isUsed(card.id) }))
      this.setData({ matches, searching: false })
    } catch (error) {
      this.setData({ matches: [], searching: false })
    }
  },
  onFocus() {
    if (this.data.query.trim()) this.setData({ dropdown: true })
  },
  onGroup(e) {
    const group = e.currentTarget.dataset.id
    this.setData({ group })
    this.refreshGrid(this.data.query, group)
  },
  onOrientation(e) {
    const orientation = e.currentTarget.dataset.id
    this.setData({
      orientation,
      confirmText: this.confirmLabel(this.data.selectedId, orientation),
    })
  },
  chooseMatch(e) {
    const id = e.currentTarget.dataset.id
    if (!id) return
    if (this.isUsed(id)) return api.fail("这张牌已经放入其他牌位")
    const card = this.data.matches.find((item) => item.id === id) || this.data.catalog.find((item) => item.id === id)
    if (!card) return
    const group = card.arcana === "major" ? "major" : card.suit
    this.setData({
      selectedId: id,
      query: card.name_zh,
      dropdown: false,
      group,
      confirmText: this.confirmLabel(id, this.data.orientation),
    })
    this.refreshGrid(card.name_zh, group)
  },
  chooseGrid(e) {
    const id = e.currentTarget.dataset.id
    if (!id) return
    if (this.isUsed(id)) return api.fail("这张牌已经放入其他牌位")
    this.setData({
      selectedId: id,
      confirmText: this.confirmLabel(id, this.data.orientation),
    })
  },
  confirmCard() {
    const card = this.data.catalog.find((item) => item.id === this.data.selectedId)
    if (!card) return api.fail("请先选择一张牌")
    if (this.isUsed(card.id)) return api.fail("这张牌已经放入其他牌位")
    const index = this.data.sheetIndex
    const slots = this.data.slots.map((slot, slotIndex) => {
      if (slotIndex !== index) return slot
      return {
        ...slot,
        card: {
          card_id: card.id,
          name: card.name_zh,
          orientation: this.data.orientation,
          image: deck.face(card.id),
          label: card.label,
        },
        flipped: true,
        named: true,
        landing: true,
      }
    })
    this.finishSheet(() => {
      this.commitSlots(slots, { status: "" })
      this.later(600, () => this.setSlotFlags(index, { landing: false }))
    })
  },
  interpret() {
    if (this.data.busy || !this.data.complete) return
    const { mode, question, spread, spreadId, sessionId, drawId, slots, significator, intent } = this.data
    const view = {
      question, spreadName: spread.name_zh, sessionId, drawId,
      cards: readingCards(slots, significator),
      beginReading: true,
    }
    if (mode === "offline") {
      view.manual = {
        question,
        spread_id: spreadId,
        cards: slots.map((slot) => ({
          position: slot.positionId,
          card_id: slot.card.card_id,
          orientation: slot.card.orientation,
        })),
      }
      if (intent) view.manual.intent = intent
      if (sessionId) view.manual.session_id = sessionId
    }
    this.setData({ busy: true })
    getApp().globalData.readingView = view
    navigation.open({
      url: "/pages/reading/reading",
      success: () => { if (!this._left) this.setData({ busy: false }) },
      fail: () => {
        this.setData({ busy: false })
        api.fail("打开解析页失败")
      },
    })
  },
})

definition.components = { "nav-bar": C0, "table-stage": C1, "card-face": C2, "card-back": C3, "ritual-wait": C4, "veil": C5 }
export default definition
</script>
<style scoped>
.page {
  min-height: 100vh;
  /* Contain the oversized table without limiting the height of long spreads. */
  overflow: hidden;
  padding: 8rpx 40rpx 48rpx;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
}

.flow {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  width: 100%;
  position: relative;
}

.table-bed {
  position: relative;
  margin: -36rpx -168rpx 0;
  transition: opacity 900ms ease, transform 1200ms cubic-bezier(0.22, 0.8, 0.2, 1);
}

.table-bed.fade {
  opacity: 0;
  pointer-events: none;
  transform: translate3d(0, 16rpx, 0) scale(0.98);
}

.table-bed.cleared {
  display: none;
}

.flow.revealing .mode {
  opacity: 0;
  pointer-events: none;
}

.table-bed table-stage {
  pointer-events: none;
}

.mode,
.panel {
  position: relative;
  z-index: 1;
}

.pending {
  color: #8b9290;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24rpx;
}

.retry {
  min-width: 200rpx;
}

.explain {
  background: #1c2120;
  border: 1px solid rgba(65, 72, 70, 0.85);
  border-radius: 24rpx;
  padding: 28rpx;
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.explain-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.tag,
.reason,
.footer,
.status,
.pick-label,
.slot-sub {
  color: #c1c8c5;
  font-size: 24rpx;
  line-height: 36rpx;
}

.tag {
  color: #e9c176;
}

.alt-label {
  display: block;
  margin-top: 20rpx;
  color: #8b9290;
  font-size: 22rpx;
  line-height: 32rpx;
}

.alt-scroll {
  margin-top: 12rpx;
  white-space: nowrap;
}

.alt-row,
.group-row {
  display: inline-flex;
  gap: 12rpx;
}

.chip {
  padding: 8rpx 24rpx;
  border-radius: 999rpx;
  background: #1c2120;
  border: 1px solid rgba(65, 72, 70, 0.9);
  color: #c1c8c5;
  font-size: 24rpx;
  line-height: 36rpx;
}

.chip.on {
  background: #1d3b36;
  border-color: rgba(233, 193, 118, 0.7);
  color: #e9c176;
}

.mode {
  position: relative;
  margin-top: 4rpx;
  display: flex;
  gap: 8rpx;
  padding: 8rpx;
  border-radius: 999rpx;
  background: #181d1c;
  border: 1px solid rgba(65, 72, 70, 0.75);
  max-height: 120rpx;
  overflow: hidden;
  transition: opacity 720ms ease, transform 720ms cubic-bezier(0.4, 0, 0.15, 1), max-height 720ms cubic-bezier(0.4, 0, 0.15, 1), margin 720ms ease, padding 720ms ease;
}

.mode.gone {
  opacity: 0;
  transform: translateY(-12rpx);
  max-height: 0;
  margin-top: 0;
  padding-top: 0;
  padding-bottom: 0;
  border-color: transparent;
  pointer-events: none;
}

.mode.slim {
  margin-top: 0;
}

.mode-thumb {
  position: absolute;
  top: 8rpx;
  bottom: 8rpx;
  left: 8rpx;
  width: calc(50% - 12rpx);
  border-radius: 999rpx;
  background: #1d3b36;
  border: 1px solid rgba(233, 193, 118, 0.4);
  box-sizing: border-box;
  transition: left 720ms cubic-bezier(0.4, 0, 0.15, 1);
}

.mode-thumb.to-right {
  left: calc(50% + 4rpx);
}

.mode-item {
  position: relative;
  z-index: 1;
  flex: 1;
  text-align: center;
  padding: 14rpx 8rpx;
  border-radius: 999rpx;
  color: #c1c8c5;
  font-size: 24rpx;
  background: transparent;
  transition: color 720ms ease;
}

.mode-item.on {
  color: #e9c176;
}

.deck-window {
  overflow: hidden;
  margin-top: 16rpx;
}

.online-drawn {
  position: relative;
  z-index: 6;
}

/* Keep full-size card geometry stable; only its visual scale changes. */
.online-drawn .slot-face {
  width: 100%;
  margin-bottom: -75%;
  transform: scale(0.5);
  transform-origin: 50% 0;
  transition: transform 1200ms cubic-bezier(0.22, 0.8, 0.2, 1), margin-bottom 1200ms cubic-bezier(0.22, 0.8, 0.2, 1);
}

.online-drawn.gather .slot-face {
  margin-bottom: 0;
  transform: scale(1);
  will-change: transform;
}

.interpret-pill {
  position: relative;
  z-index: 3;
  display: flex;
  align-items: center;
  justify-content: center;
  width: max-content;
  max-width: 86%;
  height: 88rpx;
  margin: 20rpx auto 0;
  padding: 0 64rpx;
  box-sizing: border-box;
  border-radius: 999rpx;
  background: #e9c176;
  color: #412d00;
  font-size: 28rpx;
  font-weight: 600;
  line-height: 88rpx;
  text-align: center;
  white-space: nowrap;
  opacity: 0;
  pointer-events: none;
  transition: opacity 520ms ease;
}

.interpret-pill-text {
  display: block;
  line-height: 88rpx;
  text-align: center;
}

.interpret-pill.show {
  opacity: 1;
  pointer-events: auto;
}

.deck-track {
  display: flex;
  width: 100%;
  align-items: stretch;
  transform: translateX(0);
  transition: transform 780ms cubic-bezier(0.4, 0, 0.15, 1);
}

.deck-track.show-offline {
  transform: translateX(-100%);
}

.deck-pane {
  width: 100%;
  flex: none;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
}

.sig {
  margin-top: 24rpx;
  display: flex;
  align-items: center;
  gap: 24rpx;
  padding: 20rpx 24rpx;
  background: rgba(29, 59, 54, 0.55);
  border: 1px solid rgba(233, 193, 118, 0.4);
  border-radius: 24rpx;
}

.sig-face {
  width: 120rpx;
  flex: none;
  perspective: 800px;
}

.sig-copy {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
  min-width: 0;
}

.sig-kicker {
  color: #e9c176;
  font-size: 22rpx;
  line-height: 32rpx;
  letter-spacing: 1rpx;
}

.sig-name {
  color: #e9c176;
  font-size: 32rpx;
  line-height: 44rpx;
  font-weight: 600;
}

.sig-note {
  color: #8b9290;
  font-size: 22rpx;
  line-height: 32rpx;
}

.spread {
  margin-top: 56rpx;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-content: flex-start;
  gap: 28rpx 20rpx;
}

.slot {
  width: calc((100% - 40rpx) / 3);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
}

.slot-face {
  width: 50%;
  perspective: 1200px;
}

.flip {
  position: relative;
  width: 100%;
  transform: rotateY(0deg);
  transform-style: preserve-3d;
  transition: transform 1350ms cubic-bezier(0.4, 0, 0.2, 1);
}

.flip.flipped {
  transform: rotateY(-180deg);
}

.flip.turning {
  will-change: transform;
}

.flip-face {
  width: 100%;
  -webkit-backface-visibility: hidden;
  backface-visibility: hidden;
}

/* Keep the back's layout height but stop painting it after the reveal. */
.flip.flipped:not(.turning) .flip-face.back {
  visibility: hidden;
}

.flip-face.front {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  transform: rotateY(180deg);
}

.flip.landing {
  animation: land-in 560ms cubic-bezier(0.4, 0, 0.15, 1);
}

@keyframes land-in {
  from {
    opacity: 0;
    transform: rotateY(-180deg) scale(0.96);
  }
  to {
    opacity: 1;
    transform: rotateY(-180deg) scale(1);
  }
}

.empty {
  position: relative;
  width: 100%;
  padding-bottom: 150%;
  border-radius: 12rpx;
  background: #181d1c;
  border: 1px dashed rgba(233, 193, 118, 0.65);
  box-sizing: border-box;
}

.empty.wait {
  border-color: #414846;
}

.empty.next {
  animation: slot-breathe 3.8s ease-in-out infinite;
}

@keyframes slot-breathe {
  0%,
  100% { border-color: rgba(233, 193, 118, 0.4); }
  50% { border-color: rgba(233, 193, 118, 0.9); }
}

.empty-inner {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  padding: 8rpx;
  box-sizing: border-box;
}

.empty-index,
.empty-mark {
  color: #e9c176;
}

.empty.wait .empty-index,
.empty.wait .empty-mark,
.empty.wait .empty-label,
.dim {
  color: #8b9290;
}

.empty-mark {
  font-size: 40rpx;
  line-height: 1;
}

.empty-label,
.slot-pos,
.slot-sub,
.grid-name {
  font-size: 22rpx;
  line-height: 32rpx;
  text-align: center;
}

.empty-label {
  font-size: 18rpx;
  line-height: 24rpx;
}

.slot-pos {
  color: #e9c176;
}

.unnamed {
  opacity: 0;
}

.slot-sub.named {
  animation: name-in 420ms ease-out;
}

@keyframes name-in {
  from { opacity: 0; }
  to { opacity: 1; }
}

.panel {
  position: relative;
  z-index: 32;
  margin-top: 32rpx;
  background: #1c2120;
  border: 1px solid rgba(65, 72, 70, 0.85);
  border-radius: 28rpx;
  padding: 28rpx;
  display: flex;
  flex-direction: column;
  gap: 24rpx;
}

.ritual {
  transition: opacity 180ms cubic-bezier(0.3, 0, 1, 1);
}

.ritual.fade {
  opacity: 0;
}

.deck {
  position: relative;
  width: 128rpx;
  height: 192rpx;
  margin: 0 auto 8rpx;
}

.deck-edge,
.deck-card {
  position: absolute;
  top: 0;
  width: 128rpx;
  height: 192rpx;
  box-sizing: border-box;
}

.deck-edge {
  z-index: 0;
  left: 8rpx;
  top: -8rpx;
  border-radius: 12rpx;
  background: #14211e;
  border: 2rpx solid rgba(233, 193, 118, 0.35);
}

.deck-card {
  left: 0;
  z-index: 1;
  overflow: hidden;
  transition: transform 280ms cubic-bezier(0.2, 0, 0, 1);
  transform-origin: center bottom;
}

.deck-card.c2 { z-index: 2; }
.deck-card.c3 { z-index: 3; }
.deck-card.c4 { z-index: 4; }

.deck.fanned .deck-card {
  transition-duration: 180ms;
}

.deck.fanned .c1 { transform: rotate(-12deg); }
.deck.fanned .c2 { transform: rotate(-4deg); }
.deck.fanned .c3 { transform: rotate(4deg); }
.deck.fanned .c4 { transform: rotate(12deg); }

.deck.cutting .c1,
.deck.cutting .c2 {
  animation: cut-left 480ms cubic-bezier(0.2, 0, 0, 1);
}

.deck.cutting .c3,
.deck.cutting .c4 {
  animation: cut-right 480ms cubic-bezier(0.2, 0, 0, 1);
}

@keyframes cut-left {
  0% { transform: translateX(0); }
  42% { transform: translateX(-36rpx); }
  100% { transform: translateX(0); }
}

@keyframes cut-right {
  0% { transform: translateX(0); }
  42% { transform: translateX(36rpx); }
  100% { transform: translateX(0); }
}

.pair {
  display: flex;
  gap: 20rpx;
}

.pair .btn-secondary {
  flex: 1;
}

.pick {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
  padding-top: 8rpx;
  border-top: 1px solid rgba(65, 72, 70, 0.55);
}

.pick-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.num,
.search {
  flex: 1;
  background: #0a0f0e;
  border: 1px solid #414846;
  border-radius: 999rpx;
  color: #dfe3e1;
  padding: 16rpx 28rpx;
  font-size: 28rpx;
}

.pick-btn {
  flex-shrink: 0;
  padding-left: 40rpx;
  padding-right: 40rpx;
}

.footer {
  margin-top: 28rpx;
  text-align: center;
}

.ribbon-wrap {
  margin-top: 20rpx;
}

.ribbon-kicker {
  display: block;
  color: #8b9290;
  font-size: 20rpx;
  line-height: 30rpx;
  text-align: center;
}

.ribbon-scroll {
  width: 100%;
  height: 176rpx;
  margin-top: 12rpx;
  white-space: nowrap;
}

.ribbon {
  display: inline-flex;
  flex-direction: row;
  align-items: flex-end;
  height: 176rpx;
  padding: 0 40rpx 8rpx 4rpx;
  box-sizing: border-box;
}

.ribbon-card {
  position: relative;
  width: 76rpx;
  flex: none;
  margin-right: -46rpx;
  z-index: 1;
  transition:
    transform 320ms cubic-bezier(0.4, 0, 0.15, 1),
    width 560ms cubic-bezier(0.4, 0, 0.15, 1),
    margin-right 560ms cubic-bezier(0.4, 0, 0.15, 1),
    opacity 320ms ease;
}

.ribbon-card.lift {
  transform: translateY(-18rpx);
  z-index: 6;
}

.ribbon-card.taken {
  width: 0;
  margin-right: 0;
  opacity: 0;
  overflow: hidden;
}

.ribbon-n {
  position: absolute;
  left: 2rpx;
  bottom: 12rpx;
  width: 30rpx;
  text-align: center;
  color: #e9c176;
  font-size: 16rpx;
  line-height: 1;
  z-index: 2;
}

.scatter {
  display: grid;
  width: 100%;
  pointer-events: auto;
}

.table-card {
  position: relative;
  min-width: 0;
  pointer-events: auto;
}

.table-card.taken {
  opacity: 0;
  pointer-events: none;
}

.scatter.dealing,
.dealing .table-card {
  pointer-events: none;
}

.dealing .table-card:not(.taken) {
  animation-name: deal-card;
  animation-timing-function: cubic-bezier(0.22, 0.72, 0.22, 1);
  animation-fill-mode: both;
}

@keyframes deal-card {
  to { transform: translate3d(0, 0, 0) scale(1); }
}

.table-card-back {
  width: 100%;
  filter: drop-shadow(0 8rpx 10rpx rgba(0, 0, 0, 0.45));
}

.dealing .table-card-back {
  filter: drop-shadow(0 2rpx 2rpx rgba(0, 0, 0, 0.25));
}

.table-card.lift:not(.taken) .table-card-back {
  animation: card-glow 480ms ease-in-out infinite alternate;
}

@keyframes card-glow {
  from { filter: drop-shadow(0 8rpx 10rpx rgba(0, 0, 0, 0.45)) brightness(1); }
  to { filter: drop-shadow(0 12rpx 16rpx rgba(233, 193, 118, 0.55)) brightness(1.28); }
}

.flyer {
  position: fixed;
  z-index: 45;
  pointer-events: none;
  transform-origin: center center;
}

.flyer.move {
  will-change: transform;
  transition: transform 860ms cubic-bezier(0.4, 0, 0.15, 1);
}

.sheet-mask {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 30;
  display: flex;
  align-items: flex-end;
}

.sheet-dim {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  background: rgba(10, 15, 14, 0.55);
  animation: veil-in 680ms cubic-bezier(0.4, 0, 0.15, 1);
}

.sheet-mask.closing .sheet-dim {
  animation: fade-out 560ms cubic-bezier(0.4, 0, 0.2, 1) forwards;
}

.sheet {
  position: relative;
  z-index: 1;
  width: 100%;
  max-height: 88vh;
  background: #262b2a;
  border-top: 1px solid rgba(233, 193, 118, 0.4);
  border-radius: 32rpx 32rpx 0 0;
  padding: 28rpx 40rpx calc(28rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 20rpx;
  animation: sheet-in 680ms cubic-bezier(0.4, 0, 0.15, 1);
}

.sheet-mask.closing .sheet {
  animation: sheet-out 560ms cubic-bezier(0.4, 0, 0.2, 1) forwards;
}

@keyframes sheet-in {
  from { transform: translateY(100%); }
  to { transform: none; }
}

@keyframes sheet-out {
  from { transform: none; }
  to { transform: translateY(100%); }
}

.sheet-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20rpx;
}

.sheet-title {
  display: block;
  margin-top: 6rpx;
  color: #e9c176;
  font-size: 44rpx;
  line-height: 56rpx;
  font-weight: 600;
}

.close {
  width: 72rpx;
  height: 72rpx;
  border-radius: 999rpx;
  border: 1px solid rgba(65, 72, 70, 0.9);
  background: #1c2120;
  color: #c1c8c5;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 36rpx;
  flex-shrink: 0;
}

.search-box {
  position: relative;
  z-index: 6;
}

.search-icon {
  position: absolute;
  left: 28rpx;
  top: 16rpx;
  color: #8b9290;
  z-index: 1;
}

.search {
  width: 100%;
  box-sizing: border-box;
  padding-left: 68rpx;
}

.dropdown {
  position: absolute;
  left: 0;
  right: 0;
  top: 88rpx;
  height: 320rpx;
  background: #0a0f0e;
  border: 1px solid #414846;
  border-radius: 20rpx;
  z-index: 5;
}

.drop-item,
.drop-empty {
  padding: 18rpx 24rpx;
  border-bottom: 1px solid rgba(65, 72, 70, 0.7);
  display: flex;
  flex-direction: column;
}

.drop-item.on {
  color: #e9c176;
}

.drop-item.used,
.drop-en,
.drop-empty {
  color: #8b9290;
}

.drop-en {
  font-size: 22rpx;
  line-height: 32rpx;
}

.group-scroll {
  white-space: nowrap;
}

.grid-scroll {
  height: 460rpx;
}

.grid {
  display: flex;
  flex-wrap: wrap;
  gap: 20rpx 16rpx;
}

.grid-card {
  width: calc((100% - 32rpx) / 3);
}

.grid-card.used {
  opacity: 0.38;
}

.grid-name {
  display: block;
  margin-top: 8rpx;
  color: #c1c8c5;
}

.grid-name.on {
  color: #e9c176;
}

.confirm {
  white-space: normal;
  line-height: 40rpx;
  padding-top: 22rpx;
  padding-bottom: 22rpx;
}

.num-mask {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 40;
  background: rgba(10, 15, 14, 0.82);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40rpx;
  box-sizing: border-box;
}

.num-dialog {
  width: 100%;
  background: #262b2a;
  border: 1px solid rgba(233, 193, 118, 0.4);
  border-radius: 32rpx;
  padding: 36rpx;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.num-title {
  color: #e9c176;
  font-size: 48rpx;
  line-height: 60rpx;
  font-weight: 600;
}

.num-desc {
  color: #c1c8c5;
  font-size: 26rpx;
  line-height: 40rpx;
}

.num-dialog .num {
  width: 100%;
  box-sizing: border-box;
  margin-top: 8rpx;
}

.num-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12rpx;
  margin-top: 8rpx;
  padding-top: 16rpx;
  border-top: 1px solid rgba(65, 72, 70, 0.55);
}

@media (prefers-reduced-motion: reduce) {
  .dealing .table-card:not(.taken) {
    animation-delay: 0ms !important;
    animation-duration: 1ms !important;
    transform: none !important;
  }

  .flip,
  .flip-face,
  .online-drawn .slot-face,
  .table-bed,
  .deck-card,
  .ritual,
  .empty.next,
  .slot-sub.named,
  .sheet,
  .sheet-dim,
  .flip.landing,
  .flyer.move,
  .table-card-back,
  .ribbon-card,
  .deck-track,
  .mode,
  .mode-thumb {
    animation: none !important;
    transition: none !important;
  }

}

</style>
