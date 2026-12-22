<!-- Generated from miniprogram/pages/home/home; edit the source and run npm run sync. -->
<template>
<view class="page">
  <nav-bar :brand="(true)" />
  <view class="tab-stage" :style="(tabShift)">
  <view :class="&quot;flow &quot; + (motion)" @touchstart="primeMusic" @tap="primeMusic">
  <view class="flow-before"></view>
  <view class="hero">
    <view class="intro">
      <text class="kicker mono">ARCANA CELADON</text>
      <text class="headline serif">于静谧星夜，聆听潜意识回响</text>
      <view class="lead">
        <text class="lead-line">闭目深呼吸，把此刻最想聊的事放在心上，</text>
        <text class="lead-line">轻触牌心点一盏灯</text>
      </view>
    </view>
    <view class="stage">
      <view class="back-wrap">
        <card-back :quiet="(true)" />
        <view class="ornament">
          <view class="diamond outer"></view>
          <view class="diamond inner"></view>
          <text class="spark">✦</text>
          <view class="tick tl"></view>
          <view class="tick tr"></view>
          <view class="tick bl"></view>
          <view class="tick br"></view>
          <view class="latin-row">
            <view class="rule"></view>
            <text class="latin mono">ARCANA</text>
            <view class="rule"></view>
          </view>
        </view>
        <view :class="&quot;ask-seal &quot; + (sealDown ? 'down' : '')" hover-class="down" hover-start-time="0" hover-stay-time="70" @touchstart="onSealDown" @touchend="onSealUp" @touchcancel="onSealUp" @tap="openAsk">
          <view class="seal-ring"></view>
          <text class="seal-latin top">A</text>
          <text class="seal-latin right">U</text>
          <text class="seal-latin bottom">D</text>
          <text class="seal-latin left">I</text>
          <text class="seal-zh ling">聆</text>
          <text class="seal-zh ting">听</text>
        </view>
      </view>
    </view>
  </view>
  <view class="footer">支持线上随机抽牌 · 线下实体牌面录入</view>
  <view class="flow-after"></view>
  </view>
  </view>
  <tab-bar current="ask" />

  <view v-if="modal || modalClosing" :class="&quot;mask &quot; + (modalClosing ? 'closing' : '') + &quot; &quot; + (editorExpanded ? 'expanded' : '')" @tap="closeModal">
    <view class="dialog-viewport" :style="&quot;height: &quot; + (editorBottom ? editorBottom + 'px' : '100%') + &quot;; padding-top: &quot; + (editorTop ? editorTop + 'px' : 'env(safe-area-inset-top)') + &quot;;&quot;">
    <view class="dialog" @tap.stop="noop">
      <view class="dialog-head" v-if="step === 'crisis' || !editorExpanded">
        <view class="dialog-copy">
          <text class="kicker mono">{{step === 'clarify' ? 'STEP 02 · 补充说明' : 'STEP 01 · 问卜启示'}}</text>
          <text class="dialog-title serif">{{step === 'clarify' ? '再告诉我一点' : step === 'crisis' ? '先停在这里' : '输入你想了解的内容'}}</text>
          <text v-if="step === 'crisis'" class="dialog-desc">{{crisisMessage}}</text>
        </view>
      </view>

      <template v-if="step !== 'crisis'">
        <view class="field-bar">
          <text class="field-label serif">{{step === 'clarify' ? '你的补充' : askTitle}}</text>
          <button class="editor-toggle" hover-class="pressed" :aria-label="(editorExpanded ? '收起全屏编辑' : '展开全屏编辑')" @tap="toggleEditor">
            <view class="editor-icon" aria-hidden="true"></view>
          </button>
        </view>
        <view v-if="step === 'clarify'" class="dialog-desc clarification">{{clarifyQuestion}}</view>
        <view class="editor-box">
          <textarea class="area" maxlength="1000" :fixed="(true)" :adjust-position="(false)" :hold-keyboard="(true)" :show-confirm-bar="(false)" :focus="(editorFocused)" :value="(step === 'clarify' ? clarifyAnswer : question)" :aria-label="(step === 'clarify' ? '你的补充' : askTitle)" :placeholder="(step === 'clarify' ? '用一两句话说说你更想了解的部分……' : '描述越具体，AI 推荐的牌阵与后续牌面解析越贴合你的当下处境')" placeholder-class="ask-ph" @input="onPromptInput" @focus="onEditorFocus" @blur="onEditorBlur" @keyboardheightchange="onEditorKeyboard" />
        </view>
      </template>

      <view class="dialog-actions" v-if="step !== 'crisis' &amp;&amp; !editorExpanded">
        <button :class="&quot;btn-secondary &quot; + (hasPrompt ? '' : 'idle')" :hover-class="(hasPrompt ? 'pressed' : '')" @tap="openCatalog">选择牌阵</button>
        <button :class="&quot;btn-primary &quot; + (hasPrompt ? '' : 'idle')" :hover-class="(hasPrompt ? 'pressed' : '')" :disabled="(busy)" @tap="recommend">
          <text>✦</text>
          <text>{{step === 'clarify' ? '继续推荐' : 'AI 推荐牌阵'}}</text>
        </button>
      </view>
    </view>
    </view>
  </view>
  <view :class="&quot;sheet-mask &quot; + (catalogClosing ? 'closing' : '')" v-if="catalog || catalogClosing">
    <view class="sheet-dim" @tap="closeCatalog" @touchmove.stop="noop"></view>
    <view class="sheet" @tap.stop="noop">
      <view class="sheet-head">
        <view>
          <!-- <text class="kicker mono">BY TOPIC</text> -->
          <text class="sheet-title serif">选择牌阵</text>
        </view>
        <view class="close" hover-class="pressed" @tap="closeCatalog">×</view>
      </view>
      <view v-if="catalogError" class="catalog-pending">
        <text>{{catalogError}}</text>
        <button class="btn-secondary" hover-class="pressed" @tap="retryCatalog">重试</button>
      </view>
      <view v-else-if="catalogLoading || !groups.length" class="catalog-pending">
        <ritual-wait compact label="正在展开牌阵" />
      </view>
      <scroll-view v-else class="catalog-scroll" scroll-y>
        <view v-for="(item, index) in groups" :key="item.id" class="group">
          <!-- <text class="group-label serif">{{item.label}}</text> -->
          <view v-for="(spread, index) in item.spreads" :key="spread.id" class="pick" hover-class="down" :data-id="(spread.id)" @tap="pickSpread">
            <view class="art">
              <image v-if="spread.localSrc &amp;&amp; !spread.missing" class="art-img" :src="(spread.localSrc)" mode="aspectFill" :data-id="(spread.id)" @error="onArtError" />
              <text v-else class="art-file mono">{{spread.file}}</text>
            </view>
            <view class="pick-copy">
              <view class="pick-top">
                <text class="pick-name serif">{{spread.name}}</text>
                <text class="pick-count mono">{{spread.count}} 张</text>
              </view>
              <text class="pick-en">{{spread.nameEn}}</text>
              <text class="pick-desc">{{spread.description}}</text>
            </view>
          </view>
        </view>
      </scroll-view>
    </view>
  </view>
  <ritual-wait v-if="busy" cover :label="(waitLabel)" />
  <veil />
</view>

</template>
<script>
import { definePage } from '../../platform/legacy'
import C0 from '../../components/nav-bar/nav-bar.vue'
import C1 from '../../components/card-back/card-back.vue'
import C2 from '../../components/tab-bar/tab-bar.vue'
import C3 from '../../components/ritual-wait/ritual-wait.vue'
import C4 from '../../components/veil/veil.vue'
import navigation from "../../utils/navigation"
import api from "../../utils/api"
import cache from "../../utils/cache"
import music from "../../utils/music"
import tabSlide from "../../utils/tab-slide"
import { cached, localize } from "../../utils/images"

const CRISIS_WORDS = ["自杀", "自尽", "自残", "轻生", "结束生命", "不想活", "活不下去", "割腕", "跳楼", "kill myself", "suicide", "self-harm", "end my life", "没有活着的意义", "活着没意思", "伤害自己", "不想醒过来", "结束一切"]

const CRISIS_MESSAGE = "听起来你现在可能非常难受。塔罗在这个时候帮不上忙，我也不会用牌去解释这些。\n\n请先联系一位你信任的人，让他们陪着你。\n全国统一心理援助热线：12356。\n遇到紧急危险，请拨打 120（急救）或 110（报警）。\n\n你不是一个人扛着这些。先让自己安全，比任何解读都重要。"

function looksLikeCrisis(text) {
  const folded = String(text || "").toLowerCase()
  if (folded.includes("想死") && !folded.includes("想死机")) return true
  return CRISIS_WORDS.some((word) => folded.includes(word))
}

const CATALOG_IDS = [
  "single_card",
  "three_card_time",
  "career_5",
  "celtic_cross",
]

const ASK_TITLES = [
  "此刻想问什么",
  "说说你的心事",
  "最近在烦什么",
  "想聊点什么",
  "写下你的疑问",
  "心中所问",
]

function randomAskTitle() {
  const beijingHour = new Date(Date.now() + 8 * 60 * 60 * 1000).getUTCHours()
  const titles = beijingHour >= 20 || beijingHour <= 5
    ? ["今晚想问什么", ...ASK_TITLES]
    : ASK_TITLES
  return titles[Math.floor(Math.random() * titles.length)]
}

// const CATEGORIES = [
//   { id: "relationship", label: "爱情" },
//   { id: "career", label: "事业" },
//   { id: "decision", label: "抉择" },
//   { id: "trend", label: "趋势" },
//   { id: "self", label: "自我" },
//   { id: "daily", label: "日常" },
//   { id: "general", label: "通用" },
//   { id: "long_term", label: "长期" },
// ]

function cardOf(spread) {
  const image = api.media(spread.image || "")
  return {
    id: spread.id,
    name: spread.name_zh,
    nameEn: spread.name_en,
    description: spread.description || "",
    count: spread.card_count,
    file: String(spread.image || "").split("/").pop(),
    image,
    localSrc: cached(image),
    missing: !image,
  }
}

function groupSpreads(spreads) {
  const byId = {}
  ;(spreads || []).forEach((spread) => {
    byId[spread.id] = spread
  })
  const cards = CATALOG_IDS.map((id) => byId[id]).filter(Boolean).map(cardOf)
  if (!cards.length) return []
  return [{ id: "catalog", label: "", spreads: cards }]
}

// function groupSpreads(spreads) {
//   const buckets = {}
//   CATEGORIES.forEach((item) => {
//     buckets[item.id] = []
//   })
//   const extra = []
//   spreads.forEach((spread) => {
//     const topic = (spread.topics && spread.topics[0]) || ""
//     const card = cardOf(spread)
//     if (buckets[topic]) buckets[topic].push(card)
//     else extra.push(card)
//   })
//   const groups = CATEGORIES
//     .map((item) => ({ id: item.id, label: item.label, spreads: buckets[item.id] }))
//     .filter((item) => item.spreads.length)
//   if (extra.length) groups.push({ id: "other", label: "其他", spreads: extra })
//   return groups
// }

const pageData = {
  question: "",
  askTitle: "此刻想问什么",
  hasPrompt: false,
  modal: false,
  editorExpanded: false,
  editorFocused: false,
  editorTop: 0,
  editorBottom: 0,
  step: "ask",
  recId: "",
  clarifyQuestion: "",
  clarifyAnswer: "",
  crisisMessage: "",
  busy: false,
  waitLabel: "正在推荐牌阵",
  modalClosing: false,
  catalog: false,
  catalogClosing: false,
  catalogLoading: false,
  catalogError: "",
  groups: [],
  motion: "page-enter",
  sealDown: false,
  tabShift: "",
}
tabSlide.watch(pageData)

const definition = definePage({
  data: pageData,
  onLoad() {
    navigation.reset()
    tabSlide.prepare(this)
    if (typeof window !== "undefined" && window.visualViewport) {
      this._viewport = window.visualViewport
      this._viewportChanged = () => this.updateEditorBounds()
      this._viewport.addEventListener("resize", this._viewportChanged)
      this._viewport.addEventListener("scroll", this._viewportChanged)
    } else {
      this._restWindow = uni.getWindowInfo ? uni.getWindowInfo() : uni.getSystemInfoSync()
    }
  },
  onResize(e) {
    this.updateEditorBounds(undefined, e && e.size)
  },
  onUnload() {
    clearTimeout(this._modalTimer)
    clearTimeout(this._catalogTimer)
    if (this._viewport) {
      this._viewport.removeEventListener("resize", this._viewportChanged)
      this._viewport.removeEventListener("scroll", this._viewportChanged)
    }
  },
  updateEditorBounds(height = this._keyboardHeight || 0, size) {
    const viewport = this._viewport
    let editorTop, editorBottom
    if (viewport) {
      // Follow the visual viewport even when the WebView also resizes or pans.
      editorTop = Math.max(0, Math.round(viewport.offsetTop))
      editorBottom = Math.min(window.innerHeight, Math.round(viewport.height + editorTop))
    } else {
      const info = uni.getWindowInfo ? uni.getWindowInfo() : uni.getSystemInfoSync()
      const current = size || info
      const menu = uni.getMenuButtonBoundingClientRect && uni.getMenuButtonBoundingClientRect()
      editorTop = (menu && menu.bottom) || info.statusBarHeight || 0
      if (!this._restWindow || !this.data.modal || current.windowWidth !== this._restWindow.windowWidth ||
          current.windowHeight > this._restWindow.windowHeight) {
        this._restWindow = current
      }
      this._keyboardHeight = Math.max(0, Number(height) || 0)
      // Some hosts already shorten the window when the native keyboard opens.
      editorBottom = Math.min(current.windowHeight, this._restWindow.windowHeight - this._keyboardHeight)
    }
    if (!this.data.modal || this.data.modalClosing) return
    editorBottom = Math.max(editorTop, editorBottom)
    if (editorTop !== this.data.editorTop || editorBottom !== this.data.editorBottom) {
      this.setData({ editorTop, editorBottom })
    }
  },
  onEditorFocus(e) {
    this.setData({ editorFocused: true })
    this.updateEditorBounds(e.detail.height)
  },
  onEditorKeyboard(e) {
    if (!this._viewport) this.updateEditorBounds(e.detail.height)
  },
  onEditorBlur() {
    this.setData({ editorFocused: false })
    this.updateEditorBounds(0)
  },
  toggleEditor() {
    this.setData({ editorExpanded: !this.data.editorExpanded, editorFocused: true })
  },
  dismissKeyboard() {
    this.onEditorBlur()
    if (uni.hideKeyboard) uni.hideKeyboard()
  },
  primeMusic() {
    music.start()
  },
  onSealDown() {
    this.setData({ sealDown: true })
  },
  onSealUp() {
    this.setData({ sealDown: false })
  },
  openAsk() {
    if (this.data.modal || this.data.modalClosing) return
    if (this._modalTimer) clearTimeout(this._modalTimer)
    this.setData({
      modal: true,
      modalClosing: false,
      step: "ask",
      askTitle: randomAskTitle(),
      hasPrompt: !!String(this.data.question || "").trim(),
    })
    this.updateEditorBounds(0)
  },
  closeModal() {
    if (this.data.busy || this.data.modalClosing || !this.data.modal) return
    if (this.data.editorExpanded) return this.toggleEditor()
    this.dismissKeyboard()
    this.setData({ modalClosing: true })
    this._modalTimer = setTimeout(() => {
      this.setData({
        modal: false,
        modalClosing: false,
        step: "ask",
        recId: "",
        clarifyAnswer: "",
        crisisMessage: "",
        hasPrompt: !!String(this.data.question || "").trim(),
      })
    }, 680)
  },
  noop() {},
  openCatalog() {
    if (this.data.busy || this.data.catalog || this.data.catalogClosing || this.data.step === "crisis") return
    if (this.missingPrompt()) return
    this.dismissKeyboard()
    if (this._catalogTimer) clearTimeout(this._catalogTimer)
    this.setData({ catalog: true, catalogClosing: false })
    this.loadCatalog()
  },
  loadCatalog() {
    if (this.data.catalogLoading) return
    const cached = cache.peek("spreads")
    if (!this.data.groups.length && cached && cached.length) {
      const groups = groupSpreads(cached)
      this.setData({ groups, catalogError: "" })
      this.paintImages(groups)
    } else if (this.data.groups.length) {
      this.paintImages(this.data.groups)
    }
    this.fetchCatalog()
  },
  retryCatalog() {
    if (this.data.catalogLoading) return
    this._forceCatalog = true
    this.setData({ groups: [], catalogError: "" })
    this.fetchCatalog()
  },
  async fetchCatalog() {
    const force = !!this._forceCatalog
    this._forceCatalog = false
    const visible = !force && (this.data.groups || []).length > 0
    if (!visible) this.setData({ catalogLoading: true, catalogError: "" })
    try {
      const result = await cache.revalidate("spreads", {
        force,
        stamp: "/spreads/revision",
        load: async () => {
          const data = await api.get("/spreads")
          return data.spreads || []
        },
      })
      if (!visible || result.fresh) {
        const groups = groupSpreads(result.body || [])
        if (!groups.length) throw new Error("没有可展示的牌阵")
        this.setData({ groups, catalogLoading: false, catalogError: "" })
        this.paintImages(groups)
      } else {
        this.setData({ catalogLoading: false })
      }
    } catch (error) {
      this.setData({
        catalogLoading: false,
        catalogError: visible ? "" : (error.message || "牌阵加载失败"),
      })
    }
  },
  paintImages(groups) {
    ;(groups || []).forEach((group, groupIndex) => {
      group.spreads.forEach((spread, spreadIndex) => {
        if (!spread.image || spread.localSrc || spread.missing) return
        const hit = cached(spread.image)
        if (hit) {
          this.setData({ [`groups[${groupIndex}].spreads[${spreadIndex}].localSrc`]: hit })
          return
        }
        localize(spread.image).then((localSrc) => {
          this.setData({
            [`groups[${groupIndex}].spreads[${spreadIndex}].localSrc`]: localSrc,
            [`groups[${groupIndex}].spreads[${spreadIndex}].missing`]: false,
          })
        }).catch(() => {
          this.setData({ [`groups[${groupIndex}].spreads[${spreadIndex}].missing`]: true })
        })
      })
    })
  },
  onArtError(e) {
    const id = e.currentTarget.dataset.id
    const groups = this.data.groups || []
    for (let groupIndex = 0; groupIndex < groups.length; groupIndex += 1) {
      const spreadIndex = groups[groupIndex].spreads.findIndex((item) => item.id === id)
      if (spreadIndex < 0) continue
      this.setData({
        [`groups[${groupIndex}].spreads[${spreadIndex}].missing`]: true,
        [`groups[${groupIndex}].spreads[${spreadIndex}].localSrc`]: "",
      })
      return
    }
  },
  closeCatalog() {
    if (this.data.catalogClosing || !this.data.catalog) return
    this.setData({ catalogClosing: true })
    this._catalogTimer = setTimeout(() => {
      this.setData({ catalog: false, catalogClosing: false })
    }, 560)
  },
  async pickSpread(e) {
    const id = e.currentTarget.dataset.id
    let card = null
    ;(this.data.groups || []).some((group) => {
      card = group.spreads.find((item) => item.id === id) || null
      return Boolean(card)
    })
    if (!card) return
    const question = (this.data.question || "").trim()
    if (!question) {
      api.fail("请先写下想了解的内容")
      this.closeCatalog()
      return
    }
    if (looksLikeCrisis(question)) {
      if (this._catalogTimer) clearTimeout(this._catalogTimer)
      this.setData({
        catalog: false,
        catalogClosing: false,
        modal: true,
        modalClosing: false,
        step: "crisis",
        crisisMessage: CRISIS_MESSAGE,
      })
      return
    }
    getApp().globalData.ritual = {
      question,
      intent: null,
      recommendations: [],
      focus: question,
      spreadId: card.id,
      spreadName: card.name,
      drawId: "",
      drawToken: "",
      sessionId: "",
      cut: false,
      significator: null,
      drawSpent: false,
      mode: "online",
    }
    if (this._catalogTimer) clearTimeout(this._catalogTimer)
    if (this._modalTimer) clearTimeout(this._modalTimer)
    this.setData({
      catalog: false,
      catalogClosing: false,
      modal: false,
      modalClosing: false,
      step: "ask",
      recId: "",
      clarifyAnswer: "",
    })
    navigation.open({ url: "/pages/shuffle/shuffle" })
  },
  onPromptInput(e) {
    const field = this.data.step === "clarify" ? "clarifyAnswer" : "question"
    const value = e.detail.value
    this.setData({ [field]: value, hasPrompt: !!value.trim() })
  },
  missingPrompt() {
    const asking = this.data.step === "clarify"
    const text = String(asking ? this.data.clarifyAnswer : this.data.question || "").trim()
    if (text) return false
    api.fail(asking ? "请补充说明" : "请输入您的困惑或问题")
    return true
  },
  async recommend() {
    if (this.data.busy) return
    if (this.missingPrompt()) return
    this.dismissKeyboard()
    const asking = this.data.step === "clarify"
    const text = String(asking ? this.data.clarifyAnswer : this.data.question).trim()
    const started = Date.now()
    this.setData({ busy: true })
    try {
      const data = asking
        ? await api.post(`/spreads/recommend/${this.data.recId}/resume`, { answer: text })
        : await api.post("/spreads/recommend", { question: text })
      if (data.status === "need_clarification") {
        this.setData({
          step: "clarify",
          clarifyQuestion: data.question,
          recId: data.rec_id,
          clarifyAnswer: "",
          hasPrompt: false,
        })
        return
      }
      if (data.status === "crisis") {
        this.setData({ step: "crisis", crisisMessage: data.message || "这个问题不适合用牌阵探讨。" })
        return
      }
      const recommendations = data.recommendations || []
      if (!recommendations.length) throw new Error("没有合适的牌阵，换个问法试试")
      const question = this.data.question.trim()
      getApp().globalData.ritual = {
        question,
        intent: data.intent || null,
        recommendations,
        recommendTiming: { started, received: Date.now(), recId: data.rec_id },
        focus: (data.focus || "").trim() || question,
        spreadId: "",
        spreadName: "",
        drawId: "",
        drawToken: "",
        sessionId: "",
        cut: false,
        significator: null,
        drawSpent: false,
        mode: "online",
      }
      this.setData({ modal: false, step: "ask", recId: "", clarifyAnswer: "" })
      navigation.open({ url: "/pages/spread/spread" })
    } catch (error) {
      api.fail(error.message)
    } finally {
      this.setData({ busy: false })
    }
  },
})

definition.components = { "nav-bar": C0, "card-back": C1, "tab-bar": C2, "ritual-wait": C3, "veil": C4 }
export default definition
</script>
<style scoped>
.page {
  height: 100vh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.tab-stage {
  position: relative;
  z-index: 0;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding: 0 0 calc(148rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
  background: #0f1413;
}

.flow {
  flex: 1;
  min-height: 0;
  width: 100%;
  display: flex;
  flex-direction: column;
  padding: 0 40rpx;
  box-sizing: border-box;
  overflow-y: auto;
}

.flow-before,
.flow-after {
  flex-shrink: 1;
  flex-basis: 0;
  min-height: 0;
}

.flow-before {
  flex-grow: 382;
}

.flow-after {
  flex-grow: 618;
}

.hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 36rpx;
  padding: 24rpx 0 8rpx;
}

.intro {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16rpx;
  text-align: center;
}

.headline {
  font-size: 48rpx;
  line-height: 60rpx;
  font-weight: 600;
  letter-spacing: 1rpx;
  white-space: nowrap;
}

.lead,
.footer,
.dialog-desc {
  color: #c1c8c5;
  font-size: 28rpx;
  line-height: 44rpx;
}

.lead {
  display: flex;
  flex-direction: column;
  align-items: center;
  max-width: none;
  font-size: 24rpx;
  line-height: 36rpx;
}

.lead-line {
  white-space: nowrap;
}

.footer {
  color: #8b9290;
  font-size: 24rpx;
  line-height: 36rpx;
  text-align: center;
}

.footer {
  margin-top: 28rpx;
}

.stage {
  width: 100%;
  padding: 32rpx;
  border-radius: 32rpx;
  border: 1px solid rgba(233, 193, 118, 0.3);
  background: rgba(24, 29, 28, 0.6);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 32rpx;
  box-sizing: border-box;
}

.back-wrap {
  position: relative;
  width: 352rpx;
}

.ornament {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 1;
  pointer-events: none;
}

.diamond {
  position: absolute;
  left: 50%;
  top: 46%;
  border-style: solid;
  border-color: rgba(173, 205, 198, 0.72);
  transform: translate(-50%, -50%) rotate(45deg);
}

.diamond.outer {
  width: 248rpx;
  height: 248rpx;
  border-width: 2rpx;
}

.diamond.inner {
  width: 188rpx;
  height: 188rpx;
  border-width: 2rpx;
  border-color: rgba(233, 193, 118, 0.55);
}

.spark {
  position: absolute;
  left: 0;
  right: 0;
  top: 16%;
  text-align: center;
  color: #e9c176;
  font-size: 28rpx;
  line-height: 1;
}

.tick {
  position: absolute;
  width: 22rpx;
  height: 22rpx;
  border-style: solid;
  border-color: rgba(233, 193, 118, 0.7);
}

.tick.tl { top: 28rpx; left: 22rpx; border-width: 2rpx 0 0 2rpx; }
.tick.tr { top: 28rpx; right: 22rpx; border-width: 2rpx 2rpx 0 0; }
.tick.bl { bottom: 28rpx; left: 22rpx; border-width: 0 0 2rpx 2rpx; }
.tick.br { bottom: 28rpx; right: 22rpx; border-width: 0 2rpx 2rpx 0; }

.latin-row {
  position: absolute;
  left: 36rpx;
  right: 36rpx;
  bottom: 11%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
}

.rule {
  width: 28rpx;
  height: 2rpx;
  background: rgba(173, 205, 198, 0.65);
}

.latin {
  color: #adcdc6;
  font-size: 20rpx;
  line-height: 1;
  letter-spacing: 6rpx;
}

.ask-seal {
  position: absolute;
  z-index: 2;
  left: 50%;
  top: 46%;
  width: 176rpx;
  height: 176rpx;
  margin-left: -88rpx;
  margin-top: -88rpx;
  border-radius: 50%;
  background: radial-gradient(circle at 50% 36%, #f8e7c4 0%, #e7c48a 42%, #c49858 100%);
  color: #4a3014;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6rpx;
  box-shadow:
    0 12rpx 28rpx rgba(0, 0, 0, 0.28),
    0 0 28rpx rgba(233, 193, 118, 0.28),
    inset 0 0 0 7rpx rgba(255, 236, 200, 0.28),
    inset 0 0 0 9rpx rgba(90, 58, 16, 0.34);
  transform: scale(1);
  transition: transform 560ms cubic-bezier(0.34, 1.2, 0.64, 1);
}

.ask-seal.down {
  transform: scale(0.84);
  transition: transform 160ms ease-out;
}

.seal-ring {
  position: absolute;
  top: 34rpx;
  right: 34rpx;
  bottom: 34rpx;
  left: 34rpx;
  border: 1rpx solid rgba(74, 48, 20, 0.38);
  border-radius: 50%;
  pointer-events: none;
}

.seal-latin {
  position: absolute;
  font-family: Palatino, "Palatino Linotype", "Times New Roman", serif;
  font-size: 18rpx;
  line-height: 1;
  font-weight: 600;
  color: #4a3014;
}

.seal-latin.top { top: 10rpx; left: 50%; transform: translateX(-50%); }
.seal-latin.right { top: 50%; right: 12rpx; transform: translateY(-50%); }
.seal-latin.bottom { bottom: 10rpx; left: 50%; transform: translateX(-50%); }
.seal-latin.left { top: 50%; left: 16rpx; transform: translateY(-50%); }

.seal-zh {
  position: absolute;
  font-family: "SealSong", "Songti SC", "STSong", "Noto Serif SC", serif;
  font-weight: 600;
  line-height: 1;
  color: #3a2410;
}

.seal-zh.ling {
  top: 48rpx;
  left: 44rpx;
  font-size: 54rpx;
}

.seal-zh.ting {
  right: 40rpx;
  bottom: 42rpx;
  font-size: 48rpx;
}

.mask {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 41;
  background: rgba(10, 15, 14, 0.82);
}

.dialog-viewport {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 40rpx;
  box-sizing: border-box;
  transition: height 420ms cubic-bezier(0.4, 0, 0.2, 1), padding-top 420ms cubic-bezier(0.4, 0, 0.2, 1);
}

.dialog {
  width: 100%;
  max-height: calc(100% - 32rpx);
  overflow-y: auto;
  background: #262b2a;
  border: 1px solid rgba(233, 193, 118, 0.4);
  border-radius: 32rpx;
  padding: 36rpx;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.dialog-head {
  display: flex;
  flex-shrink: 0;
  margin-bottom: 20rpx;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20rpx;
}

.dialog-copy {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
  flex: 1;
}

.dialog-title {
  color: #e9c176;
  font-size: 48rpx;
  line-height: 60rpx;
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

.field-bar {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 16rpx;
  color: #f3dcaf;
}

.field-label {
  flex: 1;
  font-size: 34rpx;
  line-height: 48rpx;
  font-weight: 500;
  letter-spacing: 2rpx;
  white-space: nowrap;
}

.editor-toggle {
  display: flex;
  flex: 0 0 80rpx;
  align-items: center;
  justify-content: center;
  width: 80rpx;
  min-width: 0;
  height: 80rpx;
  margin: 0;
  padding: 0;
  color: #adcdc6;
}

.editor-icon {
  position: relative;
  width: 36rpx;
  height: 3rpx;
  background: currentColor;
  transform: rotate(-45deg);
}

.editor-icon::before,
.editor-icon::after {
  content: "";
  position: absolute;
  top: 50%;
  width: 12rpx;
  height: 12rpx;
  border: solid currentColor;
  border-width: 3rpx 3rpx 0 0;
}

.editor-icon::before {
  left: 0;
  transform: translateY(-50%) rotate(-135deg);
}

.editor-icon::after {
  right: 0;
  transform: translateY(-50%) rotate(45deg);
}

.expanded .editor-icon::before {
  transform: translateY(-50%) rotate(45deg);
}

.expanded .editor-icon::after {
  transform: translateY(-50%) rotate(-135deg);
}

.clarification {
  overflow-y: auto;
  min-height: 44rpx;
  max-height: 132rpx;
}

.editor-box {
  width: 100%;
  height: 200rpx;
  min-height: 100rpx;
  flex: 1 1 auto;
  box-sizing: border-box;
  background: #0a0f0e;
  border: 1px solid #414846;
  border-radius: 20rpx;
  padding: 24rpx;
}

.area {
  width: 100%;
  height: 100%;
  background: transparent;
  color: #dfe3e1;
  font-size: 28rpx;
  line-height: 44rpx;
}

.mask.expanded {
  background: #1c2120;
}

.expanded .dialog-viewport {
  padding-left: 0;
  padding-right: 0;
}

.expanded .dialog {
  height: 100%;
  max-height: 100%;
  padding: 16rpx 40rpx calc(24rpx + env(safe-area-inset-bottom));
  border: 0;
  border-radius: 0;
  background: transparent;
  gap: 20rpx;
}

.expanded .field-bar {
  border-bottom: 1px solid #414846;
  color: #e9c176;
}

.expanded .editor-box {
  height: 0;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
}

.expanded .area {
  font-size: 32rpx;
  line-height: 52rpx;
}

.ask-ph,
.area::placeholder {
  color: rgba(193, 200, 197, 0.42);
}

.dialog-actions {
  display: flex;
  flex-shrink: 0;
  margin-top: 20rpx;
  align-items: stretch;
  gap: 16rpx;
  padding-top: 12rpx;
  border-top: 1px solid rgba(65, 72, 70, 0.55);
}

.dialog-actions .btn-secondary,
.dialog-actions .btn-primary {
  flex: 1 1 0;
  width: 0;
  height: 88rpx;
  margin: 0;
  padding: 0 12rpx;
  box-sizing: border-box;
  font-size: 28rpx;
}

.dialog-actions .idle {
  opacity: 0.45;
}

.sheet-mask {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 42;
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
  max-height: 86vh;
  background: #262b2a;
  border-top: 1px solid rgba(233, 193, 118, 0.4);
  border-radius: 32rpx 32rpx 0 0;
  padding: 28rpx 32rpx calc(28rpx + env(safe-area-inset-bottom));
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

.catalog-pending {
  min-height: 320rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 24rpx;
  color: #8b9290;
  text-align: center;
}

.catalog-scroll {
  height: 68vh;
}

.group {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
  padding-bottom: 28rpx;
}

.group-label {
  color: #e9c176;
  font-size: 32rpx;
  line-height: 44rpx;
  font-weight: 600;
}

.pick {
  display: flex;
  gap: 20rpx;
  padding: 20rpx;
  background: #1c2120;
  border: 1px solid rgba(233, 193, 118, 0.28);
  border-radius: 24rpx;
  box-sizing: border-box;
}

.pick.down {
  opacity: 0.86;
}

.art {
  width: 168rpx;
  height: 168rpx;
  flex-shrink: 0;
  border-radius: 28rpx;
  overflow: hidden;
  background: #1c2120;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
}

.art-img {
  width: 100%;
  height: 100%;
  display: block;
  background: #1c2120;
  border-radius: 28rpx;
}

.art-file {
  padding: 12rpx;
  color: #8b9290;
  font-size: 20rpx;
  line-height: 28rpx;
  text-align: center;
  word-break: break-all;
}

.pick-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.pick-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12rpx;
}

.pick-name {
  flex: 1;
  color: #e9c176;
  font-size: 34rpx;
  line-height: 44rpx;
  font-weight: 600;
}

.pick-count {
  flex-shrink: 0;
  margin-top: 4rpx;
  color: #adcdc6;
  font-size: 22rpx;
  line-height: 32rpx;
}

.pick-en {
  color: #adcdc6;
  font-size: 22rpx;
  line-height: 32rpx;
}

.pick-desc {
  color: #c1c8c5;
  font-size: 24rpx;
  line-height: 36rpx;
}

@media (prefers-reduced-motion: reduce) {
  .ask-seal,
  .dialog-viewport,
  .sheet,
  .sheet-dim,
  .sheet-mask.closing .sheet,
  .sheet-mask.closing .sheet-dim {
    transition: none !important;
    animation: none !important;
  }
}

</style>
