import { baseUrl } from './config'
import dialog from '../utils/dialog'

let loginTask = null
let provider = 'guest'
// #ifdef MP-TOUTIAO
provider = 'douyin'
// #endif
const tokenKey = `arcana_${provider}_token`
const guestKey = 'arcana_guest_resume'

function messageOf(data) {
  if (typeof data?.detail === 'string') return data.detail
  if (Array.isArray(data?.detail)) return data.detail.map((item) => item.msg).join('；')
  return '请求失败，请重试'
}

function transport(method, path, data, token) {
  return new Promise((resolve, reject) => {
    uni.request({
      url: baseUrl + path, method, data, timeout: 60000,
      header: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      success: resolve,
      fail: () => reject(new Error('无法连接服务器，请检查后端是否启动、接口地址是否可由手机访问。')),
    })
  })
}

export function login() {
  if (loginTask) return loginTask
  loginTask = (async () => {
    let body = { resume_key: uni.getStorageSync(guestKey) || null }
    if (provider === 'douyin') {
      const result = await new Promise((resolve, reject) => uni.login({ provider: 'toutiao', success: resolve, fail: reject }))
      if (!result.code) throw new Error('请先登录抖音后重试')
      body = { code: result.code }
    }
    const response = await transport('POST', `/auth/${provider}`, body)
    if (response.statusCode !== 200 || !response.data?.access_token) throw new Error(messageOf(response.data))
    if (response.data.resume_key) uni.setStorageSync(guestKey, response.data.resume_key)
    uni.setStorageSync(tokenKey, response.data.access_token)
    return response.data.access_token
  })().finally(() => { loginTask = null })
  return loginTask
}

async function request(method, path, data) {
  let token = uni.getStorageSync(tokenKey) || await login()
  let result = await transport(method, path, data, token)
  if (result.statusCode === 401) {
    uni.removeStorageSync(tokenKey)
    token = await login()
    result = await transport(method, path, data, token)
  }
  if (result.statusCode < 200 || result.statusCode >= 300) throw new Error(messageOf(result.data))
  return result.data
}

async function post(path, payload = {}) {
  let operation = ''
  let resource_id = null
  if (path === '/spreads/recommend') operation = 'recommend'
  else if (path === '/readings') operation = 'reading'
  else {
    const resume = path.match(/^\/spreads\/recommend\/([^/]+)\/resume$/)
    const follow = path.match(/^\/sessions\/([^/]+)\/followups$/)
    if (resume) { operation = 'resume'; resource_id = resume[1] }
    if (follow) { operation = 'followup'; resource_id = follow[1] }
  }
  if (!operation) return request('POST', path, payload)
  const job = await request('POST', '/client-jobs', { operation, resource_id, payload })
  const deadline = Date.now() + 230000
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 1000))
    const state = await request('GET', `/client-jobs/${job.job_id}`)
    if (state.status === 'done') return state.result
    if (state.status === 'error') throw new Error(state.detail || '请求失败，请重试')
  }
  throw new Error('等待结果超时，请稍后查看历史记录')
}

function followStream(sessionId, payload, onEvent) {
  let stopped = false
  const done = (async () => {
    const created = await request('POST', '/client-jobs', {
      operation: 'followup',
      resource_id: sessionId,
      payload: payload || {},
    })
    let seen = ''
    let resets = 0
    const deadline = Date.now() + 230000
    while (!stopped && Date.now() < deadline) {
      const state = await request('GET', `/client-jobs/${created.job_id}`)
      if (stopped) throw new Error('已取消')
      const reset = state.reset || 0
      if (reset !== resets) {
        resets = reset
        seen = ''
        onEvent({ type: 'text', text: '' })
      }
      const text = state.status === 'done'
        ? (state.result?.content || '')
        : (state.partial || '')
      if (text !== seen) {
        seen = text
        onEvent({ type: 'text', text })
      }
      if (state.status === 'done') return state.result
      if (state.status === 'error') throw new Error(state.detail || '请求失败，请重试')
      await new Promise((resolve) => setTimeout(resolve, 300))
    }
    if (stopped) throw new Error('已取消')
    throw new Error('等待结果超时，请稍后查看历史记录')
  })()
  return {
    done,
    cancel() { stopped = true },
  }
}

export function fail(message) {
  const text = message || '出错了'
  if (text.length > 18) dialog.present({ title: '提示', content: text })
  else uni.showToast({ title: text, icon: 'none', duration: 2500 })
}

export function media(path) {
  if (!path) return ''
  if (/^https?:\/\//.test(path)) return path
  const url = baseUrl + (path.startsWith('/') ? path : '/' + path)
  // #ifdef H5
  // uni-image resolves root paths relative to the H5 deployment base (/web).
  // Give it an absolute URL so API media remains at /decks, not /web/decks.
  if (typeof window !== 'undefined') return new URL(url, window.location.origin).href
  // #endif
  return url
}

export default { baseUrl, login, fail, media, followStream,
  get: (url, data) => request('GET', url, data),
  post,
}
