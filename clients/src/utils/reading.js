const HEADS = { 解牌: "cards", 整体: "overall", 建议与反思: "advice" }

function parseReading(content) {
  const text = String(content || "").replace(/\r\n/g, "\n").trim()
  const buf = { cards: [], overall: [], advice: [], body: [] }
  let current = "body"
  text.split("\n").forEach((line) => {
    const found = line.match(/^##\s*(.+?)\s*$/)
    if (found && HEADS[found[1]]) {
      current = HEADS[found[1]]
      return
    }
    buf[current].push(line)
  })
  // 小模型经常漏掉「## 解牌」，直接从 ### 01 写起。这些段落会落在正文里，要收回来。
  if (!buf.cards.join("\n").trim() && buf.body.join("\n").trim()) {
    buf.cards = buf.body
    buf.body = []
  }
  const advice = buf.advice
    .join("\n")
    .split("\n")
    .map((line) => line.replace(/^\s*[-*•]\s*/, "").replace(/\*\*/g, "").replace(/__/g, "").trim())
    .filter(Boolean)
  return {
    cards: buf.cards.join("\n").trim(),
    overall: buf.overall.join("\n").trim(),
    advice,
    raw: text,
  }
}

function cleanCardBody(text) {
  return String(text || "")
    .replace(/^\s*[-*•]?\s*\*{0,2}\s*位置[「“"][^」”"]+[」”"]\*{0,2}\s*[:：]?\s*/, "")
    .replace(/^\*{1,2}\s*[:：]\s*/, "")
    .trim()
}

function dedupe(marks) {
  const seen = new Set()
  return marks
    .slice()
    .sort((a, b) => a.at - b.at)
    .filter((mark) => {
      if (seen.has(mark.index)) return false
      seen.add(mark.index)
      return true
    })
}

function sliceMarks(section, marks) {
  const ordered = dedupe(marks)
  if (!ordered.length) return []
  const pieces = ordered.map((mark, i) => {
    const end = i + 1 < ordered.length ? ordered[i + 1].at : section.length
    return { index: mark.index, text: cleanCardBody(section.slice(mark.bodyAt, end)) }
  })
  const preface = section.slice(0, ordered[0].at).trim()
  if (preface && pieces[0]) pieces[0].text = cleanCardBody(`${preface}\n${pieces[0].text}`)
  return pieces.filter((piece) => piece.text)
}

function usable(marks, cards) {
  const count = new Set(marks.map((mark) => mark.index)).size
  if (!count) return false
  if (cards.length < 2) return count === 1
  return count >= 2
}

function collectHeadingMarks(section, cards) {
  const pattern = /^#{2,3}[ \t]+(?:牌[ \t]*)?(\d{1,2})\b[^\n]*$/gm
  const marks = []
  let match = pattern.exec(section)
  while (match) {
    const number = Number(match[1])
    if (number >= 1 && number <= cards.length) {
      marks.push({ index: number - 1, at: match.index, bodyAt: match.index + match[0].length })
    }
    match = pattern.exec(section)
  }
  return marks
}

function collectPositionMarks(section, cards) {
  const pattern = /位置[「“"']([^」”"']+)[」”"']/g
  const marks = []
  let match = pattern.exec(section)
  while (match) {
    const index = cards.findIndex((card) => card.position && card.position === match[1])
    if (index >= 0) {
      let bodyAt = match.index + match[0].length
      while (bodyAt < section.length && (section[bodyAt] === "*" || section[bodyAt] === " " || section[bodyAt] === "\t")) {
        bodyAt += 1
      }
      if (section[bodyAt] === "：" || section[bodyAt] === ":") bodyAt += 1
      const at = section.lastIndexOf("\n", match.index - 1) + 1
      marks.push({ index, at, bodyAt })
    }
    match = pattern.exec(section)
  }
  return marks
}

function collectLineLabels(section, cards) {
  const marks = []
  let offset = 0
  section.split("\n").forEach((line) => {
    const match = line.trim().match(/^(?:[-*•]\s*)?(?:\*\*)?([^*：:\n]{1,20})(?:\*\*)?\s*[:：]/)
    if (match) {
      const label = match[1].trim()
      const index = cards.findIndex((card) => card.position && card.position === label)
      if (index >= 0) {
        const start = line.indexOf(match[0])
        marks.push({ index, at: offset, bodyAt: offset + (start < 0 ? 0 : start) + match[0].length })
      }
    }
    offset += line.length + 1
  })
  return marks
}

function separateCardReading(text) {
  const raw = String(text || "").replace(/\r\n/g, "\n").trim()
  if (!raw) return ""
  const parts = raw.split(/\n\s*\n/).map((part) => part.replace(/\n+/g, "").trim()).filter(Boolean)
  if (parts.length >= 2) return parts.join("\n\n")
  const one = parts[0] || ""
  const end = one.search(/[。！？](?=\S)/)
  if (end < 11) return one
  const lead = one.slice(0, end + 1).trim()
  const rest = one.slice(end + 1).trim()
  if (rest.length < 8) return one
  return `${lead}\n\n${rest}`
}

function splitCardNotes(section, cards) {
  if (!section || !cards || !cards.length) return []
  const headings = collectHeadingMarks(section, cards)
  if (usable(headings, cards)) return sliceMarks(section, headings)
  const positions = collectPositionMarks(section, cards)
  if (usable(positions, cards)) return sliceMarks(section, positions)
  const labels = collectLineLabels(section, cards)
  if (usable(labels, cards)) return sliceMarks(section, labels)
  if (cards.length === 1) {
    const text = section.replace(/^#{2,3}[ \t]+(?:牌[ \t]*)?\d{1,2}\b[^\n]*\n?/gm, "").trim()
    return text ? [{ index: 0, text }] : []
  }
  return []
}

// SSE snapshots contain the completed cards in order, then the overall text.
// The final answer is authoritative, even if the connection missed every preview.
function readingStages(cards, paint, finish) {
  let visible = 0
  let sections = []
  let nextAt = 0
  let timer = null
  let final = null
  let stopped = false

  function drain() {
    if (stopped || timer !== null) return
    if (visible < sections.length) {
      const delay = nextAt - Date.now()
      if (delay > 0) {
        timer = setTimeout(() => { timer = null; drain() }, delay)
        return
      }
      paint(visible, sections[visible])
      visible += 1
      nextAt = Date.now() + 360
      drain()
    } else if (final) {
      stopped = true
      finish(final)
    }
  }

  return {
    update(snapshot) {
      if (stopped || final || snapshot.length <= sections.length) return
      sections = snapshot
      drain()
    },
    complete(result) {
      if (stopped) return
      const parsed = parseReading(result.content)
      const notes = splitCardNotes(parsed.cards, cards)
      if (!parsed.overall || notes.length !== cards.length) {
        // A care reply has no cards. Put it directly in the summary slot.
        clearTimeout(timer)
        stopped = true
        for (let i = 0; i < Math.min(visible, cards.length); i++) paint(i, "")
        paint(cards.length, parsed.raw)
        finish(result)
        return
      }
      // Numbered sections can arrive out of order. Match the slots used by the card faces.
      notes.sort((a, b) => a.index - b.index)
      const approved = [...notes.map((note) => note.text), parsed.overall, parsed.advice.join("\n\n")].filter(Boolean)
      // A validated rewrite can change earlier blocks. Patch them in place,
      // without replaying their animations or resetting the reader's folds.
      for (let i = 0; i < visible; i++) {
        if (sections[i] !== approved[i]) paint(i, approved[i] || "")
      }
      sections = approved
      final = result
      drain()
    },
    stop() {
      stopped = true
      clearTimeout(timer)
    },
  }
}

export { parseReading, splitCardNotes, separateCardReading, readingStages }
export default {  parseReading, splitCardNotes, separateCardReading, readingStages  }
