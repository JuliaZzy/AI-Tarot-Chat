<!-- Generated from miniprogram/pages/reading/reading; edit the source and run npm run sync. -->
<template>
<view class="page">
  <nav-bar title="牌面解析" :show-back="(true)" :back-home="(true)" :show-bookmark="(true)" @bookmark="save" />

  <view :class="&quot;flow &quot; + (motion === 'page-leave' ? 'page-leave' : '')">
  <view :class="&quot;enter &quot; + (motion === 'page-enter' ? 'page-enter' : '')">
  <view class="ask">
    <text class="kicker mono">所问之事 · {{spreadName}}</text>
    <text class="ask-text">“{{question}}”</text>
  </view>

  <view class="spread">
    <view v-for="(item, index) in cards" :key="item.index" class="slot">
      <card-face :src="(item.image)" :name="(item.name)" :reversed="(item.orientation === 'reversed')" />
      <text class="slot-line"><text class="slot-no mono">{{item.index}}</text> {{item.position}} · {{item.name}}（{{item.side}}）</text>
    </view>
  </view>

  <view v-if="!hasReading" class="panel">
    <text class="missing">这组牌还没有解读。</text>
    <button class="btn-primary block" hover-class="pressed" :disabled="(busy)" @tap="generate">生成解读</button>
  </view>
  </view>

  <template v-if="hasReading">
    <view class="articles">
      <view class="summary rise" :style="&quot;animation-delay: &quot; + (summaryDelay) + &quot;ms&quot;">
        <view class="summary-head">
          <text class="article-title serif">综合星象指引</text>
          <text class="spark">✦</text>
        </view>
        <rich-text class="rich" :nodes="(overallNodes)" />
      </view>

      <template v-if="showSplit">
        <template v-for="(item, index) in cards" :key="item.index">
          <view v-if="cardNotes[index]" :class="&quot;article fold rise &quot; + (item.open ? 'open' : '')" :style="&quot;animation-delay: &quot; + (item.delay) + &quot;ms&quot;">
            <view class="card-line" hover-class="pressed" :data-index="(index)" @tap="toggleCard">
              <view class="card-id">
                <text class="card-no mono">{{item.index}}</text>
                <text class="card-pos">{{item.position}}</text>
                <text class="card-dot">·</text>
                <text class="card-name serif">{{item.name}}</text>
                <text class="card-side">（{{item.side}}）</text>
              </view>
              <text class="fold-mark">›</text>
            </view>
            <view class="fold-body">
              <view class="fold-inner">
                <rich-text class="rich" :nodes="(cardNodes[index])" />
              </view>
            </view>
          </view>
        </template>
      </template>
      <view v-else-if="cardSection" :class="&quot;article fold rise &quot; + (cardSectionOpen ? 'open' : '')" style="animation-delay: 80ms">
        <view class="card-line" hover-class="pressed" @tap="toggleSection">
          <text class="article-title serif">逐张解读</text>
          <text class="fold-mark">›</text>
        </view>
        <view class="fold-body">
          <view class="fold-inner">
            <rich-text class="rich" :nodes="(cardSectionNodes)" />
          </view>
        </view>
      </view>
    </view>
  </template>

  <view v-if="hasReading &amp;&amp; followups.length" class="thread">
    <view v-for="(item, index) in followups" :key="item.id" class="turn">
      <view class="bubble mine">
        <text class="bubble-text">{{item.question}}</text>
      </view>
      <view class="bubble theirs">
        <text class="who">占卜师</text>
        <text v-if="item.pending" class="stream-text">{{item.content}}<text class="caret">▍</text></text>
        <rich-text v-else-if="item.content" class="rich" :nodes="(item.nodes)" />
      </view>
    </view>
  </view>

  <view id="follow-end"></view>
  <view v-if="hasReading" class="composer-space" :style="&quot;height: &quot; + (composerHeight + keyboardInset) + &quot;px;&quot;"></view>
  <text v-else class="disclaimer">仅供娱乐与自我反思，不替代医疗、法律或财务建议。</text>
  </view>

  <view v-if="hasReading" :class="&quot;composer-dock &quot; + (composerFocused ? 'focused' : '') + &quot; &quot; + (keyboardInset ? 'raised' : '')" :style="&quot;bottom: &quot; + (keyboardInset) + &quot;px;&quot;">
    <view class="composer">
      <textarea class="composer-input" :style="&quot;height: &quot; + (composerLines * 44) + &quot;rpx;&quot;" maxlength="1000" :value="(followQuestion)" placeholder="基于这组牌，继续问" placeholder-class="ph" :disabled="(busy)" confirm-type="send" :adjust-position="(false)" :show-confirm-bar="(false)" aria-label="追问内容" @input="onFollow" @confirm="sendFollow" @focus="onComposerFocus" @blur="onComposerBlur" @linechange="onComposerLineChange" @keyboardheightchange="onComposerKeyboard" />
      <button class="send" size="mini" hover-class="pressed" :disabled="(busy || !canSend)" aria-label="发送追问" @tap="sendFollow">
        <view class="send-arrow" aria-hidden="true"></view>
      </button>
    </view>
    <text class="disclaimer">仅供娱乐与自我反思，不替代医疗、法律或财务建议。</text>
  </view>

  <ritual-wait v-if="waitLabel" cover :cycle="(waitLabel === '正在解读')" :label="(waitLabel)" />
  <veil />
</view>

</template>
<script>
import { definePage } from '../../platform/legacy'
import C0 from '../../components/nav-bar/nav-bar.vue'
import C1 from '../../components/card-face/card-face.vue'
import C2 from '../../components/ritual-wait/ritual-wait.vue'
import C3 from '../../components/veil/veil.vue'
import api from "../../utils/api"
import { toNodes } from "../../utils/markdown"
import { parseReading, separateCardReading, splitCardNotes } from "../../utils/reading"

function decorateFollowups(items) {
  return (items || []).map((item) => ({
    id: item.id,
    question: item.question,
    content: item.content || "",
    nodes: toNodes(item.content, { color: "#c1c8c5" }),
    pending: !!item.pending,
  }))
}

const definition = definePage({
  data: {
    question: "",
    spreadName: "",
    sessionId: "",
    drawId: "",
    cards: [],
    followups: [],
    overall: "",
    overallNodes: [],
    advice: [],
    cardNotes: [],
    cardNodes: [],
    cardSection: "",
    cardSectionTitle: "",
    cardSectionNodes: [],
    showSplit: false,
    cardSectionOpen: false,
    hasReading: false,
    followQuestion: "",
    canSend: false,
    composerFocused: false,
    composerLines: 2,
    composerHeight: 0,
    keyboardInset: 0,
    busy: false,
    waitLabel: "",
    summaryDelay: 0,
    motion: "",
  },
  onUnload() {
    this._left = true
    clearTimeout(this._focusTimer)
    if (this._viewport) {
      this._viewport.removeEventListener("resize", this._viewportChanged)
      this._viewport.removeEventListener("scroll", this._viewportChanged)
    }
    if (this._followTask) this._followTask.cancel()
  },
  onLoad() {
    const view = getApp().globalData.readingView
    if (!view) {
      uni.reLaunch({ url: "/pages/home/home" })
      return
    }
    this.show(view)
    // H5 / Capacitor: the visual viewport shrinks even when the layout viewport does not.
    if (typeof window !== "undefined" && window.visualViewport) {
      this._viewport = window.visualViewport
      this._viewportChanged = () => {
        const inset = Math.max(0, Math.round(window.innerHeight - this._viewport.height - this._viewport.offsetTop))
        this.setKeyboardInset(inset)
      }
      this._viewport.addEventListener("resize", this._viewportChanged)
      this._viewport.addEventListener("scroll", this._viewportChanged)
    }
  },
  onReady() {
    this.measureComposer()
  },
  onResize() {
    this.measureComposer()
    if (this._viewportChanged) this._viewportChanged()
  },
  show(view) {
    const parsed = parseReading(view.content)
    const cards = view.cards || []
    const pieces = splitCardNotes(parsed.cards, cards)
    const cardNotes = cards.map((card, index) => {
      const found = pieces.find((piece) => piece.index === index)
      return found ? separateCardReading(found.text) : ""
    })
    const overall = [parsed.overall || "牌面已经连成一个整体。"].concat(parsed.advice || []).filter(Boolean).join("\n\n")
    let seen = 0
    const shown = cards.map((card, index) => {
      const delay = cardNotes[index] ? 80 + seen * 40 : 0
      if (cardNotes[index]) seen += 1
      return { ...card, delay, open: false }
    })
    const filled = cardNotes.filter(Boolean).length
    this.setData({
      question: view.question || "",
      spreadName: view.spreadName || "",
      sessionId: view.sessionId || "",
      drawId: view.drawId || "",
      motion: this.data.motion === "page-leave" ? "page-leave" : "page-enter",
      summaryDelay: 0,
      cards: shown,
      followups: decorateFollowups(view.followups),
      overall,
      overallNodes: toNodes(overall, { color: "#dfe3e1", indent: true }),
      advice: parsed.advice,
      cardNotes,
      cardNodes: cardNotes.map((text) => toNodes(text, { color: "#c1c8c5" })),
      cardSection: parsed.cards,
      cardSectionTitle: cards.map((card) => `${card.index} ${card.position} · ${card.name}（${card.side}）`).join("  ·  ") || "牌面",
      cardSectionNodes: toNodes(parsed.cards, { color: "#c1c8c5" }),
      showSplit: filled === cards.length && filled >= 1,
      cardSectionOpen: false,
      hasReading: !!view.content,
      followQuestion: "",
      canSend: false,
      composerLines: 2,
    })
    this.measureComposer()
  },
  remember(followups) {
    const next = { ...(getApp().globalData.readingView || {}), followups }
    getApp().globalData.readingView = next
  },
  afterRender(callback) {
    if (this.$nextTick) this.$nextTick(callback)
    else uni.nextTick(callback)
  },
  scrollFollow() {
    this.afterRender(() => {
      if (!this._left) uni.pageScrollTo({ selector: "#follow-end", duration: 200 })
    })
  },
  measureComposer() {
    this.afterRender(() => {
      if (this._left || !this.data.hasReading) return
      uni.createSelectorQuery().in(this).select(".composer-dock").boundingClientRect((rect) => {
        if (rect && !this._left) this.setData({ composerHeight: Math.ceil(rect.height) })
      }).exec()
    })
  },
  setKeyboardInset(height) {
    const keyboardInset = Math.max(0, Number(height) || 0)
    if (keyboardInset === this.data.keyboardInset) return
    this.setData({ keyboardInset })
    this.measureComposer()
    if (this.data.composerFocused) this.scrollFollow()
  },
  onComposerKeyboard(e) {
    if (!this._viewport) this.setKeyboardInset(e.detail.height)
  },
  onComposerFocus(e) {
    this.setData({ composerFocused: true })
    if (this._viewportChanged) this._viewportChanged()
    else if (e.detail.height !== undefined) this.setKeyboardInset(e.detail.height)
    this.scrollFollow()
    clearTimeout(this._focusTimer)
    this._focusTimer = setTimeout(() => this.scrollFollow(), 350)
  },
  onComposerBlur() {
    clearTimeout(this._focusTimer)
    this.setData({ composerFocused: false })
  },
  onComposerLineChange(e) {
    const composerLines = Math.max(2, Math.min(5, e.detail.lineCount || 2))
    if (composerLines === this.data.composerLines) return
    this.setData({ composerLines })
    this.measureComposer()
    if (this.data.composerFocused) this.scrollFollow()
  },
  save() {
    uni.showToast({ title: "已记入占卜记录", icon: "none" })
  },
  toggleCard(e) {
    const index = Number(e.currentTarget.dataset.index)
    const card = this.data.cards[index]
    if (!card) return
    this.setData({ [`cards[${index}].open`]: !card.open })
  },
  toggleSection() {
    this.setData({ cardSectionOpen: !this.data.cardSectionOpen })
  },
  onFollow(e) {
    const followQuestion = e.detail.value
    this.setData({ followQuestion, canSend: !!followQuestion.trim() })
  },
  async generate() {
    if (this.data.busy || !this.data.drawId) return
    this.setData({ busy: true, waitLabel: "正在解读" })
    try {
      const reading = await api.post("/readings", { draw_id: this.data.drawId })
      const next = {
        ...(getApp().globalData.readingView || {}),
        content: reading.content || "",
        readingId: reading.reading_id,
        followups: this.data.followups,
      }
      getApp().globalData.readingView = next
      this.show(next)
    } catch (error) {
      api.fail(error.message)
    } finally {
      this.setData({ busy: false, waitLabel: "" })
    }
  },
  async sendFollow() {
    const question = this.data.followQuestion.trim()
    if (!question || this.data.busy) return
    if (!this.data.sessionId) return api.fail("这次记录没有会话，无法追问")
    const id = Date.now()
    const index = this.data.followups.length
    const followups = this.data.followups.concat([{ id, question, content: "", nodes: [], pending: true }])
    this.setData({ followups, followQuestion: "", canSend: false, composerLines: 2, busy: true })
    this.measureComposer()
    this.scrollFollow()
    const paint = (text, pending) => {
      if (this._left) return
      if (pending) {
        this.setData({ [`followups[${index}].content`]: text })
        return
      }
      this.setData({
        [`followups[${index}].content`]: text,
        [`followups[${index}].nodes`]: text ? toNodes(text, { color: "#c1c8c5" }) : [],
        [`followups[${index}].pending`]: pending,
      })
    }
    try {
      const task = api.followStream(this.data.sessionId, {
        question,
        draw_id: this.data.drawId || undefined,
      }, (event) => {
        if (event.type === "text") paint(event.text || "", true)
      })
      this._followTask = task
      const data = await task.done
      if (this._left) return
      const text = (data && data.content) || ""
      paint(text, false)
      this.remember(this.data.followups.map((item) => (
        item.id === id ? { id, question, content: text } : { id: item.id, question: item.question, content: item.content }
      )))
      this.scrollFollow()
    } catch (error) {
      if (this._left || error.message === "已取消") return
      const current = (this.data.followups || []).find((item) => item.id === id)
      if (!current || !current.content) {
        this.setData({
          followups: this.data.followups.filter((item) => item.id !== id),
          followQuestion: question,
          canSend: true,
        })
      } else {
        paint(current.content, false)
      }
      api.fail(error.message)
    } finally {
      this._followTask = null
      if (!this._left) this.setData({ busy: false })
    }
  },
})

definition.components = { "nav-bar": C0, "card-face": C1, "ritual-wait": C2, "veil": C3 }
export default definition
</script>
<style scoped>
.page {
  min-height: 100vh;
  padding: 8rpx 40rpx 64rpx;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 28rpx;
}

.flow,
.enter {
  display: flex;
  flex-direction: column;
  gap: 28rpx;
}

.ask,
.article,
.panel {
  background: #181d1c;
  border: 1px solid rgba(65, 72, 70, 0.8);
  border-radius: 24rpx;
  padding: 28rpx;
}

.ask,
.article,
.summary,
.panel {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.ask-text,
.body {
  font-size: 28rpx;
  line-height: 44rpx;
  white-space: pre-wrap;
}

.body {
  color: #c1c8c5;
}

.body.light {
  color: #dfe3e1;
}

.spread {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 24rpx 16rpx;
}

.slot {
  width: calc((100% - 32rpx) / 3);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6rpx;
}

.slot-line {
  width: 100%;
  color: #8b9290;
  font-size: 20rpx;
  line-height: 30rpx;
  text-align: center;
}

.slot-no {
  color: #e9c176;
}

.disclaimer,
.dialog-desc,
.missing {
  color: #8b9290;
  font-size: 22rpx;
  line-height: 34rpx;
  text-align: center;
}

.articles {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.article {
  background: #1c2120;
}

.summary-head,
.dialog-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.card-line {
  display: flex;
  align-items: center;
  gap: 12rpx;
  width: 100%;
}

.card-id {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8rpx 12rpx;
  flex: 1;
  min-width: 0;
}

.fold {
  gap: 0;
}

.fold-mark {
  flex: none;
  display: inline-block;
  color: #e9c176;
  font-size: 36rpx;
  line-height: 40rpx;
  transform: rotate(0deg);
  transition: transform 640ms cubic-bezier(0.4, 0, 0.15, 1);
}

.fold .card-line {
  border-bottom: 1px solid transparent;
  transition: padding-bottom 640ms cubic-bezier(0.4, 0, 0.15, 1), border-color 640ms ease;
}

.fold.open .card-line {
  padding-bottom: 16rpx;
  border-bottom-color: rgba(233, 193, 118, 0.22);
}

.fold.open .fold-mark {
  transform: rotate(90deg);
}

.fold-body {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 640ms cubic-bezier(0.4, 0, 0.15, 1);
}

.fold.open .fold-body {
  grid-template-rows: 1fr;
}

.fold-inner {
  min-height: 0;
  overflow: hidden;
  opacity: 0;
  transition: opacity 520ms ease, padding-top 640ms cubic-bezier(0.4, 0, 0.15, 1);
}

.fold.open .fold-inner {
  opacity: 1;
  padding-top: 12rpx;
}

.card-no {
  flex: none;
  color: #e9c176;
  font-size: 22rpx;
  line-height: 32rpx;
  letter-spacing: 1rpx;
  padding: 2rpx 12rpx;
  border-radius: 8rpx;
  background: rgba(233, 193, 118, 0.12);
  border: 1px solid rgba(233, 193, 118, 0.4);
}

.card-pos {
  color: #adcdc6;
  font-size: 28rpx;
  line-height: 40rpx;
}

.card-dot {
  color: rgba(233, 193, 118, 0.55);
  font-size: 28rpx;
  line-height: 40rpx;
}

.card-name {
  color: #e9c176;
  font-size: 36rpx;
  line-height: 48rpx;
  font-weight: 600;
}

.card-side {
  color: #c1c8c5;
  font-size: 24rpx;
  line-height: 36rpx;
}

.rich {
  display: block;
  width: 100%;
}

.article-title {
  color: #e9c176;
  font-size: 36rpx;
  line-height: 48rpx;
  font-weight: 600;
}

.summary {
  background: rgba(29, 59, 54, 0.62);
  border: 1px solid rgba(233, 193, 118, 0.4);
  border-radius: 24rpx;
  padding: 28rpx;
}

.spark {
  color: #e9c176;
  font-size: 36rpx;
}

.thread {
  display: flex;
  flex-direction: column;
  gap: 28rpx;
}

.turn {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.bubble {
  max-width: 86%;
  min-width: 0;
  box-sizing: border-box;
  border-radius: 24rpx;
  padding: 20rpx 24rpx;
  overflow-wrap: anywhere;
}

.bubble.mine {
  align-self: flex-end;
  background: rgba(233, 193, 118, 0.16);
  border: 1px solid rgba(233, 193, 118, 0.45);
  border-bottom-right-radius: 8rpx;
}

.bubble.theirs {
  align-self: flex-start;
  background: #1c2120;
  border: 1px solid rgba(65, 72, 70, 0.8);
  border-bottom-left-radius: 8rpx;
}

.who {
  display: block;
  margin-bottom: 8rpx;
  color: #e9c176;
  font-size: 22rpx;
  line-height: 32rpx;
}

.bubble-text {
  color: #f3efe4;
  font-size: 28rpx;
  line-height: 44rpx;
  white-space: pre-wrap;
}

.stream-text {
  color: #c1c8c5;
  font-size: 15px;
  line-height: 1.9;
  white-space: pre-wrap;
  text-align: justify;
}

.caret {
  color: #e9c176;
  font-size: 28rpx;
  line-height: 44rpx;
  animation: blink 1s steps(1) infinite;
}

.composer-dock {
  position: fixed;
  left: 0;
  right: 0;
  z-index: 20;
  max-width: 480px;
  margin: 0 auto;
  box-sizing: border-box;
  padding: 20rpx 40rpx calc(16rpx + env(safe-area-inset-bottom));
  background: #0f1413;
  border-top: 1px solid rgba(65, 72, 70, 0.35);
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.composer-dock.raised {
  padding-bottom: 16rpx;
}

.composer {
  position: relative;
  box-sizing: border-box;
  padding: 24rpx 108rpx 24rpx 26rpx;
  background: #1c2120;
  border: 1px solid #414846;
  border-radius: 32rpx;
  transition: border-color 180ms ease;
}

.focused .composer {
  border-color: rgba(233, 193, 118, 0.7);
}

.composer-input {
  display: block;
  width: 100%;
  min-height: 88rpx;
  max-height: 220rpx;
  box-sizing: border-box;
  padding: 0;
  background: transparent;
  border: 0;
  color: #dfe3e1;
  font-size: 28rpx;
  line-height: 44rpx;
}

.composer .send {
  position: absolute;
  right: 16rpx;
  bottom: 16rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64rpx;
  height: 64rpx;
  min-width: 64rpx;
  max-width: 64rpx;
  min-height: 64rpx;
  max-height: 64rpx;
  margin: 0;
  padding: 0;
  box-sizing: border-box;
  background: #e9c176;
  color: #412d00;
  border: 0;
  border-radius: 16rpx;
  line-height: 1;
}

.composer .send[disabled] {
  background: #343c39;
  color: #79837e;
  opacity: 1;
}

.send-arrow {
  position: relative;
  width: 28rpx;
  height: 32rpx;
}

.send-arrow::before {
  content: "";
  position: absolute;
  top: 2rpx;
  left: 5rpx;
  width: 18rpx;
  height: 18rpx;
  box-sizing: border-box;
  border-top: 3rpx solid currentColor;
  border-left: 3rpx solid currentColor;
  transform: rotate(45deg);
}

.send-arrow::after {
  content: "";
  position: absolute;
  top: 2rpx;
  bottom: 0;
  left: 13rpx;
  width: 3rpx;
  border-radius: 3rpx;
  background: currentColor;
}

.disclaimer {
  display: block;
  text-align: center;
}

@keyframes blink {
  0%,
  45% { opacity: 1; }
  50%,
  100% { opacity: 0; }
}

@media (prefers-reduced-motion: reduce) {
  .fold-mark,
  .fold .card-line,
  .fold-body,
  .fold-inner,
  .caret {
    transition: none !important;
    animation: none !important;
  }
}

</style>
