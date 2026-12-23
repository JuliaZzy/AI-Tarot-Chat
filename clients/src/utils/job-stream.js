// Only a newline closes a paragraph in a preview. The validated final result
// also closes the last paragraph, even if no previews reached the client.
function paragraphDisplay(onEvent) {
  let paragraphs = []
  let visible = 0
  let revision = 0
  let revising = false
  let nextAt = 0
  let timer = null
  let finish = null

  function stop() {
    clearTimeout(timer)
    timer = null
  }

  function drain() {
    if (timer !== null) return
    if (visible === paragraphs.length) {
      if (finish) finish()
      return
    }
    const delay = nextAt - Date.now()
    if (delay > 0) {
      timer = setTimeout(() => { timer = null; drain() }, delay)
      return
    }
    visible += 1
    onEvent({ type: "text", text: paragraphs.slice(0, visible).join("\n\n") })
    nextAt = Date.now() + 420
    drain()
  }

  function split(text) {
    return text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  }

  function matchesVisible(next) {
    return paragraphs.slice(0, visible).every((p, i) => p === next[i])
  }

  function update(state) {
    if (revising || (state.revision && state.revision <= revision)) return
    revision = state.revision || revision
    const text = state.partial || ""
    const closed = split(text.slice(0, text.lastIndexOf("\n") + 1))
    if (state.reset > 0 || !matchesVisible(closed)) {
      revising = true
      stop()
      return
    }
    if (closed.length <= paragraphs.length) return
    paragraphs = closed
    drain()
  }

  function complete(text, resolve) {
    stop()
    const approved = split(text)
    // A rewritten answer replaces visible text in place on the page. Never
    // clear the bubble or animate an already visible paragraph a second time.
    if (!matchesVisible(approved)) return resolve()
    paragraphs = approved
    finish = resolve
    drain()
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

function streamJob(created, connect, refresh, onEvent, onSections, operation, waitForState) {
  const display = onEvent ? paragraphDisplay(onEvent) : null
  const recommending = operation === "recommend" || operation === "resume"
  const started = Date.now()
  let cancel
  const done = new Promise((resolve, reject) => {
    let jobId
    let acceptedAt
    let firstStateAt
    let stopped = false
    let attempt = 0
    let retries = 0
    let refreshed = false
    let abort
    let timeout
    let retryTimer
    let idleTimer
    let sectionRevision = 0
    let after = 0

    function logTiming(status) {
      if (!recommending) return
      const now = Date.now()
      console.info("[tarot:recommend]", {
        operation, job_id: jobId, status,
        submit_ms: (acceptedAt == null ? now : acceptedAt) - started,
        first_state_ms: firstStateAt == null ? null : firstStateAt - acceptedAt,
        transport: waitForState ? "poll" : "sse",
        [waitForState ? "poll_ms" : "sse_ms"]: acceptedAt == null ? null : now - acceptedAt,
        elapsed_ms: now - started,
      })
    }

    function disconnect() {
      attempt += 1
      if (abort) abort()
      abort = null
      clearTimeout(retryTimer)
      clearTimeout(idleTimer)
    }

    function fail(error) {
      if (stopped) return
      stopped = true
      disconnect()
      clearTimeout(timeout)
      if (display) display.stop()
      logTiming("error")
      reject(error)
    }
    cancel = () => fail(new Error("已取消"))

    function open() {
      if (stopped) return
      const current = ++attempt
      // The server pings every 8s. Recover a silent connection even if the
      // platform never signals close. Keep the original job and deadline.
      function watchConnection() {
        if (!display) return
        clearTimeout(idleTimer)
        idleTimer = setTimeout(() => {
          if (current !== attempt) return
          disconnect()
          open()
        }, 20000)
      }
      function receive(state) {
        if (current !== attempt) return
        if (firstStateAt == null) firstStateAt = Date.now()
        if (state.status === "error") {
          const error = new Error(state.detail || "请求失败，请重试")
          error.code = state.code
          fail(error)
        } else if (state.status === "done") {
          disconnect()
          clearTimeout(timeout)
          const finish = () => {
            stopped = true
            logTiming((state.result && state.result.status) || "done")
            resolve(state.result)
          }
          if (!display) finish()
          else if (state.result && state.result.content) display.complete(state.result.content, finish)
          else fail(new Error("没有收到完整解读，请稍后查看历史记录"))
        } else if (onSections && Array.isArray(state.sections) && state.revision > sectionRevision) {
          sectionRevision = state.revision
          onSections(state.sections)
        } else if (display) display.update(state)
      }
      const parse = waitForState ? null : stateParser(receive)
      const handlers = {
        chunk(data) {
          if (current !== attempt) return
          watchConnection()
          try { parse(data) } catch (error) {
            fail(new Error(recommending ? "推荐数据格式异常，请重试" : "解读数据格式异常，请稍后查看历史记录"))
          }
        },
        close(status) {
          if (current !== attempt) return
          disconnect()
          if (status === 401 && !refreshed) {
            refreshed = true
            refresh().then(open, fail)
          } else if ((!status || status === 200 || status >= 500) && retries < 3) {
            // Reattach only after a disconnect. Never resubmit the LLM job.
            retryTimer = setTimeout(open, 500 * 2 ** retries++)
          } else if (waitForState && status === 404) {
            fail(new Error("请求不存在或已过期"))
          } else if (waitForState && status === 403) {
            fail(new Error("云托管拒绝访问，请检查服务权限"))
          } else if (recommending) {
            fail(new Error(status === 403 ? "无法连接推荐服务，请检查合法域名配置" : "推荐连接已中断，请重试"))
          } else {
            fail(new Error(status === 403 ? "无法连接解读服务，请检查合法域名配置" : "连接已中断，请稍后查看历史记录"))
          }
        },
      }
      async function poll() {
        while (current === attempt) {
          const sent = Date.now()
          let res
          try {
            res = await waitForState(jobId, after)
          } catch (error) {
            handlers.close(0)
            return
          }
          // A cloud call may complete after page exit, login refresh or timeout.
          if (current !== attempt) return
          if (res.statusCode !== 200) {
            handlers.close(res.statusCode)
            return
          }
          const state = res.data
          if (!state || !["pending", "done", "error"].includes(state.status)) {
            fail(new Error("任务数据格式异常，请重试"))
            return
          }
          retries = 0
          if (state.status === "pending") {
            const revision = state.revision || 0
            if (revision <= after) {
              // Avoid a tight loop if a gateway replays an unchanged snapshot.
              if (Date.now() - sent < 250) await new Promise(resolve => setTimeout(resolve, 250))
              continue
            }
            after = revision
          }
          receive(state)
        }
      }
      if (waitForState) {
        poll().catch(fail)
        return
      }
      try {
        watchConnection()
        const stop = connect("/client-jobs/" + jobId + "/events", handlers)
        if (current === attempt) abort = stop
        else if (stop) stop()
      } catch (error) { fail(error) }
    }

    created.then((job) => {
      if (stopped) return
      jobId = job.job_id
      acceptedAt = Date.now()
      if (!jobId) return fail(new Error("没有收到任务编号"))
      const message = recommending ? "等待推荐超时，请重试" : "等待结果超时，请稍后查看历史记录"
      timeout = setTimeout(() => fail(new Error(message)), 230000)
      open()
    }, fail)
  })
  return { done, cancel: () => cancel() }
}

export { streamJob, chunkedRequest }
export default {  streamJob, chunkedRequest  }
