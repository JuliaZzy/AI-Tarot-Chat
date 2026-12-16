import { computed } from 'vue'

function setData(patch, done) {
  for (const [path, value] of Object.entries(patch)) {
    const keys = path.replace(/\[(\d+)\]/g, '.$1').split('.')
    let target = this
    for (const key of keys.slice(0, -1)) target = target[key] ??= {}
    target[keys.at(-1)] = value
  }
  if (done) this.$nextTick(done)
}

const compatibility = {
  computed: {
    data() { return { ...this.$data, ...this.$props } },
    properties() { return this.$props },
  },
  methods: {
    setData,
    triggerEvent(name, detail) { this.$emit(name, { detail }) },
  },
}

export function definePage(definition) {
  const { data, ...members } = definition
  const methods = {}
  const hooks = {}
  for (const [name, fn] of Object.entries(members)) {
    if (/^on(Load|Ready|Show|Hide|Unload|PullDownRefresh|ReachBottom|PageScroll|Resize|BackPress|ShareAppMessage)$/.test(name)) hooks[name] = fn
    else methods[name] = fn
  }
  return {
    mixins: [compatibility],
    data: () => ({ ...JSON.parse(JSON.stringify(data || {})), pageVisibleState: true }),
    provide() { return { pageVisibility: computed(() => this.pageVisibleState) } },
    ...hooks,
    methods,
    onShow(...args) { this.pageVisibleState = true; hooks.onShow?.apply(this, args) },
    onHide(...args) { this.pageVisibleState = false; hooks.onHide?.apply(this, args) },
    onUnload(...args) { this.pageVisibleState = false; hooks.onUnload?.apply(this, args) },
  }
}

export function defineComponent(definition) {
  const props = Object.fromEntries(Object.entries(definition.properties || {}).map(([key, value]) =>
    [key, { type: value.type, default: value.value }]))
  const watch = Object.fromEntries(Object.entries(definition.observers || {}).map(([key, handler]) =>
    [key, { handler, immediate: true }]))
  return {
    mixins: [compatibility],
    props,
    inject: { pageVisibility: { default: null } },
    data: () => JSON.parse(JSON.stringify(definition.data || {})),
    methods: definition.methods || {},
    watch: {
      ...watch,
      pageVisibility(active) { definition.pageLifetimes?.[active ? 'show' : 'hide']?.call(this) },
    },
    mounted() {
      definition.lifetimes?.attached?.call(this)
      if (this.pageVisibility !== false) definition.pageLifetimes?.show?.call(this)
    },
    beforeUnmount() { definition.lifetimes?.detached?.call(this) },
  }
}
