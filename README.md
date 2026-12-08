# Tarot

本地塔罗解读。抽牌由程序完成，解读、追问、记忆整理和牌阵推荐走 LangGraph，调用链可以接到自托管 Langfuse。

## 启动

先启动 PostgreSQL 和 Redis，再启动 Ollama，并确认已经安装 `qwen2.5:3b`。模型调用走本机地址，不使用系统代理。在项目目录运行：

```bash
docker compose up -d postgres redis
uv sync
uv run uvicorn app.main:app --host 127.0.0.1 --port 8000
```

接口在 http://127.0.0.1:8000 。产品界面是微信小程序，用微信开发者工具打开本项目目录；开发时在「详情 → 本地设置」勾选不校验合法域名。接口地址写在 `miniprogram/config.js`。小程序启动时 `wx.login`，后端用 `WECHAT_APP_ID` / `WECHAT_APP_SECRET` 换成 openid 并签发 JWT。AppSecret 写在 `.env`，不要放进小程序。

牌局、解读和记忆写在 PostgreSQL（`127.0.0.1:5433`，库名 `tarot`，账号 `tarot` / `tarot`）。本机如果已经有 PostgreSQL 占着 5432，Compose 会把容器映射到 5433。进行中的洗牌、限流和会话摘要缓存在 Redis（`127.0.0.1:6379`）。配置见 `.env.example`。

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
| POST | `/draws`、`/draws/{id}/shuffle`、`/cut`、`/pick` | 线上抽牌。`pick` 可以一次提交全部数字，也可以洗牌后每次提交一个数字，逐张揭晓 |
| POST | `/draws/manual` | 线下选牌，每张牌带 `position`、`card_id` 和 `orientation`（`upright` / `reversed`） |
| POST | `/readings` | 整段解读 |
| POST | `/sessions/{id}/readings` | 流式解读，SSE 事件为 `meta`、`token`、`done`、`error`。`stream: false` 时返回整段 JSON |
| POST | `/sessions/{id}/followups` | 追问。默认 SSE；`stream: false` 时返回整段 JSON |
| GET | `/history/draws/{id}` | 一条抽牌和它最近一次解读 |
| POST | `/spreads/recommend` | 推荐牌阵，模糊时返回 `need_clarification` |
| GET / DELETE | `/memory`、`/memory/facts/{id}` | 查看或删除记忆 |

## Langfuse

代码已经接好。要看到每次节点的输入、输出和耗时，启动自托管界面：

```bash
docker compose --profile observe up -d
```

然后在 `.env` 里设置 `LANGFUSE_ENABLED=true`，公钥和密钥使用 `pk-lf-tarot-dev` / `sk-lf-tarot-dev`，`LANGFUSE_HOST=http://127.0.0.1:3000`。界面账号是 `dev@localhost` / `tarot-dev-password`。这些都是本机开发用的默认值。

牌阵向量用 Ollama 里的 `bge-m3`。模型不在时，推荐会退回关键词匹配。

解读只供娱乐和自我反思，不替代医疗、法律或财务建议。
