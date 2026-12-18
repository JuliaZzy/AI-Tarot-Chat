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

  <view v-if="followups.length" class="articles">
    <view v-for="(item, index) in followups" :key="item.id" class="article rise">
      <text class="kicker">追问</text>
      <text class="article-title serif">{{item.question}}</text>
      <rich-text class="rich" :nodes="(item.nodes)" />
    </view>
  </view>

  <view v-if="hasReading" class="summary-actions">
    <button class="btn-secondary" hover-class="pressed" @tap="openFollow">继续追问</button>
    <button class="btn-primary" hover-class="pressed" @tap="restart">开启新占卜</button>
  </view>

  <text class="disclaimer">仅供娱乐与自我反思，不替代医疗、法律或财务建议。</text>
  </view>

  <view :class="&quot;mask &quot; + (followClosing ? 'closing' : '')" v-if="followOpen || followClosing" @tap="closeFollow">
    <view class="dialog" @tap.stop="noop">
      <view class="dialog-head">
        <text class="dialog-title serif">继续追问</text>
        <view class="close" @tap="closeFollow">×</view>
      </view>
      <text class="dialog-desc">基于已经抽出的牌继续问。不会重新抽牌。</text>
      <textarea class="area" maxlength="1000" :value="(followQuestion)" placeholder="例如：如果先不动主业，我这三个月可以做什么？" placeholder-class="ph" @input="onFollow" />
      <button class="btn-primary block" hover-class="pressed" :disabled="(busy)" @tap="sendFollow">发送</button>
    </view>
  </view>
  <ritual-wait v-if="waitLabel" cover :label="(waitLabel)" />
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
    content: item.content,
    nodes: toNodes(item.content, { color: "#c1c8c5" }),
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
    followOpen: false,
    followQuestion: "",
    busy: false,
    followClosing: false,
    waitLabel: "",
    summaryDelay: 0,
    motion: "",
  },
  onUnload() {
    if (this._followTimer) clearTimeout(this._followTimer)
  },
  onLoad() {
    const view = getApp().globalData.readingView
    if (!view) {
      uni.reLaunch({ url: "/pages/home/home" })
      return
    }
    this.show(view)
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
      followOpen: false,
      followQuestion: "",
    })
  },
  save() {
    uni.showToast({ title: "已记入占卜记录", icon: "none" })
  },
  restart() {
    uni.reLaunch({ url: "/pages/home/home" })
  },
  openFollow() {
    if (!this.data.sessionId) return api.fail("这次记录没有会话，无法追问")
    if (this._followTimer) clearTimeout(this._followTimer)
    this.setData({ followOpen: true, followClosing: false })
  },
  closeFollow() {
    if (this.data.busy || this.data.followClosing) return
    this.setData({ followClosing: true })
    this._followTimer = setTimeout(() => {
      this.setData({ followOpen: false, followClosing: false })
    }, 680)
  },
  noop() {},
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
    this.setData({ followQuestion: e.detail.value })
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
    this.setData({ busy: true, waitLabel: "正在回应" })
    try {
      const data = await api.post(`/sessions/${this.data.sessionId}/followups`, {
        question,
        draw_id: this.data.drawId || undefined,
        stream: false,
      })
      const followups = decorateFollowups(
        this.data.followups.concat([{ id: Date.now(), question, content: data.content || "" }]),
      )
      const next = { ...(getApp().globalData.readingView || {}), followups }
      getApp().globalData.readingView = next
      this.setData({ followups, followQuestion: "", followOpen: false, followClosing: true })
      this._followTimer = setTimeout(() => this.setData({ followClosing: false }), 680)
    } catch (error) {
      api.fail(error.message)
    } finally {
      this.setData({ busy: false, waitLabel: "" })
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
.dialog-head,
.summary-actions {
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

.summary-actions {
  margin-top: 4rpx;
}

.summary-actions .btn-secondary,
.summary-actions .btn-primary {
  flex: 1;
}

.disclaimer {
  display: block;
  text-align: center;
}

.mask {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 30;
  background: rgba(10, 15, 14, 0.82);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40rpx;
  box-sizing: border-box;
}

.dialog {
  width: 100%;
  background: #262b2a;
  border: 1px solid rgba(233, 193, 118, 0.4);
  border-radius: 32rpx;
  padding: 36rpx;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.dialog-title {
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
}

.area {
  width: 100%;
  height: 180rpx;
  box-sizing: border-box;
  background: #0a0f0e;
  border: 1px solid #414846;
  border-radius: 20rpx;
  padding: 24rpx;
  color: #dfe3e1;
  font-size: 28rpx;
  line-height: 44rpx;
}

.dialog-desc {
  text-align: left;
}

@media (prefers-reduced-motion: reduce) {
  .fold-mark,
  .fold .card-line,
  .fold-body,
  .fold-inner {
    transition: none !important;
  }
}

</style>
