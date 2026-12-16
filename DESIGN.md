---
name: "秘境塔罗 — 苍翠秘境设计系统"
description: "以深海松石墨绿为底、古铜香槟金与月光羊皮纸为点缀的复古神秘塔罗牌小程序设计系统，告别千篇一律的紫色，营造空灵高级的占卜仪式感。"
---

## Overview

**秘境塔罗 (Arcana Celadon)** 是一套专为移动端塔罗占卜小程序打造的视觉设计系统。整体基调围绕**复古、神秘、高级、空灵**展开，以深邃的松石墨绿（Obsidian Celadon）替代市面上常见的紫色系，营造如同置身月光下的古老植物学与炼金术密室般的静谧仪式感。

界面采用**暗黑模式（Dark Mode）**作为主视觉极性：深沉的墨玉底色让烫金线框、复古塔罗牌面与留白呼吸感自然浮现；精致的衬线标题（Cormorant）搭配圆润克制的正文（Varela Round）与等宽数字（Red Hat Mono），在手机端小屏上保持极高的可读性与秩序感。

## Colors

放弃常规塔罗产品泛滥的紫罗兰色调，采用**松石墨绿（Primary / Celadon Obsidian）**与**古铜香槟金（Secondary / Antique Gold）**的组合：

- **Surface & Background（墨玉夜幕）：** 以 `#0F1413` 为画布基底，避免纯黑 `#000000` 带来的刺眼眩光，通过 `#181D1C` → `#1C2120` → `#262B2A` 的微弱明度阶梯构建卡片与浮层的空间纵深。
- **Primary（月影青瓷 `#ADCDC6`）：** 温润空灵的青瓷雾色，用于核心视觉焦点、选中态高亮与空灵引导元素。
- **Secondary（古铜香槟金 `#E9C176`）：** 象征星象、牌框与仪式感的核心强调色，用于主行动按钮（如“开始抽牌”、“洗牌”、“生成解析”）、牌位编号与星纹装饰。
- **On-Surface（月光羊皮纸 `#DFE3E1` / `#C1C8C5`）：** 柔和的暖白与雾灰文字，确保夜间阅读长篇牌面解析时舒适不刺眼。

```yaml
colors:
  gold-accent: "#E9C176"
  celadon-mist: "#ADCDC6"
  light:
    primary: "#052521"
    on-primary: "#FFFFFF"
    primary-container: "#1D3B36"
    on-primary-container: "#85A59E"
    secondary: "#775A19"
    on-secondary: "#FFFFFF"
    secondary-container: "#FED488"
    on-secondary-container: "#785A1A"
    tertiary: "#0F2420"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#253A35"
    on-tertiary-container: "#8CA49D"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#F6FAF8"
    on-background: "#181D1C"
    surface: "#F6FAF8"
    surface-dim: "#D6DBD9"
    surface-bright: "#F6FAF8"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F0F5F2"
    surface-container: "#EAEFED"
    surface-container-high: "#E5E9E7"
    surface-container-highest: "#DFE3E1"
    on-surface: "#181D1C"
    surface-variant: "#DDE4E1"
    on-surface-variant: "#414846"
    outline: "#717976"
    outline-variant: "#C1C8C5"
    inverse-surface: "#2C3130"
    inverse-on-surface: "#EDF2EF"
    inverse-primary: "#ADCDC6"
  dark:
    primary: "#ADCDC6"
    on-primary: "#173531"
    primary-container: "#1D3B36"
    on-primary-container: "#85A59E"
    secondary: "#E9C176"
    on-secondary: "#412D00"
    secondary-container: "#604403"
    on-secondary-container: "#DAB36A"
    tertiary: "#B4CCC4"
    on-tertiary: "#1F342F"
    tertiary-container: "#253A35"
    on-tertiary-container: "#8CA49D"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#0F1413"
    on-background: "#DFE3E1"
    surface: "#0F1413"
    surface-dim: "#0F1413"
    surface-bright: "#353A39"
    surface-container-lowest: "#0A0F0E"
    surface-container-low: "#181D1C"
    surface-container: "#1C2120"
    surface-container-high: "#262B2A"
    surface-container-highest: "#313635"
    on-surface: "#DFE3E1"
    surface-variant: "#414846"
    on-surface-variant: "#C1C8C5"
    outline: "#8B9290"
    outline-variant: "#414846"
    inverse-surface: "#DFE3E1"
    inverse-on-surface: "#2C3130"
    inverse-primary: "#46645E"
```

## Typography

采用古典与现代平衡的字体搭配：**Cormorant** 负责展示级标题、罗马数字与牌阵名称，带来浓郁的欧式复古典籍感；**Varela Round**（在中文环境下与系统黑体/宋体自然混排）负责操作按钮、提示语与长篇解析正文，保证手机端小字号下的清晰度；**Red Hat Mono** 用于牌位序号（01 / 02 / 03）、抽牌输入数字与时间标注。

```yaml
typography:
  display-lg:
    fontFamily: "Cormorant"
    fontSize: 40px
    fontWeight: 600
    lineHeight: 46px
    letterSpacing: 0.5px
  display-lg-mobile:
    fontFamily: "Cormorant"
    fontSize: 30px
    fontWeight: 600
    lineHeight: 36px
    letterSpacing: 0.25px
  headline-lg:
    fontFamily: "Cormorant"
    fontSize: 34px
    fontWeight: 600
    lineHeight: 40px
    letterSpacing: 0.25px
  headline-lg-mobile:
    fontFamily: "Cormorant"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 30px
    letterSpacing: 0.25px
  headline-md:
    fontFamily: "Cormorant"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: 0.15px
  title-md:
    fontFamily: "Varela Round"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0.1px
  body-md:
    fontFamily: "Varela Round"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0.1px
  body-sm:
    fontFamily: "Varela Round"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0.2px
  label-lg:
    fontFamily: "Varela Round"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.4px
  label-sm:
    fontFamily: "Red Hat Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.5px
```

## Layout & Spacing

针对 390px 宽度的小程序移动端视口采用**单列流式栅格（Fluid Grid）**，四周保留 `20px`（`page-margin`）安全边距，确保单手握持与拇指热区操作舒适。整体遵循严格的 `4px / 8px` 基准步进：

- **组件内边距**与**页面区块间距**严格分离，卡片内部采用 `16px` 或 `20px` 呼吸感留白，区块之间采用 `24px` 至 `32px` 间距。
- 塔罗牌阵展示区根据牌数（如 3 张圣三角、5 张二选一或十字牌阵）使用 CSS Grid 自适应居中排布，保持牌框比例严格为 `2:3`（或 `3:5`）古典塔罗比例。

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 40px
  page-margin: 20px
```

## Elevation & Depth

采用**幽微边框 + 层次化暗色容器（Tonal Layers & Ghost Borders）**构建高级感，避免厚重投影或刺眼的亮白描边：

- **层级递进：** 画布底色为 `dark-surface`（`#0F1413`），卡片容器使用 `dark-surface-container`（`#1C2120`），弹窗与抽屉使用 `dark-surface-container-high`（`#262B2A`）。
- **复古烫金细线：** 牌框、弹窗边缘与分割线使用 `1px` 低透明度古铜金或 `dark-outline-variant`（`#414846`）细线勾勒，营造古典铜版画与精装塔罗牌盒的质感。

## Shapes

圆角克制且富有古典几何感：塔罗牌面与空白牌框采用微圆角 `8px`（`DEFAULT`），保留实体纸牌的挺括感；功能卡片与弹窗采用 `16px`（`lg`）至 `24px`（`xl`），柔化边界；标签与主要操作按钮采用 `9999px`（`full`）胶囊形或 `12px`（`md`）圆角矩形。

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

动效克制、静谧且具有仪式感：

- 按钮点击与牌面选中反馈迅速（`120ms`），给予明确的触达感。
- 提问弹窗、线下选牌抽屉进入画布时采用优雅的减速曲线（`280ms`），如同掀开丝绒帷幕。
- 洗牌与翻牌强调 `transform` 与 `opacity` 过渡，禁止触发布局重排，不添加无意义的持续闪烁动画。

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 280ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 180ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **语调（Tone）：** 沉静、诗意、富有洞察力但不装神弄鬼。避免过度惊悚或廉价算命口吻，使用“星象指引”、“当下映照”、“潜意识线索”等优雅表达。
- **操作文案（Action Labels）：** 动词明确、简短有力，例如“开启占卜”、“输入数字抽牌”、“点击选择实体牌”、“生成牌面解析”。
- **数字与牌名：** 牌位编号统一使用两位数字（`01`、`02`、`03`）或罗马数字（`I`、`XVII`），正逆位标注清晰（如 `正位 · Upright` / `逆位 · Reversed`）。

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Modal** → `@components/modal.html` — `modal-standard`, `modal-alert`, `modal-drawer`
