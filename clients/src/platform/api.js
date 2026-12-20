import { baseUrl } from './config'
import dialog from '../utils/dialog'
import { streamJob, chunkedRequest } from '../utils/job-stream'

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
  const created = request('POST', '/client-jobs', { operation, resource_id, payload })
  if (operation === 'reading' || operation === 'followup') {
    return streamJob(created, connectEvents, refreshSession).done
  }
  const job = await created
  const deadline = Date.now() + 230000
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 1000))
    const state = await request('GET', `/client-jobs/${job.job_id}`)
    if (state.status === 'done') return state.result
    if (state.status === 'error') throw new Error(state.detail || '请求失败，请重试')
  }
  throw new Error('等待结果超时，请稍后查看历史记录')
}

function connectEvents(path, handlers) {
  const url = baseUrl + path
  const header = {
    Accept: 'text/event-stream',
    Authorization: 'Bearer ' + uni.getStorageSync(tokenKey),
  }
  // #ifdef H5
  const controller = new AbortController()
  fetch(url, { headers: header, signal: controller.signal }).then(async (response) => {
    if (response.status === 200) {
      if (response.body?.getReader) {
        const reader = response.body.getReader()
        while (!controller.signal.aborted) {
          const { done, value } = await reader.read()
          if (done) break
          handlers.chunk(value)
        }
      } else {
        handlers.chunk(await response.text())
      }
    }
    handlers.close(response.status)
  }).catch(() => handlers.close(0))
  return () => controller.abort()
  // #endif
  // #ifdef MP-TOUTIAO
  return chunkedRequest((options) => uni.request(options), url, header, handlers)
  // #endif
}

function refreshSession() {
  uni.removeStorageSync(tokenKey)
  return login()
}

function followStream(sessionId, payload, onEvent) {
  const created = request('POST', '/client-jobs', {
    operation: 'followup',
    resource_id: sessionId,
    payload: payload || {},
  })
  return streamJob(created, connectEvents, refreshSession, onEvent)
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
