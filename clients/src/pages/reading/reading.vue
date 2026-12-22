<!-- Generated from miniprogram/pages/reading/reading; edit the source and run npm run sync. -->
<template>
<view class="page">
  <nav-bar title="牌面解析" :show-back="(true)" :back-home="(true)" :show-bookmark="(!busy || hasReading)" @bookmark="save" />

  <view :class="&quot;flow &quot; + (motion === 'page-leave' ? 'page-leave' : '')">
  <view :class="&quot;enter &quot; + (motion === 'page-enter' ? 'page-enter' : '')">
  <view class="ask">
    <text class="kicker mono">所问之事 · {{spreadName}}</text>
    <text class="ask-text">“{{question}}”</text>
  </view>

  <view v-if="cards.length" :class="&quot;spread count-&quot; + (cards.length)">
    <view v-for="(item, index) in cards" :key="item.index" class="slot">
      <view class="thumbnail">
        <card-face :src="(item.image)" :name="(item.name)" :reversed="(item.orientation === 'reversed')" />
      </view>
      <text class="slot-name">{{item.name}}</text>
      <text class="slot-position">{{item.position}}</text>
      <text :class="&quot;slot-side &quot; + (item.orientation === 'reversed' ? 'reverse' : '')"><text class="mono">{{item.index}}</text> · {{item.side}}</text>
    </view>
  </view>

  <view v-if="!hasReading &amp;&amp; !busy" class="panel">
    <text class="missing">{{readingError || "这组牌还没有解读。"}}</text>
    <button v-if="drawId" class="btn-primary block" hover-class="pressed" @tap="generate">生成解读</button>
  </view>
  </view>

  <template v-if="hasReading || busy">
    <view class="articles">
      <view :class="&quot;summary overall fold arrive &quot; + (overallOpen ? 'open' : '')">
        <view class="summary-head" :hover-class="(overall ? 'pressed' : 'none')" @tap="toggleOverall" aria-role="button" :aria-disabled="(!overall)" :aria-expanded="(overallOpen)">
          <text class="article-title serif">综合星象指引</text>
          <view class="overall-state">
            <template v-if="!overall">
              <text>解读中</text>
              <text class="spark waiting-star">✦</text>
            </template>
            <template v-else>
              <text v-if="!overallOpen">已完成</text>
              <text class="fold-mark">›</text>
            </template>
          </view>
        </view>
        <view class="fold-body" :aria-hidden="(!overallOpen)">
          <view class="fold-inner">
            <rich-text v-if="overall" class="rich" :nodes="(overallNodes)" />
          </view>
        </view>
      </view>

      <template v-if="showSplit">
        <template v-for="(item, index) in cards" :key="item.index">
          <view v-if="cardNotes[index]" :class="&quot;article fold arrive &quot; + (item.open ? 'open' : '')" :style="&quot;animation-delay: &quot; + (item.delay) + &quot;ms&quot;">
            <view class="card-line" hover-class="pressed" :data-index="(index)" @tap="toggleCard">
              <view class="card-thumb">
                <card-face :src="(item.image)" :name="(item.name)" :reversed="(item.orientation === 'reversed')" />
              </view>
              <view class="card-id">
                <text class="card-no mono">{{item.index}}</text>
                <text class="card-pos">{{item.position}}</text>
                <view class="card-divider" aria-hidden="true"></view>
                <text class="card-name">{{item.name}}</text>
                <text class="card-side">{{item.side}}</text>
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
      <view v-else-if="cardSection" :class="&quot;article fold arrive &quot; + (cardSectionOpen ? 'open' : '')" style="animation-delay: 80ms">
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
      <view v-if="staged &amp;&amp; adviceNodes.length" class="summary arrive">
        <view class="summary-head">
          <text class="article-title serif">建议与反思</text>
          <text class="spark">✦</text>
        </view>
        <rich-text class="rich" :nodes="(adviceNodes)" />
      </view>
    </view>
  </template>

  <ritual-wait v-if="busy &amp;&amp; !hasReading" wave />

  <view v-if="hasReading &amp;&amp; followups.length" class="thread">
    <view v-for="(item, index) in followups" :key="item.id" class="turn">
      <view class="bubble mine">
        <text class="bubble-text">{{item.question}}</text>
      </view>
      <view class="bubble theirs">
        <view class="reply-head">
          <text class="who">占卜师</text>
          <view v-if="item.pending" class="reply-wait">
            <ritual-wait wave compact label="正在思考" />
          </view>
        </view>
        <rich-text v-for="(paragraph, pIndex) in item.paragraphs" :key="paragraph.index" :class="&quot;rich &quot; + (item.live ? 'arrive' : '')" :nodes="(paragraph.nodes)" />
      </view>
    </view>
  </view>

  <view v-if="hasReading" class="composer-space" :style="&quot;height: &quot; + (composerHeight + keyboardInset) + &quot;px;&quot;"></view>
  <text v-else class="disclaimer">仅供娱乐与自我反思，不替代医疗、法律或财务建议。</text>
  </view>

  <view v-if="hasReading" :class="&quot;composer-dock &quot; + (composerFocused ? 'focused' : '') + &quot; &quot; + (keyboardInset ? 'raised' : '')" :style="&quot;bottom: &quot; + (keyboardInset) + &quot;px;&quot;">
    <view class="composer">
      <textarea class="composer-input" :style="&quot;height: &quot; + (composerLines * 44) + &quot;rpx;&quot;" maxlength="1000" :value="(followQuestion)" placeholder="基于这组牌，继续问" placeholder-class="ph" :disabled="(busy)" confirm-type="send" :fixed="(true)" :adjust-position="(false)" :show-confirm-bar="(false)" aria-label="追问内容" @input="onFollow" @confirm="sendFollow" @focus="onComposerFocus" @blur="onComposerBlur" @linechange="onComposerLineChange" @keyboardheightchange="onComposerKeyboard" />
      <button class="send" size="mini" hover-class="pressed" :disabled="(busy || !canSend)" aria-label="发送追问" @mousedown="keepComposerFocus" @tap="sendFollow">
        <view class="send-arrow" aria-hidden="true"></view>
      </button>
    </view>
    <text v-if="!composerFocused &amp;&amp; !keyboardInset" class="disclaimer">仅供娱乐与自我反思，不替代医疗、法律或财务建议。</text>
  </view>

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
import { parseReading, separateCardReading, splitCardNotes, readingStages } from "../../utils/reading"

function followParagraphs(text) {
  return (text || "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
    .map((line, index) => ({ index, nodes: toNodes(line, { color: "#c1c8c5" }) }))
}

function decorateFollowups(items) {
  return (items || []).map((item) => ({
    id: item.id,
    question: item.question,
    content: item.content || "",
    paragraphs: followParagraphs(item.content),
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
    overallOpen: false,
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
    staged: false,
    readingError: "",
    adviceNodes: [],
    followQuestion: "",
    canSend: false,
    composerFocused: false,
    composerLines: 2,
    composerHeight: 0,
    keyboardInset: 0,
    busy: false,
    motion: "",
  },
  onUnload() {
    this._left = true
    // Unsubscribe locally. The accepted job owns generation and persistence.
    if (this._stages) this._stages.stop()
    if (this._readingTask) this._readingTask.cancel()
    if (this._viewport) {
      this._viewport.removeEventListener("resize", this._viewportChanged)
      this._viewport.removeEventListener("scroll", this._viewportChanged)
    }
    if (this._followTask) this._followTask.cancel()
  },
  onLoad() {
    this._readingStarted = false
    const view = getApp().globalData.readingView
    if (!view) {
      uni.reLaunch({ url: "/pages/home/home" })
      return
    }
    if (!view.content && (view.beginReading || view.jobId)) {
      delete view.beginReading
      this.startReading(view)
    } else {
      this.show(view)
    }
    // H5 / Capacitor: the visual viewport shrinks even when the layout viewport does not.
    if (typeof window !== "undefined" && window.visualViewport) {
      this._viewport = window.visualViewport
      this._viewportChanged = () => {
        const inset = Math.max(0, Math.round(window.innerHeight - this._viewport.height - this._viewport.offsetTop))
        this.setKeyboardInset(inset)
      }
      this._viewport.addEventListener("resize", this._viewportChanged)
      this._viewport.addEventListener("scroll", this._viewportChanged)
    } else {
      this._restWindow = uni.getWindowInfo ? uni.getWindowInfo() : uni.getSystemInfoSync()
    }
  },
  onReady() {
    this.measureComposer()
  },
  onPageScroll({ scrollTop }) {
    // Once the reader has moved, only their tap may expand the summary.
    if (scrollTop > 0 && !this.data.overall) this._readingStarted = true
  },
  onResize(e) {
    this.measureComposer()
    if (this._viewportChanged) return this._viewportChanged()
    // A keyboard resize can arrive before the focus event. Keep the unoccluded height.
    const size = e.size
    if (!this._restWindow || size.windowWidth !== this._restWindow.windowWidth ||
        size.windowHeight > this._restWindow.windowHeight) {
      this._restWindow = size
    }
    this.updateNativeKeyboard(this._keyboardHeight, size)
  },
  async startReading(view) {
    const cards = view.cards.map((card) => ({ ...card, open: false, delay: 0 }))
    this.setData({
      question: view.question, spreadName: view.spreadName, sessionId: view.sessionId,
      drawId: view.drawId, cards, motion: "page-enter", busy: true, staged: true, showSplit: true,
      cardNotes: cards.map(() => ""), cardNodes: cards.map(() => []),
    })
    const stages = readingStages(cards, (index, text) => {
      if (this._left) return
      if (index < cards.length) {
        const note = separateCardReading(text)
        this.setData({
          [`cardNotes[${index}]`]: note,
          [`cardNodes[${index}]`]: toNodes(note, { color: "#c1c8c5" }),
        })
      } else if (index === cards.length) {
        this.setOverall(text)
      } else {
        this.setData({ adviceNodes: toNodes(text, { color: "#dfe3e1" }) })
      }
    }, (result) => {
      if (this._left) return
      const drawId = result.draw_id || view.drawId
      const sessionId = result.session_id || view.sessionId
      const next = { ...view, drawId, sessionId, content: result.content, readingId: result.reading_id, followups: [] }
      delete next.manual
      delete next.jobId
      if (getApp().globalData.readingView === view) getApp().globalData.readingView = next
      this.setData({ drawId, sessionId, busy: false, hasReading: true })
      this.measureComposer()
    })
    this._stages = stages
    try {
      this._readingTask = api.readingStream(view, stages.update)
      const result = await this._readingTask.done
      if (!this._left) stages.complete(result)
    } catch (error) {
      stages.stop()
      if (this._left) return
      this.setData({
        busy: false, staged: false, overall: "", overallNodes: [], overallOpen: false,
        readingError: error.message || "任务失败",
      })
    } finally {
      this._readingTask = null
    }
  },
  setOverall(text) {
    const patch = { overall: text, overallNodes: toNodes(text, { color: "#dfe3e1", indent: true }) }
    // Only the first snapshot decides. A correction must preserve a manual fold.
    if (!this.data.overall) patch.overallOpen = !this._readingStarted
    this.setData(patch)
  },
  toggleOverall() {
    if (this.data.overall) this.setData({ overallOpen: !this.data.overallOpen })
  },
  show(view) {
    const parsed = parseReading(view.content)
    const cards = view.cards || []
    const pieces = splitCardNotes(parsed.cards, cards)
    const cardNotes = cards.map((card, index) => {
      const found = pieces.find((piece) => piece.index === index)
      return found ? separateCardReading(found.text) : ""
    })
    const overall = view.content
      ? [parsed.overall || "牌面已经连成一个整体。"].concat(parsed.advice || []).filter(Boolean).join("\n\n")
      : ""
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
      cards: shown,
      followups: decorateFollowups(view.followups),
      overall,
      overallOpen: !!overall && !this._readingStarted,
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
  },
  updateNativeKeyboard(height, size) {
    this._keyboardHeight = Math.max(0, Number(height) || 0)
    // Some hosts already shorten the fixed-position viewport when the keyboard opens.
    const current = size || (uni.getWindowInfo ? uni.getWindowInfo() : uni.getSystemInfoSync())
    const resized = this._restWindow && current
      ? Math.max(0, this._restWindow.windowHeight - current.windowHeight) : 0
    this.setKeyboardInset(this._keyboardHeight - resized)
  },
  onComposerKeyboard(e) {
    if (!this._viewport) this.updateNativeKeyboard(e.detail.height)
  },
  onComposerFocus(e) {
    this.setData({ composerFocused: true })
    this.measureComposer()
    if (this._viewportChanged) this._viewportChanged()
    else if (e.detail.height !== undefined) this.updateNativeKeyboard(e.detail.height)
  },
  onComposerBlur() {
    this.setData({ composerFocused: false })
    if (!this._viewport) this.updateNativeKeyboard(0)
    this.measureComposer()
  },
  keepComposerFocus(event) {
    // On H5 a blur restores the disclaimer and moves Send before click fires.
    if (event.preventDefault) event.preventDefault()
  },
  onComposerLineChange(e) {
    const composerLines = Math.max(2, Math.min(5, e.detail.lineCount || 2))
    if (composerLines === this.data.composerLines) return
    this.setData({ composerLines })
    this.measureComposer()
  },
  save() {
    uni.showToast({ title: "已记入占卜记录", icon: "none" })
  },
  toggleCard(e) {
    const index = Number(e.currentTarget.dataset.index)
    const card = this.data.cards[index]
    if (!card) return
    if (!card.open && !this.data.overall) this._readingStarted = true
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
    this.setData({ busy: true })
    try {
      const reading = await api.post("/readings", { draw_id: this.data.drawId })
      if (this._left) return
      const next = {
        ...(getApp().globalData.readingView || {}),
        content: reading.content || "",
        readingId: reading.reading_id,
        followups: this.data.followups,
      }
      getApp().globalData.readingView = next
      this.show(next)
    } catch (error) {
      if (!this._left) api.fail(error.message)
    } finally {
      if (!this._left) this.setData({ busy: false })
    }
  },
  async sendFollow() {
    const question = this.data.followQuestion.trim()
    if (!question || this.data.busy) return
    if (!this.data.sessionId) return api.fail("这次记录没有会话，无法追问")
    const id = Date.now()
    const index = this.data.followups.length
    const followups = this.data.followups.concat([{ id, question, content: "", paragraphs: [], pending: true, live: true }])
    this.setData({ followups, followQuestion: "", canSend: false, composerLines: 2, busy: true })
    this.measureComposer()
    let displayed = ""
    const paint = (text, pending) => {
      if (this._left) return
      const patch = {
        [`followups[${index}].content`]: text,
        [`followups[${index}].pending`]: pending,
      }
      const normalized = text.trim().replace(/\s*\n\s*/g, "\n\n")
      if (normalized !== displayed) {
        patch[`followups[${index}].paragraphs`] = followParagraphs(text)
        displayed = normalized
      }
      this.setData(patch)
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
    } catch (error) {
      if (this._left || error.message === "已取消") return
      const current = (this.data.followups || []).find((item) => item.id === id)
      if (error.code === 422 || !current || !current.content) {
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
  overflow-anchor: none;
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
  gap: 20rpx 0;
}

.slot {
  width: 33.33%;
  display: flex;
  flex-direction: column;
  align-items: center;
  color: #adbfba;
  font-size: 20rpx;
  line-height: 28rpx;
  text-align: center;
  overflow-wrap: anywhere;
}

/* Keep the larger spreads in two rows, including the optional significator. */
.count-4 .slot, .count-7 .slot, .count-8 .slot { width: 25%; }
.count-5 .slot, .count-9 .slot, .count-10 .slot { width: 20%; }
.count-11 .slot, .count-12 .slot { width: 16.66%; }
.count-13 .slot { width: 14.28%; }

.thumbnail {
  width: 84%;
  max-width: 166rpx;
  margin-bottom: 8rpx;
}

.slot-name {
  font-size: 24rpx;
  line-height: 34rpx;
  color: #dfe3e1;
  font-weight: 600;
}

.slot-position { max-width: 96%; }
.slot-side { margin-top: auto; color: #8b9995; }
.slot-side.reverse { color: #e9c176; }

.count-13 .slot-name { font-size: 22rpx; }
.count-13 .mono { letter-spacing: 0; }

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

.arrive {
  animation: reading-arrive 600ms cubic-bezier(0.32, 0.06, 0.18, 1) both;
}

@keyframes reading-arrive {
  0%, 6% { opacity: 0; transform: translateY(44rpx); }
  100% { opacity: 1; transform: none; }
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

/* Pending, ready and collapsed all occupy exactly the same line. */
.overall .summary-head {
  height: 48rpx;
  white-space: nowrap;
}

.overall-state {
  display: flex;
  align-items: center;
  gap: 14rpx;
  color: #c7d4ce;
  font-size: 24rpx;
  line-height: 36rpx;
}

.waiting-star {
  animation: overall-pulse 1.6s ease-in-out infinite alternate;
}

@keyframes overall-pulse {
  from { opacity: 0.4; transform: scale(0.8); }
  to { opacity: 1; transform: scale(1); }
}

.card-line {
  display: flex;
  align-items: center;
  gap: 20rpx;
  width: 100%;
}

.card-thumb {
  flex: none;
  width: 76rpx;
}

.card-id {
  display: flex;
  align-items: center;
  gap: 12rpx;
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  font-size: 28rpx;
  line-height: 44rpx;
}

.card-divider {
  flex: none;
  width: 1px;
  height: 24rpx;
  margin: 0 6rpx;
  background: rgba(233, 193, 118, 0.34);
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
  transform: translateY(24rpx);
  transition: opacity 420ms ease, transform 480ms cubic-bezier(0.32, 0.06, 0.18, 1), padding-top 640ms cubic-bezier(0.4, 0, 0.15, 1);
}

.fold.open .fold-inner {
  opacity: 1;
  transform: none;
  transition-delay: 100ms, 100ms, 0ms;
  padding-top: 12rpx;
}

.card-no {
  flex: none;
  color: #c7aa76;
  font-size: 24rpx;
  letter-spacing: 1rpx;
}

.card-pos {
  color: #c1cec9;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.card-name {
  flex: none;
  color: #e9c176;
  font-size: 32rpx;
  font-weight: 600;
}

.card-side {
  flex: none;
  color: #a4b5af;
  font-size: 26rpx;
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
  width: 86%;
  background: #1c2120;
  border: 1px solid rgba(65, 72, 70, 0.8);
  border-bottom-left-radius: 8rpx;
}

.reply-head {
  display: flex;
  align-items: center;
  gap: 16rpx;
  height: 40rpx;
  margin-bottom: 8rpx;
}

.who {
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

/* Reserve the footer even during the first measurement of the fixed dock. */
.composer-space {
  min-height: 220rpx;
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

.composer-dock.raised,
.composer-dock.focused {
  padding-bottom: 8px;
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

@media (prefers-reduced-motion: reduce) {
  .arrive,
  .waiting-star,
  .fold-mark,
  .fold .card-line,
  .fold-body,
  .fold-inner {
    transition: none !important;
    animation: none !important;
  }
}

</style>
