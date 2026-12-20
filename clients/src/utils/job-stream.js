// The server sends complete, versioned snapshots. Only the display clock
// controls how much of the current answer is visible.
function typewriter(onEvent) {
  let target = ""
  let shown = ""
  let timer = null
  let finish = null
  let revising = false
  let revision = 0

  function tick() {
    timer = null
    if (shown === target) return
    // Advance one Unicode code point without splitting surrogate pairs.
    const next = target.codePointAt(shown.length)
    shown += String.fromCodePoint(next)
    onEvent({ type: "text", text: shown })
    if (shown === target) {
      if (finish) finish()
      return
    }
    const left = target.length - shown.length
    const delay = left > 60 ? 16 : left > 20 ? 25 : finish ? 30 : left > 6 ? 40 : 65
    timer = setTimeout(tick, delay)
  }

  function stop() {
    clearTimeout(timer)
    timer = null
  }

  function update(state) {
    if (state.revision && state.revision <= revision) return
    revision = state.revision || revision
    if (revising) return
    const text = state.partial
    if (state.reset > 0 || (text && !text.startsWith(shown))) {
      // A real rewrite invalidates queued characters. Keep the bubble intact
      // until the server has a final answer to swap in, without replaying it.
      revising = true
      stop()
      return
    }
    if (!text || text === target) return
    target = text
    if (timer === null) timer = setTimeout(tick, shown ? 40 : 150)
  }

  function complete(text, resolve) {
    stop()
    if (!text.startsWith(shown)) {
      // The final result is rendered atomically by the page.
      resolve()
      return
    }
    target = text
    finish = resolve
    if (target === shown) resolve()
    else timer = setTimeout(tick, 16)
  }

  return { update, complete, stop }
}

function stateParser(receive) {
  let buffer = ""
  const decoder = typeof TextDecoder === "function" ? new TextDecoder("utf-8") : null
  return (chunk) => {
    if (!chunk) return
    // The SSE endpoint JSON-escapes non-ASCII characters. This works even
    // when WeChat has no TextDecoder and a packet splits a Unicode escape.
    if (typeof chunk === "string") buffer += chunk
    else if (decoder) buffer += decoder.decode(chunk, { stream: true })
    else {
      const bytes = new Uint8Array(chunk)
      for (let i = 0; i < bytes.length; i += 4096) {
        buffer += String.fromCharCode(...bytes.subarray(i, i + 4096))
      }
    }
    const frames = buffer.split(/\r?\n\r?\n/)
    buffer = frames.pop()
    for (const frame of frames) {
      const data = frame.split(/\r?\n/).filter((line) => line.startsWith("data:"))
      if (data.length) receive(JSON.parse(data.map((line) => line.slice(5)).join("\n")))
    }
  }
}

// uni.request and uni.request both expose the underlying task with callbacks.
// A runtime without chunk callbacks can still deliver the whole SSE response.
function chunkedRequest(request, url, header, handlers) {
  let received = false
  const task = request({
    url, method: "GET", header, enableChunked: true, responseType: "arraybuffer",
    timeout: 230000,
    success(res) {
      if (res.statusCode === 200 && !received) handlers.chunk(res.data)
      handlers.close(res.statusCode)
    },
    fail(error) {
      const unlisted = /url not in domain list|不在合法域名/.test(error.errMsg || "")
      handlers.close(unlisted ? 403 : 0)
    },
  })
  if (task && task.onChunkReceived) {
    task.onChunkReceived(({ data }) => {
      received = true
      handlers.chunk(data)
    })
  }
  return () => { if (task && task.abort) task.abort() }
}

function streamJob(created, connect, refresh, onEvent) {
  const writer = onEvent ? typewriter(onEvent) : null
  let cancel
  const done = new Promise((resolve, reject) => {
    let stopped = false
    let attempt = 0
    let retries = 0
    let refreshed = false
    let abort
    let timeout
    let retryTimer

    function disconnect() {
      attempt += 1
      if (abort) abort()
      abort = null
      clearTimeout(retryTimer)
    }

    function fail(error) {
      if (stopped) return
      stopped = true
      disconnect()
      clearTimeout(timeout)
      if (writer) writer.stop()
      reject(error)
    }
    cancel = () => fail(new Error("已取消"))

    function open(jobId) {
      if (stopped) return
      const current = ++attempt
      const parse = stateParser((state) => {
        if (current !== attempt) return
        if (state.status === "error") {
          fail(new Error(state.detail || "请求失败，请重试"))
        } else if (state.status === "done") {
          disconnect()
          clearTimeout(timeout)
          const finish = () => {
            stopped = true
            resolve(state.result)
          }
          if (!writer) finish()
          else if (state.result && state.result.content) writer.complete(state.result.content, finish)
          else fail(new Error("没有收到完整解读，请稍后查看历史记录"))
        } else if (writer) writer.update(state)
      })
      const handlers = {
        chunk(data) {
          if (current !== attempt) return
          try { parse(data) } catch (error) { fail(new Error("解读数据格式异常，请稍后查看历史记录")) }
        },
        close(status) {
          if (current !== attempt) return
          disconnect()
          if (status === 401 && !refreshed) {
            refreshed = true
            refresh().then(() => open(jobId), fail)
          } else if ((!status || status === 200 || status >= 500) && retries < 3) {
            // Reattach only after a disconnect. Never resubmit the LLM job.
            retryTimer = setTimeout(() => open(jobId), 500 * 2 ** retries++)
          } else {
            fail(new Error(status === 403 ? "无法连接解读服务，请检查合法域名配置" : "连接已中断，请稍后查看历史记录"))
          }
        },
      }
      try {
        const stop = connect("/client-jobs/" + jobId + "/events", handlers)
        if (current === attempt) abort = stop
        else if (stop) stop()
      } catch (error) { fail(error) }
    }

    created.then(({ job_id }) => {
      if (stopped) return
      if (!job_id) return fail(new Error("没有收到解读任务编号"))
      timeout = setTimeout(() => fail(new Error("等待结果超时，请稍后查看历史记录")), 230000)
      open(job_id)
    }, fail)
  })
  return { done, cancel: () => cancel() }
}

export { streamJob, chunkedRequest }
export default {  streamJob, chunkedRequest  }
