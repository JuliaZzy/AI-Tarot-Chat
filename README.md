# Tarot

本地塔罗解读。抽牌由程序完成，解读、追问、记忆整理和牌阵推荐走 LangGraph，调用链可以接到自托管 Langfuse。

## 启动

先启动 PostgreSQL 和 Redis。模型走百炼的 OpenAI 兼容接口，在 `.env` 里填写 `LLM_API_KEY`。解牌、追问和长期记忆用 `qwen3.7-plus`，意图、选牌阵和短摘要用 `qwen3.8-flash`，模糊风险分类用 `qwen3.7-flash`。在项目目录运行：

```bash
npm run dev
```

在 Mac 上，这条命令启动本机 PostgreSQL 和 Redis，安装依赖，然后把接口开在 `0.0.0.0:8000`。它不启动 Tailscale，也不下载隧道镜像。Ctrl+C 只停接口，数据库继续运行。

Windows 主机上的数据库和隧道单独启动：

```powershell
npm run db
```

这条命令只在 Windows 上执行，会启动 PostgreSQL、Redis 和 `db-tunnel`。云托管连的是这台主机。Mac 上执行会直接退出。Windows 上的 `npm run dev` 只启动接口，数据库要先用 `npm run db` 开好。

产品界面是微信小程序，用微信开发者工具打开本项目目录；开发时在「详情 → 本地设置」勾选不校验合法域名。接口地址写在 `miniprogram/config.js`。小程序启动时 `wx.login`，后端用 `WECHAT_APP_ID` / `WECHAT_APP_SECRET` 换成 openid 并签发 JWT。AppSecret 写在 `.env`，不要放进小程序。

牌局、解读和记忆写在 PostgreSQL（`127.0.0.1:5433`，库名 `tarot`，账号 `tarot` / `tarot`）。本机如果已经有 PostgreSQL 占着 5432，Compose 会把容器映射到 5433。进行中的牌序加密后放在前端持有的 token 里。抽完最后一张牌后，后端将校验过的牌面按账号和牌局缓存到 Redis（`127.0.0.1:6379`），同时在后台写入 PostgreSQL。解读可以直接读取缓存。保存解读时再次核对牌局，必要时补写。缓存未命中时仍从 PostgreSQL 读取。配置见 `.env.example`。

## 后端在做什么

- 抽牌、切牌、选牌和校验是普通服务，不进图。
- `Reading Graph`：加载记忆、危机分流、拼 prompt、流式解读、落库。
- `Memory Graph`：会话空闲超过 30 分钟，或主动关闭会话时，整理长期摘要和用户画像。
- `Recommend Graph`：每轮一次结构化调用，返回意图、静心短句和推荐牌阵，必要时用 `interrupt` 追问一次。
- 模型调用会带上 Langfuse 的 LangChain callback。没填密钥时不会向外发送。
- 每个进程的模型并发上限由 `LLM_MAX_CONCURRENCY` 控制，默认 8。后台摘要和记忆整理合计最多使用上限的四分之一（向下取整，至少 1 路）。前台可以使用全部空闲名额。

常用接口：

| 方法 | 路径 | 作用 |
|---|---|---|
| POST | `/auth/wechat` | 用 `wx.login` 的 `code` 登录，返回 `access_token` |
| GET | `/cards?q=&group=` | 牌库。`q` 模糊匹配牌名、别名、编号和罗马数字；`group` 为 `major`、`wands`、`cups`、`swords`、`pentacles` |
| POST | `/draws`、`/draws/{id}/shuffle`、`/cut`、`/pick` | 线上抽牌。创建后带回加密 `token`，洗牌、切牌、抽取都带着它。`pick` 可以一次提交全部数字，也可以每次提交一个数字，逐张揭晓 |
| POST | `/draws/manual` | 线下选牌，每张牌带 `position`、`card_id` 和 `orientation`（`upright` / `reversed`） |
| POST | `/readings` | 整段解读 |
| POST | `/sessions/{id}/readings` | 流式解读，SSE 事件为 `meta`、`token`、`done`、`error`。`stream: false` 时返回整段 JSON |
| POST | `/sessions/{id}/followups` | 追问。默认 SSE；`stream: false` 时返回整段 JSON |
| GET | `/history/draws/{id}` | 一条抽牌和它最近一次解读 |
| POST | `/spreads/recommend` | 推荐牌阵，模糊时返回 `need_clarification` |
| POST | `/spreads/focus` | 自选牌阵时仅为超过 25 字的问题生成静心短句 |
| GET / DELETE | `/memory`、`/memory/facts/{id}` | 查看或删除记忆 |

微信云托管需要连接自己电脑上的数据库时，参见 [本机数据库加密隧道部署说明](docs/home-database-tunnel.md)。

### 解读和追问的流式连接

首次解读进入解析页后通过 `POST /client-jobs` 提交一次 `staged: true` 任务，线上使用 `reading`，线下使用 `manual_reading` 在同一个后台任务里建局并解读。两种订阅方式共用同一个任务和登录凭证。后端在 `sections` 中按生成顺序推送完整的单牌正文，最后推送整体解读，每次包含此前通过校验的所有段落。页面预留「综合星象指引」标题栏，逐张展示默认折叠的单牌。整体解读完成时，若用户已展开过单牌或向下滚动过，标题栏只更新为「已完成」，由用户点击展开。其他情况自动展开，打开已完成的旧录时也默认展开。解读与追问的新内容均不触发页面滚动。`done` 带回已保存的全文和建议。

追问通常只调用一次模型。每次换行后，后台通过 `partial` 推送累计的完整段落。首稿通过校验后，末段可在保存期间显示，只有收到 `done` 才确认保存成功。预览推送较慢时，后台会合并等待发送的段落。SSE 追问连接连续 20 秒没有收到数据或心跳时，客户端会重新订阅原任务，沿用原有的总等待时限。多段同时到达时，前端按至少 420 毫秒的间隔逐段渐显。

退出页面只断开订阅，已受理的任务在服务进程内继续生成并保存。打开旧录时，已有解读直接从数据库展示。尚未保存时，历史详情核对当前账号的活动任务快照与 `draw_id`，匹配才返回 `job_id`。客户端据此续订原任务，从 Redis 恢复最新进度。未完成的详情不写入本地缓存。

牌阵推荐与补充回答也通过任务订阅接收完整结果。日志中 `transport` 区分 `poll` 与 `sse`，等待时间分别记为 `poll_ms` 与 `sse_ms`。按客户端 `[tarot:recommend]` 的 `job_id` 查服务端日志，可看到任务受理、用户查询、安全检查、意图识别与选阵的合并耗时（`choose_finished`）和结果写入耗时。`structured_call` 的 `queue_ms` 和 `model_ms` 分别记录排队和模型调用时间，已计入各自阶段的耗时。`recommend_finished` 和客户端 `[tarot:recommend-ready]` 通过 `rec_id` 关联，后者记录本次提交到牌阵页首次显示的总耗时。

称呼和标题空格会自动修正。原画短语未逐字出现只记日志。缺段、牌数或顺序错误、出现示例牌、提到未抽到的牌或命中未获支持的敏感词时，后端最多重写一次。重写期间不推送第二稿，校验通过后在原位置更新，仍未通过则任务失败，不写入解读和对话记忆。

同一账号每次只能有一个进行中的任务。微信端每次提交生成一个 `request_id`，网络超时重试沿用原值。只要 Redis 里还有对应任务，后端就会返回原来的 `job_id`，不会再次调用模型。完成结果保留 10 分钟。

### 微信云托管长轮询与 SSE

先部署包含 `/wait` 的后端，再上传微信小程序体验版。旧版 SSE 和立即返回当前状态的 `GET /client-jobs/{job_id}` 仍可使用。

- 微信云托管默认在 `miniprogram/config.js` 使用 `transport: "cloud"`、`cloudJobTransport: "poll"`。提交和订阅都走 `wx.cloud.callContainer`，无需将云托管默认公网域名加入微信服务器域名。音乐也通过内部调用按 512 KiB 分段下载，完整接收后才缓存。
- 长轮询调用 `GET /client-jobs/{job_id}/wait?after=0`。服务端订阅任务状态，遇到更高的 `revision`、完成或失败立即返回。8 秒内没有变化就返回当前进度，客户端携带已收到的最新版本号继续等待。日志可按 `job_id` 对照 `job_accepted`、`job_wait_snapshot`、`job_finished`。退出页面会停止续接，迟到的响应会被忽略。
- 微信局域网模式、Web 和抖音继续通过 `GET /client-jobs/{job_id}/events` 接收 SSE。微信云托管若需切回 SSE，先将已配置为 request 合法域名的 HTTPS 地址填入 `streamBaseUrl`，再将 `cloudJobTransport` 改为 `"sse"`。代理需允许 `Authorization` 请求头、关闭响应缓冲并允许长连接。

Web、抖音小程序与 Android 共用现有手机 UI，工程在 `clients/`，启动、构建和真机测试见 [多端适配说明](docs/multi-platform.md)。

## Langfuse

代码已经接好。要看到每次节点的输入、输出和耗时，启动自托管界面：

```bash
docker compose --profile observe up -d
```

然后在 `.env` 里设置 `LANGFUSE_ENABLED=true`，公钥和密钥使用 `pk-lf-tarot-dev` / `sk-lf-tarot-dev`，`LANGFUSE_HOST=http://127.0.0.1:3000`。界面账号是 `dev@localhost` / `tarot-dev-password`。这些都是本机开发用的默认值。

牌阵推荐由模型阅读目录后选择。

解读只供娱乐和自我反思，不替代医疗、法律或财务建议。
