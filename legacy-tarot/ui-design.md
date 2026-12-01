# 01 - 首页
<!DOCTYPE html><html lang="zh-CN" class="dark"><head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>秘境塔罗 — 启程抽牌</title>
  <script src="https://cdn.tailwindcss.com?plugins=forms,container-queries"></script>
  <script id="tailwind-config">/** @type {import('tailwindcss').Config} */
globalThis.tailwind = globalThis.tailwind || {};
globalThis.tailwind.config = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'gold-accent': '#E9C176',
        'celadon-mist': '#ADCDC6',
        'light-primary': '#052521',
        'light-on-primary': '#FFFFFF',
        'light-primary-container': '#1D3B36',
        'light-on-primary-container': '#85A59E',
        'light-secondary': '#775A19',
        'light-on-secondary': '#FFFFFF',
        'light-secondary-container': '#FED488',
        'light-on-secondary-container': '#785A1A',
        'light-tertiary': '#0F2420',
        'light-on-tertiary': '#FFFFFF',
        'light-tertiary-container': '#253A35',
        'light-on-tertiary-container': '#8CA49D',
        'light-error': '#BA1A1A',
        'light-on-error': '#FFFFFF',
        'light-error-container': '#FFDAD6',
        'light-on-error-container': '#93000A',
        'light-background': '#F6FAF8',
        'light-on-background': '#181D1C',
        'light-surface': '#F6FAF8',
        'light-surface-dim': '#D6DBD9',
        'light-surface-bright': '#F6FAF8',
        'light-surface-container-lowest': '#FFFFFF',
        'light-surface-container-low': '#F0F5F2',
        'light-surface-container': '#EAEFED',
        'light-surface-container-high': '#E5E9E7',
        'light-surface-container-highest': '#DFE3E1',
        'light-on-surface': '#181D1C',
        'light-surface-variant': '#DDE4E1',
        'light-on-surface-variant': '#414846',
        'light-outline': '#717976',
        'light-outline-variant': '#C1C8C5',
        'light-inverse-surface': '#2C3130',
        'light-inverse-on-surface': '#EDF2EF',
        'light-inverse-primary': '#ADCDC6',
        'dark-primary': '#ADCDC6',
        'dark-on-primary': '#173531',
        'dark-primary-container': '#1D3B36',
        'dark-on-primary-container': '#85A59E',
        'dark-secondary': '#E9C176',
        'dark-on-secondary': '#412D00',
        'dark-secondary-container': '#604403',
        'dark-on-secondary-container': '#DAB36A',
        'dark-tertiary': '#B4CCC4',
        'dark-on-tertiary': '#1F342F',
        'dark-tertiary-container': '#253A35',
        'dark-on-tertiary-container': '#8CA49D',
        'dark-error': '#FFB4AB',
        'dark-on-error': '#690005',
        'dark-error-container': '#93000A',
        'dark-on-error-container': '#FFDAD6',
        'dark-background': '#0F1413',
        'dark-on-background': '#DFE3E1',
        'dark-surface': '#0F1413',
        'dark-surface-dim': '#0F1413',
        'dark-surface-bright': '#353A39',
        'dark-surface-container-lowest': '#0A0F0E',
        'dark-surface-container-low': '#181D1C',
        'dark-surface-container': '#1C2120',
        'dark-surface-container-high': '#262B2A',
        'dark-surface-container-highest': '#313635',
        'dark-on-surface': '#DFE3E1',
        'dark-surface-variant': '#414846',
        'dark-on-surface-variant': '#C1C8C5',
        'dark-outline': '#8B9290',
        'dark-outline-variant': '#414846',
        'dark-inverse-surface': '#DFE3E1',
        'dark-inverse-on-surface': '#2C3130',
        'dark-inverse-primary': '#46645E',
      },
      borderRadius: {
        'sm': '4px',
        'DEFAULT': '8px',
        'md': '12px',
        'lg': '16px',
        'xl': '24px',
        'full': '9999px',
      },
      spacing: {
        'gutter-xs': '4px',
        'gutter-sm': '8px',
        'gutter-md': '16px',
        'gutter-lg': '24px',
        'gutter-xl': '32px',
        'section': '40px',
        'page-margin': '20px',
      },
      fontFamily: {
        'display': ['"Cormorant"', 'sans-serif'],
        'headline': ['"Cormorant"', 'sans-serif'],
        'title': ['"Varela Round"', 'sans-serif'],
        'body': ['"Varela Round"', 'sans-serif'],
        'label': ['"Red Hat Mono"', 'sans-serif'],
      },
      fontSize: {
        'display-lg': ['40px', { lineHeight: '46px', letterSpacing: '0.5px', fontWeight: '600' }],
        'display-lg-mobile': ['30px', { lineHeight: '36px', letterSpacing: '0.25px', fontWeight: '600' }],
        'headline-lg': ['34px', { lineHeight: '40px', letterSpacing: '0.25px', fontWeight: '600' }],
        'headline-lg-mobile': ['24px', { lineHeight: '30px', letterSpacing: '0.25px', fontWeight: '600' }],
        'headline-md': ['20px', { lineHeight: '26px', letterSpacing: '0.15px', fontWeight: '600' }],
        'title-md': ['16px', { lineHeight: '24px', letterSpacing: '0.1px', fontWeight: '600' }],
        'body-md': ['14px', { lineHeight: '22px', letterSpacing: '0.1px', fontWeight: '400' }],
        'body-sm': ['12px', { lineHeight: '18px', letterSpacing: '0.2px', fontWeight: '400' }],
        'label-lg': ['14px', { lineHeight: '20px', letterSpacing: '0.4px', fontWeight: '600' }],
        'label-sm': ['12px', { lineHeight: '16px', letterSpacing: '0.5px', fontWeight: '500' }],
      },
      transitionDuration: {
        'state-change': '120ms',
        'surface-enter': '280ms',
        'surface-exit': '180ms',
      },
      transitionDelay: {
        'state-change': '0ms',
        'surface-enter': '0ms',
        'surface-exit': '0ms',
      },
      transitionTimingFunction: {
        'state-change': 'ease-out',
        'surface-enter': 'cubic-bezier(0.2, 0, 0, 1)',
        'surface-exit': 'cubic-bezier(0.3, 0, 1, 1)',
      },
    },
  },
};
if (typeof module !== 'undefined') module.exports = globalThis.tailwind.config;
</script>
  <link href="https://fonts.googleapis.com/css2?family=Cormorant:wght@500;600;700&amp;family=Varela+Round&amp;family=Red+Hat+Mono:wght@400;500&amp;display=swap" rel="stylesheet">
  <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&amp;display=block" rel="stylesheet">
  <style>.material-symbols-outlined, .material-symbols-rounded, .material-symbols-sharp, .material-icons { display: inline-block; width: 1em; height: 1em; line-height: 1 !important; box-sizing: content-box; overflow: hidden; white-space: nowrap; direction: ltr; vertical-align: middle; }</style>
</head>
<body class="bg-dark-surface text-dark-on-surface font-body antialiased">
  <div class="min-h-[884px] w-full max-w-md mx-auto bg-dark-surface flex flex-col justify-between px-page-margin py-gutter-lg relative overflow-hidden" data-stitch-vh="min-h-[884px]===min-h-screen">
    
    <!-- 顶部小程序导航栏 -->
    <header class="sticky top-0 z-20 flex items-center justify-between py-gutter-sm">
      <div class="flex items-center gap-gutter-sm">
        <span class="material-symbols-outlined text-dark-secondary text-headline-md" aria-hidden="true">flare</span>
        <span data-design-text-token="headline-md" class="font-headline text-headline-md text-dark-on-surface tracking-wide">秘境塔罗</span>
      </div>
      <div class="flex items-center gap-gutter-sm">
        <button data-component-id="button-icon" data-component-type="button" data-component-variant="icon" type="button" aria-label="占卜记录" class="inline-flex items-center justify-center w-9 h-9 rounded-full bg-dark-surface-container text-dark-on-surface-variant border border-dark-outline-variant/60 transition-colors duration-state-change ease-state-change hover:border-dark-secondary/60 hover:text-dark-secondary">
          <span class="material-symbols-outlined text-title-md" aria-hidden="true">history</span>
        </button>
      </div>
    </header>

    <!-- 中央仪式感抽牌视觉区 -->
    <main class="flex-1 flex flex-col items-center justify-center gap-gutter-xl py-gutter-lg">
      <div class="text-center flex flex-col items-center gap-gutter-sm">
        <span data-design-text-token="label-sm" class="font-label text-label-sm text-dark-primary tracking-widest uppercase">ARCANA CELADON</span>
        <h1 data-design-text-token="display-lg-mobile" class="font-headline text-display-lg-mobile text-dark-on-surface text-balance">
          于静谧星夜，聆听潜意识回响
        </h1>
        <p data-design-text-token="body-md" class="font-body text-body-md text-dark-on-surface-variant max-w-xs text-pretty">
          闭目深呼吸，默念此刻最想探寻的困惑，轻触牌背开启专属占卜仪式
        </p>
      </div>

      <!-- 中央可点击牌背与古典几何框 -->
      <div class="relative flex flex-col items-center justify-center py-gutter-md">
        <div class="p-gutter-md rounded-xl border border-dark-secondary/30 bg-dark-surface-container-low/60 flex flex-col items-center gap-gutter-md">
          <div class="relative w-44 aspect-[2/3] rounded overflow-hidden border border-dark-secondary/60">
            <img src="https://lh3.googleusercontent.com/aida/ALJJyrBQdm-iAOVGL0kNoo8YuhG-PiSYqD3rBKheTLS2BFDFNvqXNGI-YC6kNMQ6OxOT3UkpsATR4tABcDslNTOVI4vUdp4cVRL3d0tXFZLLZzKCM_KsrgQ2oELLuQT0uGxoC4Z8Cv37_Ih8ZbPzhD4oNZ7SkDudzs5_OFt9A6oi8AQR1sl4jyzd3uCKHRYXYEO3Rw3nYmCBHmuRNU1-9GmCDAm0Qi8Ict6YDZhWv5N9Yptq3LEpi0Df6mbHLw" alt="秘境塔罗复古炼金术牌背" class="w-full h-full object-cover">
          </div>
          <button data-component-id="button-primary" data-component-type="button" data-component-variant="primary" type="button" class="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-gutter-md rounded-full bg-dark-secondary text-dark-on-secondary font-body text-label-lg transition-colors duration-state-change ease-state-change hover:bg-gold-accent/90 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-dark-primary">
            <span class="material-symbols-outlined text-title-md" aria-hidden="true">auto_awesome</span>
            <span data-design-text-token="label-lg">点击抽牌</span>
          </button>
        </div>
      </div>
    </main>

    <!-- 底部极简提示 -->
    <footer class="py-gutter-sm text-center flex flex-col items-center gap-gutter-xs">
      <p data-design-text-token="body-sm" class="font-body text-body-sm text-dark-outline">
        支持线上随机抽牌 · 亦支持线下实体牌面录入解析
      </p>
    </footer>

  </div>


</body></html>


# 02 - 提问
<!DOCTYPE html><html lang="zh-CN" class="dark"><head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>秘境塔罗 — 输入占卜困惑</title>
  <script src="https://cdn.tailwindcss.com?plugins=forms,container-queries"></script>
  <script id="tailwind-config">/** @type {import('tailwindcss').Config} */
globalThis.tailwind = globalThis.tailwind || {};
globalThis.tailwind.config = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'gold-accent': '#E9C176',
        'celadon-mist': '#ADCDC6',
        'light-primary': '#052521',
        'light-on-primary': '#FFFFFF',
        'light-primary-container': '#1D3B36',
        'light-on-primary-container': '#85A59E',
        'light-secondary': '#775A19',
        'light-on-secondary': '#FFFFFF',
        'light-secondary-container': '#FED488',
        'light-on-secondary-container': '#785A1A',
        'light-tertiary': '#0F2420',
        'light-on-tertiary': '#FFFFFF',
        'light-tertiary-container': '#253A35',
        'light-on-tertiary-container': '#8CA49D',
        'light-error': '#BA1A1A',
        'light-on-error': '#FFFFFF',
        'light-error-container': '#FFDAD6',
        'light-on-error-container': '#93000A',
        'light-background': '#F6FAF8',
        'light-on-background': '#181D1C',
        'light-surface': '#F6FAF8',
        'light-surface-dim': '#D6DBD9',
        'light-surface-bright': '#F6FAF8',
        'light-surface-container-lowest': '#FFFFFF',
        'light-surface-container-low': '#F0F5F2',
        'light-surface-container': '#EAEFED',
        'light-surface-container-high': '#E5E9E7',
        'light-surface-container-highest': '#DFE3E1',
        'light-on-surface': '#181D1C',
        'light-surface-variant': '#DDE4E1',
        'light-on-surface-variant': '#414846',
        'light-outline': '#717976',
        'light-outline-variant': '#C1C8C5',
        'light-inverse-surface': '#2C3130',
        'light-inverse-on-surface': '#EDF2EF',
        'light-inverse-primary': '#ADCDC6',
        'dark-primary': '#ADCDC6',
        'dark-on-primary': '#173531',
        'dark-primary-container': '#1D3B36',
        'dark-on-primary-container': '#85A59E',
        'dark-secondary': '#E9C176',
        'dark-on-secondary': '#412D00',
        'dark-secondary-container': '#604403',
        'dark-on-secondary-container': '#DAB36A',
        'dark-tertiary': '#B4CCC4',
        'dark-on-tertiary': '#1F342F',
        'dark-tertiary-container': '#253A35',
        'dark-on-tertiary-container': '#8CA49D',
        'dark-error': '#FFB4AB',
        'dark-on-error': '#690005',
        'dark-error-container': '#93000A',
        'dark-on-error-container': '#FFDAD6',
        'dark-background': '#0F1413',
        'dark-on-background': '#DFE3E1',
        'dark-surface': '#0F1413',
        'dark-surface-dim': '#0F1413',
        'dark-surface-bright': '#353A39',
        'dark-surface-container-lowest': '#0A0F0E',
        'dark-surface-container-low': '#181D1C',
        'dark-surface-container': '#1C2120',
        'dark-surface-container-high': '#262B2A',
        'dark-surface-container-highest': '#313635',
        'dark-on-surface': '#DFE3E1',
        'dark-surface-variant': '#414846',
        'dark-on-surface-variant': '#C1C8C5',
        'dark-outline': '#8B9290',
        'dark-outline-variant': '#414846',
        'dark-inverse-surface': '#DFE3E1',
        'dark-inverse-on-surface': '#2C3130',
        'dark-inverse-primary': '#46645E',
      },
      borderRadius: {
        'sm': '4px',
        'DEFAULT': '8px',
        'md': '12px',
        'lg': '16px',
        'xl': '24px',
        'full': '9999px',
      },
      spacing: {
        'gutter-xs': '4px',
        'gutter-sm': '8px',
        'gutter-md': '16px',
        'gutter-lg': '24px',
        'gutter-xl': '32px',
        'section': '40px',
        'page-margin': '20px',
      },
      fontFamily: {
        'display': ['"Cormorant"', 'sans-serif'],
        'headline': ['"Cormorant"', 'sans-serif'],
        'title': ['"Varela Round"', 'sans-serif'],
        'body': ['"Varela Round"', 'sans-serif'],
        'label': ['"Red Hat Mono"', 'sans-serif'],
      },
      fontSize: {
        'display-lg': ['40px', { lineHeight: '46px', letterSpacing: '0.5px', fontWeight: '600' }],
        'display-lg-mobile': ['30px', { lineHeight: '36px', letterSpacing: '0.25px', fontWeight: '600' }],
        'headline-lg': ['34px', { lineHeight: '40px', letterSpacing: '0.25px', fontWeight: '600' }],
        'headline-lg-mobile': ['24px', { lineHeight: '30px', letterSpacing: '0.25px', fontWeight: '600' }],
        'headline-md': ['20px', { lineHeight: '26px', letterSpacing: '0.15px', fontWeight: '600' }],
        'title-md': ['16px', { lineHeight: '24px', letterSpacing: '0.1px', fontWeight: '600' }],
        'body-md': ['14px', { lineHeight: '22px', letterSpacing: '0.1px', fontWeight: '400' }],
        'body-sm': ['12px', { lineHeight: '18px', letterSpacing: '0.2px', fontWeight: '400' }],
        'label-lg': ['14px', { lineHeight: '20px', letterSpacing: '0.4px', fontWeight: '600' }],
        'label-sm': ['12px', { lineHeight: '16px', letterSpacing: '0.5px', fontWeight: '500' }],
      },
      transitionDuration: {
        'state-change': '120ms',
        'surface-enter': '280ms',
        'surface-exit': '180ms',
      },
      transitionDelay: {
        'state-change': '0ms',
        'surface-enter': '0ms',
        'surface-exit': '0ms',
      },
      transitionTimingFunction: {
        'state-change': 'ease-out',
        'surface-enter': 'cubic-bezier(0.2, 0, 0, 1)',
        'surface-exit': 'cubic-bezier(0.3, 0, 1, 1)',
      },
    },
  },
};
if (typeof module !== 'undefined') module.exports = globalThis.tailwind.config;
</script>
  <link href="https://fonts.googleapis.com/css2?family=Cormorant:wght@500;600;700&amp;family=Varela+Round&amp;family=Red+Hat+Mono:wght@400;500&amp;display=swap" rel="stylesheet">
  <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&amp;display=block" rel="stylesheet">
  <style>.material-symbols-outlined, .material-symbols-rounded, .material-symbols-sharp, .material-icons { display: inline-block; width: 1em; height: 1em; line-height: 1 !important; box-sizing: content-box; overflow: hidden; white-space: nowrap; direction: ltr; vertical-align: middle; }</style>
</head>
<body class="bg-dark-surface text-dark-on-surface font-body antialiased">
  <div class="min-h-[884px] w-full max-w-md mx-auto bg-dark-surface relative flex flex-col items-center justify-center px-page-margin py-gutter-lg overflow-hidden" data-stitch-vh="min-h-[884px]===min-h-screen">

    <!-- 底层暗化牌背剪影（无低对比度文字） -->
    <div aria-hidden="true" class="absolute inset-0 flex items-center justify-center opacity-20 pointer-events-none select-none">
      <div class="w-48 aspect-[2/3] rounded overflow-hidden border border-dark-secondary/40">
        <img src="https://lh3.googleusercontent.com/aida/ALJJyrBQdm-iAOVGL0kNoo8YuhG-PiSYqD3rBKheTLS2BFDFNvqXNGI-YC6kNMQ6OxOT3UkpsATR4tABcDslNTOVI4vUdp4cVRL3d0tXFZLLZzKCM_KsrgQ2oELLuQT0uGxoC4Z8Cv37_Ih8ZbPzhD4oNZ7SkDudzs5_OFt9A6oi8AQR1sl4jyzd3uCKHRYXYEO3Rw3nYmCBHmuRNU1-9GmCDAm0Qi8Ict6YDZhWv5N9Yptq3LEpi0Df6mbHLw" alt class="w-full h-full object-cover">
      </div>
    </div>

    <!-- 弹窗遮罩与居中提问弹窗 -->
    <div class="fixed inset-0 z-30 bg-dark-surface-container-lowest/80 flex items-center justify-center p-page-margin">
      <dialog open data-component-id="modal-standard" data-component-type="modal" data-component-variant="standard" aria-labelledby="question-modal-title" aria-describedby="question-modal-desc" class="relative m-0 w-full max-w-sm rounded-xl bg-dark-surface-container-high text-dark-on-surface border border-dark-secondary/40 p-gutter-lg flex flex-col gap-gutter-lg">
        <header class="flex items-start justify-between gap-gutter-md">
          <div class="flex flex-col gap-gutter-xs">
            <span data-design-text-token="label-sm" class="font-label text-label-sm text-dark-primary">STEP 01 · 问卜启示</span>
            <h1 id="question-modal-title" data-design-text-token="headline-lg-mobile" class="font-headline text-headline-lg-mobile text-dark-secondary">
              输入你想了解的内容
            </h1>
            <p id="question-modal-desc" data-design-text-token="body-sm" class="font-body text-body-sm text-dark-on-surface-variant text-pretty">
              描述越具体，AI 推荐的牌阵与后续牌面解析越贴合你的当下处境
            </p>
          </div>
          <button data-component-id="button-icon" data-component-type="button" data-component-variant="icon" type="button" aria-label="关闭弹窗" class="inline-flex items-center justify-center w-9 h-9 rounded-full bg-dark-surface-container text-dark-on-surface-variant border border-dark-outline-variant/60 hover:text-dark-secondary shrink-0">
            <span class="material-symbols-outlined text-title-md" aria-hidden="true">close</span>
          </button>
        </header>

        <!-- 问题输入区 -->
        <div class="flex flex-col gap-gutter-md">
          <label data-component-id="input-field-text" data-component-type="input-field" data-component-variant="text" class="flex flex-col gap-gutter-sm">
            <span data-design-text-token="label-lg" class="font-body text-label-lg text-dark-on-surface">你的困惑或问题</span>
            <textarea rows="4" placeholder="例如：近期工作感到迷茫，未来三个月我的事业与副业发展会如何？" class="w-full rounded-md bg-dark-surface-container-lowest border border-dark-outline-variant p-gutter-md text-body-md text-dark-on-surface placeholder:text-dark-outline focus:border-dark-secondary focus:ring-1 focus:ring-dark-secondary outline-none resize-none">最近在考虑是否转换赛道，未来三个月我的主业与副业发展会如何？</textarea>
          </label>

          <!-- 灵感提问快捷标签 -->
          <div class="flex flex-col gap-gutter-sm">
            <span data-design-text-token="body-sm" class="font-body text-body-sm text-dark-outline">灵感参考</span>
            <div class="flex flex-wrap gap-gutter-sm">
              <button data-component-id="chip-action" data-component-type="chip" data-component-variant="suggestion" type="button" class="inline-flex items-center px-gutter-md py-gutter-xs rounded-full bg-dark-surface-container border border-dark-outline-variant/70 text-dark-on-surface-variant text-body-sm hover:border-dark-secondary/60 hover:text-dark-on-surface">
                <span data-design-text-token="body-sm">近期感情走向</span>
              </button>
              <button data-component-id="chip-filter-selected" data-component-type="chip" data-component-variant="filter" aria-pressed="true" type="button" class="inline-flex items-center px-gutter-md py-gutter-xs rounded-full bg-dark-primary-container border border-dark-secondary/70 text-dark-secondary text-body-sm">
                <span data-design-text-token="body-sm">事业与转型</span>
              </button>
              <button data-component-id="chip-action" data-component-type="chip" data-component-variant="suggestion" type="button" class="inline-flex items-center px-gutter-md py-gutter-xs rounded-full bg-dark-surface-container border border-dark-outline-variant/70 text-dark-on-surface-variant text-body-sm hover:border-dark-secondary/60 hover:text-dark-on-surface">
                <span data-design-text-token="body-sm">二选一抉择</span>
              </button>
            </div>
          </div>
        </div>

        <!-- 底部行动按钮 -->
        <footer class="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-dark-outline-variant/40">
          <button data-component-id="button-tertiary" data-component-type="button" data-component-variant="tertiary" type="button" class="px-gutter-md py-gutter-sm rounded-full text-dark-on-surface-variant hover:bg-dark-surface-container text-label-lg">
            <span data-design-text-token="label-lg">返回</span>
          </button>
          <button data-component-id="button-primary" data-component-type="button" data-component-variant="primary" type="button" class="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-full bg-dark-secondary text-dark-on-secondary font-body text-label-lg transition-colors duration-state-change ease-state-change hover:bg-gold-accent/90 active:scale-[0.98]">
            <span class="material-symbols-outlined text-title-md" aria-hidden="true">auto_fix_high</span>
            <span data-design-text-token="label-lg">AI 推荐牌阵</span>
          </button>
        </footer>
      </dialog>
    </div>

  </div>


</body></html>


# 03 - 牌阵抽牌
<!DOCTYPE html><html lang="zh-CN" class="dark"><head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>秘境塔罗 — 牌阵抽牌</title>
  <script src="https://cdn.tailwindcss.com?plugins=forms,container-queries"></script>
  <script id="tailwind-config">/** @type {import('tailwindcss').Config} */
globalThis.tailwind = globalThis.tailwind || {};
globalThis.tailwind.config = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'gold-accent': '#E9C176',
        'celadon-mist': '#ADCDC6',
        'light-primary': '#052521',
        'light-on-primary': '#FFFFFF',
        'light-primary-container': '#1D3B36',
        'light-on-primary-container': '#85A59E',
        'light-secondary': '#775A19',
        'light-on-secondary': '#FFFFFF',
        'light-secondary-container': '#FED488',
        'light-on-secondary-container': '#785A1A',
        'light-tertiary': '#0F2420',
        'light-on-tertiary': '#FFFFFF',
        'light-tertiary-container': '#253A35',
        'light-on-tertiary-container': '#8CA49D',
        'light-error': '#BA1A1A',
        'light-on-error': '#FFFFFF',
        'light-error-container': '#FFDAD6',
        'light-on-error-container': '#93000A',
        'light-background': '#F6FAF8',
        'light-on-background': '#181D1C',
        'light-surface': '#F6FAF8',
        'light-surface-dim': '#D6DBD9',
        'light-surface-bright': '#F6FAF8',
        'light-surface-container-lowest': '#FFFFFF',
        'light-surface-container-low': '#F0F5F2',
        'light-surface-container': '#EAEFED',
        'light-surface-container-high': '#E5E9E7',
        'light-surface-container-highest': '#DFE3E1',
        'light-on-surface': '#181D1C',
        'light-surface-variant': '#DDE4E1',
        'light-on-surface-variant': '#414846',
        'light-outline': '#717976',
        'light-outline-variant': '#C1C8C5',
        'light-inverse-surface': '#2C3130',
        'light-inverse-on-surface': '#EDF2EF',
        'light-inverse-primary': '#ADCDC6',
        'dark-primary': '#ADCDC6',
        'dark-on-primary': '#173531',
        'dark-primary-container': '#1D3B36',
        'dark-on-primary-container': '#85A59E',
        'dark-secondary': '#E9C176',
        'dark-on-secondary': '#412D00',
        'dark-secondary-container': '#604403',
        'dark-on-secondary-container': '#DAB36A',
        'dark-tertiary': '#B4CCC4',
        'dark-on-tertiary': '#1F342F',
        'dark-tertiary-container': '#253A35',
        'dark-on-tertiary-container': '#8CA49D',
        'dark-error': '#FFB4AB',
        'dark-on-error': '#690005',
        'dark-error-container': '#93000A',
        'dark-on-error-container': '#FFDAD6',
        'dark-background': '#0F1413',
        'dark-on-background': '#DFE3E1',
        'dark-surface': '#0F1413',
        'dark-surface-dim': '#0F1413',
        'dark-surface-bright': '#353A39',
        'dark-surface-container-lowest': '#0A0F0E',
        'dark-surface-container-low': '#181D1C',
        'dark-surface-container': '#1C2120',
        'dark-surface-container-high': '#262B2A',
        'dark-surface-container-highest': '#313635',
        'dark-on-surface': '#DFE3E1',
        'dark-surface-variant': '#414846',
        'dark-on-surface-variant': '#C1C8C5',
        'dark-outline': '#8B9290',
        'dark-outline-variant': '#414846',
        'dark-inverse-surface': '#DFE3E1',
        'dark-inverse-on-surface': '#2C3130',
        'dark-inverse-primary': '#46645E',
      },
      borderRadius: {
        'sm': '4px',
        'DEFAULT': '8px',
        'md': '12px',
        'lg': '16px',
        'xl': '24px',
        'full': '9999px',
      },
      spacing: {
        'gutter-xs': '4px',
        'gutter-sm': '8px',
        'gutter-md': '16px',
        'gutter-lg': '24px',
        'gutter-xl': '32px',
        'section': '40px',
        'page-margin': '20px',
      },
      fontFamily: {
        'display': ['"Cormorant"', 'sans-serif'],
        'headline': ['"Cormorant"', 'sans-serif'],
        'title': ['"Varela Round"', 'sans-serif'],
        'body': ['"Varela Round"', 'sans-serif'],
        'label': ['"Red Hat Mono"', 'sans-serif'],
      },
      fontSize: {
        'display-lg': ['40px', { lineHeight: '46px', letterSpacing: '0.5px', fontWeight: '600' }],
        'display-lg-mobile': ['30px', { lineHeight: '36px', letterSpacing: '0.25px', fontWeight: '600' }],
        'headline-lg': ['34px', { lineHeight: '40px', letterSpacing: '0.25px', fontWeight: '600' }],
        'headline-lg-mobile': ['24px', { lineHeight: '30px', letterSpacing: '0.25px', fontWeight: '600' }],
        'headline-md': ['20px', { lineHeight: '26px', letterSpacing: '0.15px', fontWeight: '600' }],
        'title-md': ['16px', { lineHeight: '24px', letterSpacing: '0.1px', fontWeight: '600' }],
        'body-md': ['14px', { lineHeight: '22px', letterSpacing: '0.1px', fontWeight: '400' }],
        'body-sm': ['12px', { lineHeight: '18px', letterSpacing: '0.2px', fontWeight: '400' }],
        'label-lg': ['14px', { lineHeight: '20px', letterSpacing: '0.4px', fontWeight: '600' }],
        'label-sm': ['12px', { lineHeight: '16px', letterSpacing: '0.5px', fontWeight: '500' }],
      },
      transitionDuration: {
        'state-change': '120ms',
        'surface-enter': '280ms',
        'surface-exit': '180ms',
      },
      transitionDelay: {
        'state-change': '0ms',
        'surface-enter': '0ms',
        'surface-exit': '0ms',
      },
      transitionTimingFunction: {
        'state-change': 'ease-out',
        'surface-enter': 'cubic-bezier(0.2, 0, 0, 1)',
        'surface-exit': 'cubic-bezier(0.3, 0, 1, 1)',
      },
    },
  },
};
if (typeof module !== 'undefined') module.exports = globalThis.tailwind.config;
</script>
  <link href="https://fonts.googleapis.com/css2?family=Cormorant:wght@500;600;700&amp;family=Varela+Round&amp;family=Red+Hat+Mono:wght@400;500&amp;display=swap" rel="stylesheet">
  <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&amp;display=block" rel="stylesheet">
  <style>.material-symbols-outlined, .material-symbols-rounded, .material-symbols-sharp, .material-icons { display: inline-block; width: 1em; height: 1em; line-height: 1 !important; box-sizing: content-box; overflow: hidden; white-space: nowrap; direction: ltr; vertical-align: middle; }</style>
</head>
<body class="bg-dark-surface text-dark-on-surface font-body antialiased">
  <div class="min-h-[884px] w-full max-w-md mx-auto bg-dark-surface flex flex-col justify-between px-page-margin py-gutter-md gap-gutter-lg" data-stitch-vh="min-h-[884px]===min-h-screen">

    <!-- 顶部任务流导航 -->
    <header class="sticky top-0 z-20 bg-dark-surface/95 py-gutter-sm flex items-center justify-between border-b border-dark-outline-variant/30">
      <button data-component-id="button-icon" data-component-type="button" data-component-variant="icon" type="button" aria-label="返回修改问题" class="inline-flex items-center justify-center w-9 h-9 rounded-full bg-dark-surface-container text-dark-on-surface-variant border border-dark-outline-variant/60 hover:text-dark-secondary">
        <span class="material-symbols-outlined text-title-md" aria-hidden="true">arrow_back</span>
      </button>
      <div class="text-center">
        <h1 data-design-text-token="headline-md" class="font-headline text-headline-md text-dark-on-surface">圣三角牌阵</h1>
      </div>
      <span data-design-text-token="label-sm" class="font-label text-label-sm text-dark-secondary tabular-nums">1 / 3</span>
    </header>

    <main class="flex-1 flex flex-col gap-gutter-lg">
      <!-- LLM 推荐牌阵说明卡片 -->
      <article data-component-id="card-elevated" data-component-type="card" data-component-variant="elevated" class="rounded-lg bg-dark-surface-container border border-dark-outline-variant/60 p-gutter-md flex flex-col gap-gutter-sm">
        <header class="flex items-center justify-between gap-gutter-sm">
          <span data-design-text-token="label-sm" class="font-label text-label-sm text-dark-primary">AI 推荐牌阵 · 需抽 3 张</span>
          <span data-design-text-token="body-sm" class="font-body text-body-sm text-dark-secondary">时间流脉络</span>
        </header>
        <p data-design-text-token="body-sm" class="font-body text-body-sm text-dark-on-surface-variant text-pretty">
          针对你的“主业与副业转型”之问，圣三角牌阵将分别映照根源（过去）、现状（现在）与转机（未来）。
        </p>
      </article>

      <!-- 线上抽牌 / 线下自选 模式切换 -->
      <div class="grid grid-cols-2 gap-gutter-sm p-gutter-xs rounded-full bg-dark-surface-container-low border border-dark-outline-variant/50">
        <button data-component-id="chip-filter-selected" data-component-type="chip" data-component-variant="filter" aria-pressed="true" type="button" class="py-gutter-sm px-gutter-md rounded-full bg-dark-primary-container text-dark-secondary font-body text-body-sm text-center border border-dark-secondary/40">
          <span data-design-text-token="body-sm">线上仪式抽牌</span>
        </button>
        <button data-component-id="chip-mode-unselected" data-component-type="chip" data-component-variant="filter" aria-pressed="false" type="button" class="py-gutter-sm px-gutter-md rounded-full text-dark-on-surface-variant font-body text-body-sm text-center hover:text-dark-on-surface">
          <span data-design-text-token="body-sm">线下实体牌录入</span>
        </button>
      </div>

      <!-- 牌阵展示区：n 个空白牌框（01 已线上抽出填充，02/03 待抽或点击自选） -->
      <section class="flex flex-col gap-gutter-sm">
        <div class="grid grid-cols-3 gap-gutter-md items-stretch">
          <!-- 牌位 01：已抽出，直接展示牌面 -->
          <div class="flex flex-col items-center gap-gutter-sm">
            <div class="w-full aspect-[2/3] rounded overflow-hidden border border-dark-secondary bg-dark-surface-container relative">
              <img src="https://lh3.googleusercontent.com/aida/ALJJyrCN-FRWL-uF2n7uoo9CmsFU4KcPQh0-YwLNZUFV5GZcO-VfoMRWCRffse5CGWJtnt8ulKiyfOIrhj5JOM3RYjPvxo5wws6cnekeZpaRuQdGCmjy8pRK13BzADKNWxaDVhOQ_X7psYxiJn1O8vEDQi92VzFoqFg5H8kb88Rz_k6Abgq1A3Dg1kBBT7MdqvzMsHs3NB5HDxLRua01jYJPbSGpGy8N0TceaaGtsM5sqNlvhprPUaarZnd3" alt="星星正位" class="w-full h-full object-cover">
            </div>
            <div class="text-center flex flex-col">
              <span data-design-text-token="label-sm" class="font-label text-label-sm text-dark-secondary tabular-nums">01 · 过去</span>
              <span data-design-text-token="body-sm" class="font-body text-body-sm text-dark-on-surface">星星 · 正位</span>
            </div>
          </div>

          <!-- 牌位 02：空白牌框（可线上抽取或点击线下选牌） -->
          <div class="flex flex-col items-center gap-gutter-sm">
            <div role="button" tabindex="0" data-component-id="card-interactive-2" data-component-type="card" data-component-variant="interactive" class="w-full aspect-[2/3] rounded bg-dark-surface-container-low border border-dashed border-dark-secondary/60 p-gutter-sm flex flex-col items-center justify-center gap-gutter-xs text-center transition-colors duration-state-change ease-state-change hover:bg-dark-surface-container-high hover:border-dark-secondary cursor-pointer">
              <span data-design-text-token="label-sm" class="font-label text-label-sm text-dark-secondary tabular-nums">02</span>
              <span class="material-symbols-outlined text-dark-primary text-headline-md" aria-hidden="true">add_circle</span>
              <span data-design-text-token="body-sm" class="font-body text-body-sm text-dark-on-surface-variant">待抽 / 自选</span>
            </div>
            <div class="text-center flex flex-col">
              <span data-design-text-token="label-sm" class="font-label text-label-sm text-dark-primary tabular-nums">02 · 现在</span>
              <span data-design-text-token="body-sm" class="font-body text-body-sm text-dark-outline">等待揭晓</span>
            </div>
          </div>

          <!-- 牌位 03：空白牌框 -->
          <div class="flex flex-col items-center gap-gutter-sm">
            <div role="button" tabindex="0" data-component-id="card-interactive-2" data-component-type="card" data-component-variant="interactive" class="w-full aspect-[2/3] rounded bg-dark-surface-container-low border border-dashed border-dark-outline-variant p-gutter-sm flex flex-col items-center justify-center gap-gutter-xs text-center transition-colors duration-state-change ease-state-change hover:bg-dark-surface-container-high hover:border-dark-secondary cursor-pointer">
              <span data-design-text-token="label-sm" class="font-label text-label-sm text-dark-outline tabular-nums">03</span>
              <span class="material-symbols-outlined text-dark-outline text-headline-md" aria-hidden="true">style</span>
              <span data-design-text-token="body-sm" class="font-body text-body-sm text-dark-outline">空白牌位</span>
            </div>
            <div class="text-center flex flex-col">
              <span data-design-text-token="label-sm" class="font-label text-label-sm text-dark-outline tabular-nums">03 · 未来</span>
              <span data-design-text-token="body-sm" class="font-body text-body-sm text-dark-outline">等待揭晓</span>
            </div>
          </div>
        </div>
      </section>

      <!-- 底部仪式控制区：洗牌 / 切牌 / 输入数字抽牌 -->
      <section class="rounded-xl bg-dark-surface-container border border-dark-outline-variant/60 p-gutter-md flex flex-col gap-gutter-md">
        <!-- 洗牌与切牌 -->
        <div class="grid grid-cols-2 gap-gutter-md">
          <button data-component-id="button-secondary" data-component-type="button" data-component-variant="secondary" type="button" class="inline-flex items-center justify-center gap-gutter-sm py-gutter-sm px-gutter-md rounded-full bg-dark-primary-container text-dark-primary border border-dark-outline-variant font-body text-label-lg hover:bg-dark-surface-container-high">
            <span class="material-symbols-outlined text-title-md" aria-hidden="true">shuffle</span>
            <span data-design-text-token="label-lg">洗牌</span>
          </button>
          <button data-component-id="button-secondary" data-component-type="button" data-component-variant="secondary" type="button" class="inline-flex items-center justify-center gap-gutter-sm py-gutter-sm px-gutter-md rounded-full bg-dark-primary-container text-dark-primary border border-dark-outline-variant font-body text-label-lg hover:bg-dark-surface-container-high">
            <span class="material-symbols-outlined text-title-md" aria-hidden="true">content_cut</span>
            <span data-design-text-token="label-lg">切牌</span>
          </button>
        </div>

        <!-- 输入数字抽牌（抽取第几张牌） -->
        <div class="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-dark-outline-variant/40">
          <label data-component-id="input-field-text" data-component-type="input-field" data-component-variant="text" class="flex flex-col gap-gutter-xs">
            <span data-design-text-token="body-sm" class="font-body text-body-sm text-dark-on-surface-variant">
              输入数字抽取第 02 张牌（1–78 号牌堆）
            </span>
            <div class="flex items-center gap-gutter-sm">
              <input type="number" min="1" max="78" inputmode="numeric" value="24" placeholder="1-78" class="flex-1 rounded-full bg-dark-surface-container-lowest border border-dark-outline-variant px-gutter-md py-gutter-sm text-body-md text-dark-on-surface placeholder:text-dark-outline focus:border-dark-secondary focus:ring-1 focus:ring-dark-secondary outline-none tabular-nums">
              <button data-component-id="button-primary" data-component-type="button" data-component-variant="primary" type="button" class="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-full bg-dark-secondary text-dark-on-secondary font-body text-label-lg hover:bg-gold-accent/90 shrink-0">
                <span data-design-text-token="label-lg">抽牌</span>
              </button>
            </div>
          </label>
        </div>
      </section>
    </main>

    <!-- 底部提示（线下模式提示） -->
    <footer class="py-gutter-xs text-center">
      <p data-design-text-token="body-sm" class="font-body text-body-sm text-dark-outline">
        若使用实体塔罗牌，点击上方空白牌框即可手动录入牌面
      </p>
    </footer>

  </div>


</body></html>


# 04 - 线下抽牌 + 选牌
<!DOCTYPE html><html lang="zh-CN" class="dark"><head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>秘境塔罗 — 线下选牌</title>
  <script src="https://cdn.tailwindcss.com?plugins=forms,container-queries"></script>
  <script id="tailwind-config">/** @type {import('tailwindcss').Config} */
globalThis.tailwind = globalThis.tailwind || {};
globalThis.tailwind.config = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'gold-accent': '#E9C176',
        'celadon-mist': '#ADCDC6',
        'light-primary': '#052521',
        'light-on-primary': '#FFFFFF',
        'light-primary-container': '#1D3B36',
        'light-on-primary-container': '#85A59E',
        'light-secondary': '#775A19',
        'light-on-secondary': '#FFFFFF',
        'light-secondary-container': '#FED488',
        'light-on-secondary-container': '#785A1A',
        'light-tertiary': '#0F2420',
        'light-on-tertiary': '#FFFFFF',
        'light-tertiary-container': '#253A35',
        'light-on-tertiary-container': '#8CA49D',
        'light-error': '#BA1A1A',
        'light-on-error': '#FFFFFF',
        'light-error-container': '#FFDAD6',
        'light-on-error-container': '#93000A',
        'light-background': '#F6FAF8',
        'light-on-background': '#181D1C',
        'light-surface': '#F6FAF8',
        'light-surface-dim': '#D6DBD9',
        'light-surface-bright': '#F6FAF8',
        'light-surface-container-lowest': '#FFFFFF',
        'light-surface-container-low': '#F0F5F2',
        'light-surface-container': '#EAEFED',
        'light-surface-container-high': '#E5E9E7',
        'light-surface-container-highest': '#DFE3E1',
        'light-on-surface': '#181D1C',
        'light-surface-variant': '#DDE4E1',
        'light-on-surface-variant': '#414846',
        'light-outline': '#717976',
        'light-outline-variant': '#C1C8C5',
        'light-inverse-surface': '#2C3130',
        'light-inverse-on-surface': '#EDF2EF',
        'light-inverse-primary': '#ADCDC6',
        'dark-primary': '#ADCDC6',
        'dark-on-primary': '#173531',
        'dark-primary-container': '#1D3B36',
        'dark-on-primary-container': '#85A59E',
        'dark-secondary': '#E9C176',
        'dark-on-secondary': '#412D00',
        'dark-secondary-container': '#604403',
        'dark-on-secondary-container': '#DAB36A',
        'dark-tertiary': '#B4CCC4',
        'dark-on-tertiary': '#1F342F',
        'dark-tertiary-container': '#253A35',
        'dark-on-tertiary-container': '#8CA49D',
        'dark-error': '#FFB4AB',
        'dark-on-error': '#690005',
        'dark-error-container': '#93000A',
        'dark-on-error-container': '#FFDAD6',
        'dark-background': '#0F1413',
        'dark-on-background': '#DFE3E1',
        'dark-surface': '#0F1413',
        'dark-surface-dim': '#0F1413',
        'dark-surface-bright': '#353A39',
        'dark-surface-container-lowest': '#0A0F0E',
        'dark-surface-container-low': '#181D1C',
        'dark-surface-container': '#1C2120',
        'dark-surface-container-high': '#262B2A',
        'dark-surface-container-highest': '#313635',
        'dark-on-surface': '#DFE3E1',
        'dark-surface-variant': '#414846',
        'dark-on-surface-variant': '#C1C8C5',
        'dark-outline': '#8B9290',
        'dark-outline-variant': '#414846',
        'dark-inverse-surface': '#DFE3E1',
        'dark-inverse-on-surface': '#2C3130',
        'dark-inverse-primary': '#46645E',
      },
      borderRadius: {
        'sm': '4px',
        'DEFAULT': '8px',
        'md': '12px',
        'lg': '16px',
        'xl': '24px',
        'full': '9999px',
      },
      spacing: {
        'gutter-xs': '4px',
        'gutter-sm': '8px',
        'gutter-md': '16px',
        'gutter-lg': '24px',
        'gutter-xl': '32px',
        'section': '40px',
        'page-margin': '20px',
      },
      fontFamily: {
        'display': ['"Cormorant"', 'sans-serif'],
        'headline': ['"Cormorant"', 'sans-serif'],
        'title': ['"Varela Round"', 'sans-serif'],
        'body': ['"Varela Round"', 'sans-serif'],
        'label': ['"Red Hat Mono"', 'sans-serif'],
      },
      fontSize: {
        'display-lg': ['40px', { lineHeight: '46px', letterSpacing: '0.5px', fontWeight: '600' }],
        'display-lg-mobile': ['30px', { lineHeight: '36px', letterSpacing: '0.25px', fontWeight: '600' }],
        'headline-lg': ['34px', { lineHeight: '40px', letterSpacing: '0.25px', fontWeight: '600' }],
        'headline-lg-mobile': ['24px', { lineHeight: '30px', letterSpacing: '0.25px', fontWeight: '600' }],
        'headline-md': ['20px', { lineHeight: '26px', letterSpacing: '0.15px', fontWeight: '600' }],
        'title-md': ['16px', { lineHeight: '24px', letterSpacing: '0.1px', fontWeight: '600' }],
        'body-md': ['14px', { lineHeight: '22px', letterSpacing: '0.1px', fontWeight: '400' }],
        'body-sm': ['12px', { lineHeight: '18px', letterSpacing: '0.2px', fontWeight: '400' }],
        'label-lg': ['14px', { lineHeight: '20px', letterSpacing: '0.4px', fontWeight: '600' }],
        'label-sm': ['12px', { lineHeight: '16px', letterSpacing: '0.5px', fontWeight: '500' }],
      },
      transitionDuration: {
        'state-change': '120ms',
        'surface-enter': '280ms',
        'surface-exit': '180ms',
      },
      transitionDelay: {
        'state-change': '0ms',
        'surface-enter': '0ms',
        'surface-exit': '0ms',
      },
      transitionTimingFunction: {
        'state-change': 'ease-out',
        'surface-enter': 'cubic-bezier(0.2, 0, 0, 1)',
        'surface-exit': 'cubic-bezier(0.3, 0, 1, 1)',
      },
    },
  },
};
if (typeof module !== 'undefined') module.exports = globalThis.tailwind.config;
</script>
  <link href="https://fonts.googleapis.com/css2?family=Cormorant:wght@500;600;700&amp;family=Varela+Round&amp;family=Red+Hat+Mono:wght@400;500&amp;display=swap" rel="stylesheet">
  <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&amp;display=block" rel="stylesheet">
  <style>.material-symbols-outlined, .material-symbols-rounded, .material-symbols-sharp, .material-icons { display: inline-block; width: 1em; height: 1em; line-height: 1 !important; box-sizing: content-box; overflow: hidden; white-space: nowrap; direction: ltr; vertical-align: middle; }</style>
</head>
<body class="bg-dark-surface text-dark-on-surface font-body antialiased">
  <div class="min-h-[884px] w-full max-w-md mx-auto bg-dark-surface relative flex flex-col justify-end overflow-hidden" data-stitch-vh="min-h-[884px]===min-h-screen">

    <!-- 背景暗化牌框剪影（无低对比度文字） -->
    <div aria-hidden="true" class="absolute inset-x-0 top-12 flex justify-center gap-gutter-md px-page-margin opacity-20 pointer-events-none">
      <div class="w-24 aspect-[2/3] rounded border border-dark-secondary/40"></div>
      <div class="w-24 aspect-[2/3] rounded border border-dashed border-dark-secondary/60"></div>
      <div class="w-24 aspect-[2/3] rounded border border-dashed border-dark-outline-variant"></div>
    </div>

    <!-- 底部滑出线下选牌抽屉 -->
    <section class="relative z-20 w-full rounded-t-xl bg-dark-surface-container-high border-t border-dark-secondary/40 px-page-margin pt-gutter-md pb-gutter-lg flex flex-col gap-gutter-md">
      <!-- 抽屉标题与关闭按钮 -->
      <header class="flex items-start justify-between gap-gutter-md">
        <div class="flex flex-col gap-gutter-xs">
          <span data-design-text-token="label-sm" class="font-label text-label-sm text-dark-primary">OFFLINE SELECTION · 牌位 02</span>
          <h1 data-design-text-token="headline-lg-mobile" class="font-headline text-headline-lg-mobile text-dark-secondary">
            选择你抽到的实体牌
          </h1>
        </div>
        <button data-component-id="button-icon" data-component-type="button" data-component-variant="icon" type="button" aria-label="关闭选牌抽屉" class="inline-flex items-center justify-center w-9 h-9 rounded-full bg-dark-surface-container text-dark-on-surface-variant border border-dark-outline-variant/60 hover:text-dark-secondary">
          <span class="material-symbols-outlined text-title-md" aria-hidden="true">close</span>
        </button>
      </header>

      <!-- 搜索框与正逆位切换 -->
      <div class="flex flex-col gap-gutter-sm">
        <label data-component-id="input-field-icon" data-component-type="input-field" data-component-variant="with-icon" class="relative flex items-center">
          <span aria-hidden="true" class="material-symbols-outlined text-title-md text-dark-outline absolute left-3.5">search</span>
          <input type="search" placeholder="搜索牌名或编号，如：隐士、星星" class="w-full rounded-full bg-dark-surface-container-lowest border border-dark-outline-variant pl-10 pr-4 py-gutter-sm text-body-md text-dark-on-surface placeholder:text-dark-outline focus:border-dark-secondary focus:ring-1 focus:ring-dark-secondary outline-none">
        </label>

        <!-- 牌组分类标签 -->
        <div class="flex items-center gap-gutter-sm overflow-x-auto pb-gutter-xs">
          <button data-component-id="chip-filter-selected" data-component-type="chip" data-component-variant="filter" aria-pressed="true" type="button" class="px-gutter-md py-gutter-xs rounded-full bg-dark-primary-container border border-dark-secondary/70 text-dark-secondary text-body-sm shrink-0">
            <span data-design-text-token="body-sm">大阿卡纳</span>
          </button>
          <button data-component-id="chip-action" data-component-type="chip" data-component-variant="filter" aria-pressed="false" type="button" class="px-gutter-md py-gutter-xs rounded-full bg-dark-surface-container border border-dark-outline-variant/70 text-dark-on-surface-variant text-body-sm shrink-0">
            <span data-design-text-token="body-sm">权杖</span>
          </button>
          <button data-component-id="chip-action" data-component-type="chip" data-component-variant="filter" aria-pressed="false" type="button" class="px-gutter-md py-gutter-xs rounded-full bg-dark-surface-container border border-dark-outline-variant/70 text-dark-on-surface-variant text-body-sm shrink-0">
            <span data-design-text-token="body-sm">圣杯</span>
          </button>
          <button data-component-id="chip-action" data-component-type="chip" data-component-variant="filter" aria-pressed="false" type="button" class="px-gutter-md py-gutter-xs rounded-full bg-dark-surface-container border border-dark-outline-variant/70 text-dark-on-surface-variant text-body-sm shrink-0">
            <span data-design-text-token="body-sm">宝剑</span>
          </button>
          <button data-component-id="chip-action" data-component-type="chip" data-component-variant="filter" aria-pressed="false" type="button" class="px-gutter-md py-gutter-xs rounded-full bg-dark-surface-container border border-dark-outline-variant/70 text-dark-on-surface-variant text-body-sm shrink-0">
            <span data-design-text-token="body-sm">星币</span>
          </button>
        </div>

        <!-- 正位 / 逆位选择 -->
        <div class="grid grid-cols-2 gap-gutter-sm p-gutter-xs rounded-full bg-dark-surface-container-low border border-dark-outline-variant/50">
          <button type="button" class="py-gutter-xs px-gutter-md rounded-full bg-dark-primary-container text-dark-secondary text-body-sm border border-dark-secondary/40">
            <span data-design-text-token="body-sm">正位 · Upright</span>
          </button>
          <button type="button" class="py-gutter-xs px-gutter-md rounded-full text-dark-on-surface-variant text-body-sm">
            <span data-design-text-token="body-sm">逆位 · Reversed</span>
          </button>
        </div>
      </div>

      <!-- 塔罗牌面网格 -->
      <div class="grid grid-cols-3 gap-gutter-md items-stretch">
        <!-- 牌面 1：已选中 IX 隐士 -->
        <button type="button" class="flex flex-col items-center gap-gutter-xs text-center group">
          <div class="w-full aspect-[2/3] rounded overflow-hidden border-2 border-dark-secondary ring-2 ring-dark-secondary/30">
            <img src="https://lh3.googleusercontent.com/aida/ALJJyrC8zCyNiB-DdcXGALcfjxn5G77rk3ATGvycpdt7XtLaLiTGKekIF7LBfAjJJgib41_ZGPKuJzVSA2bY5Dwn459aHzin1hT7wTyR-iZoxog3OJeutOSR8s4X7oh8V_RR2Ek7ZbegkD8ogagytXVfROTSgz26XN-V8pIA3k6WOwC-dzOhyeMZsB6SEi8lWHN-pgVrf7FmebqEZaiETkEwunLWw8DW0S9L5ueJaF0nr2N_Fy_KbtUk6HWxVmA" alt="IX 隐士" class="w-full h-full object-cover">
          </div>
          <span data-design-text-token="body-sm" class="font-body text-body-sm text-dark-secondary">IX · 隐士</span>
        </button>

        <!-- 牌面 2：X 命运之轮 -->
        <button type="button" class="flex flex-col items-center gap-gutter-xs text-center group">
          <div class="w-full aspect-[2/3] rounded overflow-hidden border border-dark-outline-variant/70 opacity-85 group-hover:opacity-100 group-hover:border-dark-secondary/70">
            <img src="https://lh3.googleusercontent.com/aida/ALJJyrCtQhuIeN5tarQtKH3kg1Wv-RXHHnLJoxPROo0V2Csl_Yides726D7bKBySy4vHMCQV8E57IKj2UTSDt6aEv-mHkU_g1JsuSjt-IC4W0KjngqXeYye_iBdttZKHp9a4kZ--Vp7jeudBcjI-oWhPmsUjaJS6lwyn1IDEzIAAPsARhKBa0MwH9PYzwC1jH2lAR7oCLIGWwFPVHrfqyeeA5fAq1FdQ0oONIKu8Bcu-2h6pN3O6bcchJ2mnEMNtE3tTJb8" alt="X 命运之轮" class="w-full h-full object-cover">
          </div>
          <span data-design-text-token="body-sm" class="font-body text-body-sm text-dark-on-surface-variant">X · 命运之轮</span>
        </button>

        <!-- 牌面 3：XVII 星星 -->
        <button type="button" class="flex flex-col items-center gap-gutter-xs text-center group">
          <div class="w-full aspect-[2/3] rounded overflow-hidden border border-dark-outline-variant/70 opacity-85 group-hover:opacity-100 group-hover:border-dark-secondary/70">
            <img src="https://lh3.googleusercontent.com/aida/ALJJyrCN-FRWL-uF2n7uoo9CmsFU4KcPQh0-YwLNZUFV5GZcO-VfoMRWCRffse5CGWJtnt8ulKiyfOIrhj5JOM3RYjPvxo5wws6cnekeZpaRuQdGCmjy8pRK13BzADKNWxaDVhOQ_X7psYxiJn1O8vEDQi92VzFoqFg5H8kb88Rz_k6Abgq1A3Dg1kBBT7MdqvzMsHs3NB5HDxLRua01jYJPbSGpGy8N0TceaaGtsM5sqNlvhprPUaarZnd3" alt="XVII 星星" class="w-full h-full object-cover">
          </div>
          <span data-design-text-token="body-sm" class="font-body text-body-sm text-dark-on-surface-variant">XVII · 星星</span>
        </button>
      </div>

      <!-- 底部确认放入牌位 -->
      <footer class="pt-gutter-sm">
        <button data-component-id="button-primary" data-component-type="button" data-component-variant="primary" type="button" class="w-full inline-flex items-center justify-center gap-gutter-sm py-gutter-md px-gutter-lg rounded-full bg-dark-secondary text-dark-on-secondary font-body text-label-lg hover:bg-gold-accent/90">
          <span data-design-text-token="label-lg">确认放入牌位 02（隐士 · 正位）</span>
        </button>
      </footer>
    </section>

  </div>


</body></html>


# 05 - 解析
<!DOCTYPE html><html lang="zh-CN" class="dark"><head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>秘境塔罗 — AI 牌面解析</title>
  <script src="https://cdn.tailwindcss.com?plugins=forms,container-queries"></script>
  <script id="tailwind-config">/** @type {import('tailwindcss').Config} */
globalThis.tailwind = globalThis.tailwind || {};
globalThis.tailwind.config = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'gold-accent': '#E9C176',
        'celadon-mist': '#ADCDC6',
        'light-primary': '#052521',
        'light-on-primary': '#FFFFFF',
        'light-primary-container': '#1D3B36',
        'light-on-primary-container': '#85A59E',
        'light-secondary': '#775A19',
        'light-on-secondary': '#FFFFFF',
        'light-secondary-container': '#FED488',
        'light-on-secondary-container': '#785A1A',
        'light-tertiary': '#0F2420',
        'light-on-tertiary': '#FFFFFF',
        'light-tertiary-container': '#253A35',
        'light-on-tertiary-container': '#8CA49D',
        'light-error': '#BA1A1A',
        'light-on-error': '#FFFFFF',
        'light-error-container': '#FFDAD6',
        'light-on-error-container': '#93000A',
        'light-background': '#F6FAF8',
        'light-on-background': '#181D1C',
        'light-surface': '#F6FAF8',
        'light-surface-dim': '#D6DBD9',
        'light-surface-bright': '#F6FAF8',
        'light-surface-container-lowest': '#FFFFFF',
        'light-surface-container-low': '#F0F5F2',
        'light-surface-container': '#EAEFED',
        'light-surface-container-high': '#E5E9E7',
        'light-surface-container-highest': '#DFE3E1',
        'light-on-surface': '#181D1C',
        'light-surface-variant': '#DDE4E1',
        'light-on-surface-variant': '#414846',
        'light-outline': '#717976',
        'light-outline-variant': '#C1C8C5',
        'light-inverse-surface': '#2C3130',
        'light-inverse-on-surface': '#EDF2EF',
        'light-inverse-primary': '#ADCDC6',
        'dark-primary': '#ADCDC6',
        'dark-on-primary': '#173531',
        'dark-primary-container': '#1D3B36',
        'dark-on-primary-container': '#85A59E',
        'dark-secondary': '#E9C176',
        'dark-on-secondary': '#412D00',
        'dark-secondary-container': '#604403',
        'dark-on-secondary-container': '#DAB36A',
        'dark-tertiary': '#B4CCC4',
        'dark-on-tertiary': '#1F342F',
        'dark-tertiary-container': '#253A35',
        'dark-on-tertiary-container': '#8CA49D',
        'dark-error': '#FFB4AB',
        'dark-on-error': '#690005',
        'dark-error-container': '#93000A',
        'dark-on-error-container': '#FFDAD6',
        'dark-background': '#0F1413',
        'dark-on-background': '#DFE3E1',
        'dark-surface': '#0F1413',
        'dark-surface-dim': '#0F1413',
        'dark-surface-bright': '#353A39',
        'dark-surface-container-lowest': '#0A0F0E',
        'dark-surface-container-low': '#181D1C',
        'dark-surface-container': '#1C2120',
        'dark-surface-container-high': '#262B2A',
        'dark-surface-container-highest': '#313635',
        'dark-on-surface': '#DFE3E1',
        'dark-surface-variant': '#414846',
        'dark-on-surface-variant': '#C1C8C5',
        'dark-outline': '#8B9290',
        'dark-outline-variant': '#414846',
        'dark-inverse-surface': '#DFE3E1',
        'dark-inverse-on-surface': '#2C3130',
        'dark-inverse-primary': '#46645E',
      },
      borderRadius: {
        'sm': '4px',
        'DEFAULT': '8px',
        'md': '12px',
        'lg': '16px',
        'xl': '24px',
        'full': '9999px',
      },
      spacing: {
        'gutter-xs': '4px',
        'gutter-sm': '8px',
        'gutter-md': '16px',
        'gutter-lg': '24px',
        'gutter-xl': '32px',
        'section': '40px',
        'page-margin': '20px',
      },
      fontFamily: {
        'display': ['"Cormorant"', 'sans-serif'],
        'headline': ['"Cormorant"', 'sans-serif'],
        'title': ['"Varela Round"', 'sans-serif'],
        'body': ['"Varela Round"', 'sans-serif'],
        'label': ['"Red Hat Mono"', 'sans-serif'],
      },
      fontSize: {
        'display-lg': ['40px', { lineHeight: '46px', letterSpacing: '0.5px', fontWeight: '600' }],
        'display-lg-mobile': ['30px', { lineHeight: '36px', letterSpacing: '0.25px', fontWeight: '600' }],
        'headline-lg': ['34px', { lineHeight: '40px', letterSpacing: '0.25px', fontWeight: '600' }],
        'headline-lg-mobile': ['24px', { lineHeight: '30px', letterSpacing: '0.25px', fontWeight: '600' }],
        'headline-md': ['20px', { lineHeight: '26px', letterSpacing: '0.15px', fontWeight: '600' }],
        'title-md': ['16px', { lineHeight: '24px', letterSpacing: '0.1px', fontWeight: '600' }],
        'body-md': ['14px', { lineHeight: '22px', letterSpacing: '0.1px', fontWeight: '400' }],
        'body-sm': ['12px', { lineHeight: '18px', letterSpacing: '0.2px', fontWeight: '400' }],
        'label-lg': ['14px', { lineHeight: '20px', letterSpacing: '0.4px', fontWeight: '600' }],
        'label-sm': ['12px', { lineHeight: '16px', letterSpacing: '0.5px', fontWeight: '500' }],
      },
      transitionDuration: {
        'state-change': '120ms',
        'surface-enter': '280ms',
        'surface-exit': '180ms',
      },
      transitionDelay: {
        'state-change': '0ms',
        'surface-enter': '0ms',
        'surface-exit': '0ms',
      },
      transitionTimingFunction: {
        'state-change': 'ease-out',
        'surface-enter': 'cubic-bezier(0.2, 0, 0, 1)',
        'surface-exit': 'cubic-bezier(0.3, 0, 1, 1)',
      },
    },
  },
};
if (typeof module !== 'undefined') module.exports = globalThis.tailwind.config;
</script>
  <link href="https://fonts.googleapis.com/css2?family=Cormorant:wght@500;600;700&amp;family=Varela+Round&amp;family=Red+Hat+Mono:wght@400;500&amp;display=swap" rel="stylesheet">
  <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&amp;display=block" rel="stylesheet">
  <style>.material-symbols-outlined, .material-symbols-rounded, .material-symbols-sharp, .material-icons { display: inline-block; width: 1em; height: 1em; line-height: 1 !important; box-sizing: content-box; overflow: hidden; white-space: nowrap; direction: ltr; vertical-align: middle; }</style>
</head>
<body class="bg-dark-surface text-dark-on-surface font-body antialiased">
  <div class="min-h-[884px] w-full max-w-md mx-auto bg-dark-surface flex flex-col px-page-margin py-gutter-md gap-gutter-lg" data-stitch-vh="min-h-[884px]===min-h-screen">

    <!-- 顶部任务流导航 -->
    <header class="sticky top-0 z-20 bg-dark-surface/95 py-gutter-sm flex items-center justify-between border-b border-dark-outline-variant/30">
      <button data-component-id="button-icon" data-component-type="button" data-component-variant="icon" type="button" aria-label="返回牌阵" class="inline-flex items-center justify-center w-9 h-9 rounded-full bg-dark-surface-container text-dark-on-surface-variant border border-dark-outline-variant/60 hover:text-dark-secondary">
        <span class="material-symbols-outlined text-title-md" aria-hidden="true">arrow_back</span>
      </button>
      <h1 data-design-text-token="headline-md" class="font-headline text-headline-md text-dark-on-surface">牌面解析</h1>
      <button data-component-id="button-icon" data-component-type="button" data-component-variant="icon" type="button" aria-label="保存占卜记录" class="inline-flex items-center justify-center w-9 h-9 rounded-full bg-dark-surface-container text-dark-on-surface-variant border border-dark-outline-variant/60 hover:text-dark-secondary">
        <span class="material-symbols-outlined text-title-md" aria-hidden="true">bookmark_border</span>
      </button>
    </header>

    <main class="flex-1 flex flex-col gap-gutter-lg pb-gutter-xl">
      <!-- 用户提问回显 -->
      <section class="rounded-lg bg-dark-surface-container-low border border-dark-outline-variant/50 p-gutter-md flex flex-col gap-gutter-xs">
        <span data-design-text-token="label-sm" class="font-label text-label-sm text-dark-primary">所问之事 · 圣三角牌阵</span>
        <p data-design-text-token="body-md" class="font-body text-body-md text-dark-on-surface text-pretty">
          “最近在考虑是否转换赛道，未来三个月我的主业与副业发展会如何？”
        </p>
      </section>

      <!-- 三张完整牌面陈列 -->
      <section class="grid grid-cols-3 gap-gutter-md items-stretch">
        <div class="flex flex-col items-center gap-gutter-xs text-center">
          <div class="w-full aspect-[2/3] rounded overflow-hidden border border-dark-secondary/60">
            <img src="https://lh3.googleusercontent.com/aida/ALJJyrCN-FRWL-uF2n7uoo9CmsFU4KcPQh0-YwLNZUFV5GZcO-VfoMRWCRffse5CGWJtnt8ulKiyfOIrhj5JOM3RYjPvxo5wws6cnekeZpaRuQdGCmjy8pRK13BzADKNWxaDVhOQ_X7psYxiJn1O8vEDQi92VzFoqFg5H8kb88Rz_k6Abgq1A3Dg1kBBT7MdqvzMsHs3NB5HDxLRua01jYJPbSGpGy8N0TceaaGtsM5sqNlvhprPUaarZnd3" alt="星星 正位" class="w-full h-full object-cover">
          </div>
          <span data-design-text-token="label-sm" class="font-label text-label-sm text-dark-secondary">01 · 过去</span>
          <span data-design-text-token="body-sm" class="font-body text-body-sm text-dark-on-surface">星星 正位</span>
        </div>

        <div class="flex flex-col items-center gap-gutter-xs text-center">
          <div class="w-full aspect-[2/3] rounded overflow-hidden border border-dark-secondary/60">
            <img src="https://lh3.googleusercontent.com/aida/ALJJyrC8zCyNiB-DdcXGALcfjxn5G77rk3ATGvycpdt7XtLaLiTGKekIF7LBfAjJJgib41_ZGPKuJzVSA2bY5Dwn459aHzin1hT7wTyR-iZoxog3OJeutOSR8s4X7oh8V_RR2Ek7ZbegkD8ogagytXVfROTSgz26XN-V8pIA3k6WOwC-dzOhyeMZsB6SEi8lWHN-pgVrf7FmebqEZaiETkEwunLWw8DW0S9L5ueJaF0nr2N_Fy_KbtUk6HWxVmA" alt="隐士 正位" class="w-full h-full object-cover">
          </div>
          <span data-design-text-token="label-sm" class="font-label text-label-sm text-dark-secondary">02 · 现在</span>
          <span data-design-text-token="body-sm" class="font-body text-body-sm text-dark-on-surface">隐士 正位</span>
        </div>

        <div class="flex flex-col items-center gap-gutter-xs text-center">
          <div class="w-full aspect-[2/3] rounded overflow-hidden border border-dark-secondary/60">
            <img src="https://lh3.googleusercontent.com/aida/ALJJyrCtQhuIeN5tarQtKH3kg1Wv-RXHHnLJoxPROo0V2Csl_Yides726D7bKBySy4vHMCQV8E57IKj2UTSDt6aEv-mHkU_g1JsuSjt-IC4W0KjngqXeYye_iBdttZKHp9a4kZ--Vp7jeudBcjI-oWhPmsUjaJS6lwyn1IDEzIAAPsARhKBa0MwH9PYzwC1jH2lAR7oCLIGWwFPVHrfqyeeA5fAq1FdQ0oONIKu8Bcu-2h6pN3O6bcchJ2mnEMNtE3tTJb8" alt="命运之轮 逆位" class="w-full h-full object-cover rotate-180">
          </div>
          <span data-design-text-token="label-sm" class="font-label text-label-sm text-dark-secondary">03 · 未来</span>
          <span data-design-text-token="body-sm" class="font-body text-body-sm text-dark-on-surface">命运之轮 逆位</span>
        </div>
      </section>

      <!-- 逐张牌面深度解析 -->
      <section class="flex flex-col gap-gutter-md">
        <article data-component-id="card-elevated" data-component-type="card" data-component-variant="elevated" class="rounded-lg bg-dark-surface-container border border-dark-outline-variant/60 p-gutter-md flex flex-col gap-gutter-sm">
          <header class="flex items-baseline justify-between">
            <h2 data-design-text-token="headline-md" class="font-headline text-headline-md text-dark-secondary">01 · 星星（正位）</h2>
            <span data-design-text-token="label-sm" class="font-label text-label-sm text-dark-primary">过去根源</span>
          </header>
          <p data-design-text-token="body-md" class="font-body text-body-md text-dark-on-surface-variant text-pretty">
            你对新领域的向往并非一时冲动，而是源自内心长期积淀的灵感与理想主义微光。过去的尝试已为你铺下第一层信任基础。
          </p>
        </article>

        <article data-component-id="card-elevated" data-component-type="card" data-component-variant="elevated" class="rounded-lg bg-dark-surface-container border border-dark-outline-variant/60 p-gutter-md flex flex-col gap-gutter-sm">
          <header class="flex items-baseline justify-between">
            <h2 data-design-text-token="headline-md" class="font-headline text-headline-md text-dark-secondary">02 · 隐士（正位）</h2>
            <span data-design-text-token="label-sm" class="font-label text-label-sm text-dark-primary">当下状态</span>
          </header>
          <p data-design-text-token="body-md" class="font-body text-body-md text-dark-on-surface-variant text-pretty">
            现阶段更适合沉潜打磨而非盲目扩张。主业仍能为你提供稳定的提灯照明，利用业余时间独立沉淀副业作品，比贸然裸辞更稳妥。
          </p>
        </article>

        <article data-component-id="card-elevated" data-component-type="card" data-component-variant="elevated" class="rounded-lg bg-dark-surface-container border border-dark-outline-variant/60 p-gutter-md flex flex-col gap-gutter-sm">
          <header class="flex items-baseline justify-between">
            <h2 data-design-text-token="headline-md" class="font-headline text-headline-md text-dark-secondary">03 · 命运之轮（逆位）</h2>
            <span data-design-text-token="label-sm" class="font-label text-label-sm text-dark-primary">未来趋势</span>
          </header>
          <p data-design-text-token="body-md" class="font-body text-body-md text-dark-on-surface-variant text-pretty">
            未来三个月外部节奏可能出现延迟或反复，切忌因短期流量起伏而动摇。延迟恰恰为你留出了调整产品与商业模式的缓冲期。
          </p>
        </article>
      </section>

      <!-- LLM 综合星象指引 -->
      <article data-component-id="card-action" data-component-type="card" data-component-variant="action" class="rounded-lg bg-dark-primary-container/60 border border-dark-secondary/40 p-gutter-md flex flex-col gap-gutter-md">
        <header class="flex items-center gap-gutter-sm">
          <span class="material-symbols-outlined text-dark-secondary text-headline-md" aria-hidden="true">auto_awesome</span>
          <h2 data-design-text-token="headline-md" class="font-headline text-headline-md text-dark-on-surface">综合星象指引</h2>
        </header>
        <p data-design-text-token="body-md" class="font-body text-body-md text-dark-on-surface text-pretty">
          未来三月宜“稳主业、深耕副业”。保留隐士的定力，等待命运之轮重新顺转的窗口，下一轮实质性跃迁将在扎实积累后自然到来。
        </p>
        <footer class="grid grid-cols-2 gap-gutter-sm pt-gutter-sm border-t border-dark-outline-variant/40">
          <button data-component-id="button-secondary" data-component-type="button" data-component-variant="secondary" type="button" class="py-gutter-sm px-gutter-md rounded-full bg-dark-primary-container text-dark-primary border border-dark-outline-variant text-label-lg">
            <span data-design-text-token="label-lg">继续追问</span>
          </button>
          <button data-component-id="button-primary" data-component-type="button" data-component-variant="primary" type="button" class="py-gutter-sm px-gutter-md rounded-full bg-dark-secondary text-dark-on-secondary text-label-lg">
            <span data-design-text-token="label-lg">开启新占卜</span>
          </button>
        </footer>
      </article>
    </main>

  </div>


</body></html>