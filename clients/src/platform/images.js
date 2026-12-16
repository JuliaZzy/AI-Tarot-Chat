// Browsers and Android WebViews cache remote images themselves. Do not call the
// WeChat filesystem API on these platforms. Douyin's image component also takes URLs.
export const cached = (url) => String(url || '').trim()
export const localize = (url) => Promise.resolve(cached(url))
