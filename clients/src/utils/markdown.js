function paragraphStyle(color, extra) {
  return `margin: 0 0 14px; line-height: 1.9; font-size: 15px; font-family: "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", sans-serif; text-align: justify; color: ${color};${extra || ""}`
}

function inlines(text) {
  const source = String(text || "")
  const pattern = /\*\*(.+?)\*\*|__(.+?)__|`([^`]+)`/g
  const children = []
  let last = 0
  let match = pattern.exec(source)
  while (match) {
    if (match.index > last) children.push({ type: "text", text: source.slice(last, match.index) })
    const bold = match[1] || match[2]
    if (bold != null) {
      children.push({
        name: "strong",
        attrs: { style: "font-weight: 600; color: #f3efe4;" },
        children: [{ type: "text", text: bold }],
      })
    } else {
      children.push({ type: "text", text: match[3] })
    }
    last = match.index + match[0].length
    match = pattern.exec(source)
  }
  if (last < source.length) children.push({ type: "text", text: source.slice(last) })
  if (!children.length) children.push({ type: "text", text: "" })
  return children
}

function blockify(text) {
  const blocks = []
  let para = []
  let list = []
  const flushPara = () => {
    const body = para.join("").trim()
    if (body) blocks.push({ kind: "p", text: body })
    para = []
  }
  const flushList = () => {
    if (list.length) blocks.push({ kind: "list", items: list })
    list = []
  }
  String(text || "")
    .replace(/\r\n/g, "\n")
    .split("\n")
    .forEach((line) => {
      const trimmed = line.trim()
      if (!trimmed) {
        flushPara()
        flushList()
        return
      }
      const heading = trimmed.match(/^#{1,6}\s+(.+)$/)
      if (heading) {
        flushPara()
        flushList()
        blocks.push({ kind: "h", text: heading[1].replace(/\*\*/g, "").trim() })
        return
      }
      const item = trimmed.match(/^(?:[-*•]|\d+[.)])\s+(.+)$/)
      if (item) {
        flushPara()
        list.push(item[1])
        return
      }
      flushList()
      para.push(trimmed)
    })
  flushPara()
  flushList()
  return blocks
}

function toNodes(content, options) {
  const opts = options || {}
  const color = opts.color || "#c1c8c5"
  const indent = !!opts.indent
  return blockify(content).map((block) => {
    if (block.kind === "h") {
      return {
        name: "p",
        attrs: { style: paragraphStyle("#e9c176", " font-weight: 600;") },
        children: [{ type: "text", text: block.text }],
      }
    }
    if (block.kind === "list") {
      return {
        name: "div",
        children: block.items.map((item) => ({
          name: "p",
          attrs: { style: paragraphStyle(color) },
          children: inlines(indent ? `\u3000\u3000${item}` : item),
        })),
      }
    }
    const body = indent ? `\u3000\u3000${block.text}` : block.text
    return {
      name: "p",
      attrs: { style: paragraphStyle(color) },
      children: inlines(body),
    }
  })
}

function plainText(content) {
  return String(content || "")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/__(.+?)__/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .trim()
}

export { toNodes, plainText }
export default {  toNodes, plainText  }
