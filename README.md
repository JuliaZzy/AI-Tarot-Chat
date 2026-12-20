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

牌局、解读和记忆写在 PostgreSQL（`127.0.0.1:5433`，库名 `tarot`，账号 `tarot` / `tarot`）。本机如果已经有 PostgreSQL 占着 5432，Compose 会把容器映射到 5433。进行中的洗牌牌序加密后放在返回给前端的 token 里，服务端不保存牌局状态。限流和会话摘要仍缓存在 Redis（`127.0.0.1:6379`）。配置见 `.env.example`。

## 后端在做什么

- 抽牌、切牌、选牌和校验是普通服务，不进图。
- `Reading Graph`：加载记忆、危机分流、拼 prompt、流式解读、落库。
- `Memory Graph`：会话空闲超过 30 分钟，或主动关闭会话时，整理长期摘要和用户画像。
- `Recommend Graph`：理解问题、必要时用 `interrupt` 追问一次、检索牌阵。
- 模型调用会带上 Langfuse 的 LangChain callback。没填密钥时不会向外发送。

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
| GET / DELETE | `/memory`、`/memory/facts/{id}` | 查看或删除记忆 |

微信云托管需要连接自己电脑上的数据库时，参见 [本机数据库加密隧道部署说明](docs/home-database-tunnel.md)。

### 解读和追问的流式连接

小程序通过 `POST /client-jobs` 创建一次任务，再用带登录凭证的 `GET /client-jobs/{job_id}/events` 接收 SSE。首次解读推送完成结果，追问会额外推送生成中的正文。断线时订阅原任务，后端从 Redis 恢复最新进度。牌阵推荐继续使用已有的任务查询接口。

云托管环境先部署包含上述接口的后端，再发布小程序。确认 `miniprogram/config.js` 的 `streamBaseUrl` 指向同一个后端，并在微信公众平台将该 HTTPS 地址加入 **request 合法域名**。创建任务仍走 `wx.cloud.callContainer`，SSE 走 `wx.request` 的分块回调。请确保代理允许 `Authorization` 请求头、关闭响应缓冲并允许长连接。局域网调试使用 `baseUrl`。

Web、抖音小程序与 Android 共用现有手机 UI，工程在 `clients/`，启动、构建和真机测试见 [多端适配说明](docs/multi-platform.md)。

## Langfuse

代码已经接好。要看到每次节点的输入、输出和耗时，启动自托管界面：

```bash
docker compose --profile observe up -d
```

然后在 `.env` 里设置 `LANGFUSE_ENABLED=true`，公钥和密钥使用 `pk-lf-tarot-dev` / `sk-lf-tarot-dev`，`LANGFUSE_HOST=http://127.0.0.1:3000`。界面账号是 `dev@localhost` / `tarot-dev-password`。这些都是本机开发用的默认值。

牌阵推荐由模型阅读目录后选择。

解读只供娱乐和自我反思，不替代医疗、法律或财务建议。
