const { cached, localize } = require("../../utils/images")
const { edgeFill } = require("../../utils/card-edges")

Component({
  properties: {
    src: { type: String, value: "" },
    name: { type: String, value: "" },
    kicker: { type: String, value: "" },
    reversed: { type: Boolean, value: false },
    selected: { type: Boolean, value: false },
    quiet: { type: Boolean, value: false },
    bare: { type: Boolean, value: false },
  },
  data: { failed: false, localSrc: "", edgeStyle: "" },
  observers: {
    src(src) {
      const hit = cached(src)
      this.setData({ failed: false, localSrc: hit, edgeStyle: edgeFill(src) })
      if (!src || hit) return
      localize(src).then((localSrc) => {
        if (this.properties.src !== src) return
        this.setData({ localSrc, failed: false })
      }).catch(() => {
        if (this.properties.src !== src) return
        this.setData({ failed: true, localSrc: "" })
      })
    },
  },
  methods: {
    onError() {
      this.setData({ failed: true })
    },
  },
})
