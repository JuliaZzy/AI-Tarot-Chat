import api from "./api"

function storageKey(name, scoped) {
  if (!scoped) return `cache:${name}`
  const token = String(uni.getStorageSync("access_token") || "")
  return `cache:${name}:${token.slice(-16)}`
}

function savedOf(name, scoped) {
  const saved = uni.getStorageSync(storageKey(name, scoped))
  if (!saved || typeof saved !== "object" || !Object.prototype.hasOwnProperty.call(saved, "body")) return null
  return saved
}

function peek(name, scoped) {
  const saved = savedOf(name, scoped)
  return saved ? saved.body : null
}

function remember(name, scoped, revision, body) {
  try {
    uni.setStorageSync(storageKey(name, scoped), { revision, body })
  } catch (error) {
    // A full local store still leaves this visit on screen.
  }
}

async function revalidate(name, options) {
  const scoped = !!(options && options.scoped)
  const force = !!(options && options.force)
  const cached = savedOf(name, scoped)
  let revision = ""
  try {
    const stamp = await api.get(options.stamp)
    revision = options.revision ? options.revision(stamp) : ((stamp && stamp.revision) || "")
  } catch (error) {
    if (cached && !force) return { body: cached.body, revision: cached.revision || "", fresh: false }
    throw error
  }
  if (!force && cached && revision && cached.revision === revision) {
    return { body: cached.body, revision, fresh: false }
  }
  const body = await options.load()
  if (revision) remember(name, scoped, revision, body)
  return { body, revision, fresh: true }
}

export { peek, revalidate }
export default {  peek, revalidate  }
