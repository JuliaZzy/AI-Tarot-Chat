# 微信云托管连接本机 PostgreSQL / Redis

方案：电脑上的 Docker 运行 PG、Redis 和 Tailscale 数据库连接器；云托管镜像内运行 Tailscale 用户态客户端，通过本地 TCP 转发连接数据库。手机不用安装 Tailscale。不需要公网 IP、端口映射或购买域名。

```text
微信小程序 → 云托管 FastAPI
                 ├─ 127.0.0.1:15432 → Tailscale 加密网络 → 本机 Docker postgres:5432
                 └─ 127.0.0.1:16379 → Tailscale 加密网络 → 本机 Docker redis:6379
```

业务数据库保存在电脑，云端只运行连接器和后端。解读上下文仍按原有逻辑发送给 Qwen。电脑必须开机联网、Docker Desktop 运行且不进入睡眠。此方案是个人非商业体验验证；Tailscale Personal 的免费资格和限制以 https://tailscale.com/pricing 为准，商业使用需另行确认。

## 1. 创建专用 Tailscale 网络

1. 打开 https://login.tailscale.com/start ，用个人账号注册登录。
2. 在管理控制台进入 Access controls。
3. **新建且未接入其他设备的专用网络**：用 `deploy/tailscale/policy.example.json` 的内容配置访问策略并保存。已有网络不要盲目覆盖其他规则。默认允许所有互访的规则与 grants 是叠加关系，若保留默认 allow-all，则本文件的端口限制不会缩小原有权限。
4. 策略只允许 `tag:tarot-cloud` 访问 `tag:tarot-db` 的 5432、6379 两个端口，不使用 Funnel，不把数据库发布到公网。

## 2. 生成两把不同的 Auth key

进入 Settings → Keys → Generate auth key：

- 本机 key：标签 `tag:tarot-db`，预批准（Pre-approved），非临时设备（Ephemeral 关闭）。本机状态会持久化，可使用一次性 key。
- 云端 key：标签 `tag:tarot-cloud`，预批准，Reusable 开启，Ephemeral 关闭。云托管重建后需要重新加入，因此使用可复用 key。

密钥有效期选符合测试时间的期限。云端 key 到期后，新容器将不能登录，需要在云端密钥配置中更新。不开临时设备是为了避免误消耗新 Personal 套餐的临时资源分钟额度；云容器重建会留下离线设备，测试期间限制单副本并定期在 Machines 清理离线的旧云节点。不要删除本机 `tarot-home-db`。

**不要把 Auth key 发给聊天、提交 Git、放进小程序或写进 Dockerfile。** 本机与云端必须用不同标签的 key。

## 3. 启动电脑上的数据库和连接器

打开 Docker Desktop，等 Linux engine 就绪。需要 Docker Compose >= 2.24.4。

在根目录 `.env` 的 `HOME_TS_AUTHKEY=` 后填写本机 key。本机 API 不读取这项。`.env` 已被 Git 和 Docker 构建上下文忽略。

执行：

```powershell
npm run db
```

这只启动 `postgres`、`redis`、`db-tunnel`，不会启动本机 API 或 Langfuse。复用根目录 Compose 的现有 PG 数据卷，不执行删卷命令。首次会重新创建 PG/Redis 容器以修改监听地址，已有连接会断开；Redis 之前未持久化的内存缓存可能丢失，请在没有进行中牌局时执行。Redis 此后使用 AOF 和数据卷。

数据库宿主机端口仅绑定 `127.0.0.1:5433`、`127.0.0.1:6379`。连接器通过 Docker 内网访问数据库，不需要 Windows 防火墙对外开放这两个端口。

稍等后查询连接器地址（只输出私网 IP，不输出 key）：

```powershell
docker compose --env-file .env -f docker-compose.yml -f deploy/home-tunnel.compose.yml exec db-tunnel tailscale ip -4
```

把输出的 `100.x.x.x` 记录为 `HOME_TS_IP`。也可在 Tailscale Machines 页面查看 `tarot-home-db`。如果创建 key 未预批准且设备等待批准，请在 Machines 手动批准后重试。

## 4. 构建云端镜像并在电脑上先验通

```powershell
docker build -f Dockerfile.wechat -t tarot-cloud-tunnel:local .
Copy-Item deploy/cloud-tunnel.env.example .env.cloud-tunnel.local
```

编辑 `.env.cloud-tunnel.local`，填写云端 key、HOME_TS_IP、现有 PG 密码及应用密钥。PG 密码特殊字符要 URL 编码。PG 容器已经初始化时，修改 `POSTGRES_PASSWORD` 环境变量**不会修改旧库密码**；此处使用数据库目前的实际密码。

为验证隧道而启动一个单独的 API 容器，不挂载数据库卷：

```powershell
docker run --rm --name tarot-tunnel-check --env-file .env.cloud-tunnel.local -p 127.0.0.1:18000:8000 tarot-cloud-tunnel:local
```

应依次看到 `PostgreSQL: OK`、`Redis: OK`，然后应用启动。另开终端：

```powershell
Invoke-RestMethod http://127.0.0.1:18000/healthz
docker exec tarot-tunnel-check python /srv/deploy/check_databases.py
```

检查脚本只执行 `SELECT 1` 和 Redis `PING`，不输出 URL 或密码。应用正常启动会按项目原有逻辑建表/对齐表结构，因此使用正确的项目数据库。验证完成后在运行窗口按 Ctrl+C。

## 5. 部署微信云托管

- 构建上下文选择仓库根目录，Dockerfile 路径填 `Dockerfile.wechat`。
- 在云托管的环境变量/密钥设置中，按 `.env.cloud-tunnel.local` 逐项填写。这是唯一的云端配置副本，不要上传到仓库。
- 同时填写 `LLM_API_KEY`、`WECHAT_APP_ID`、`WECHAT_APP_SECRET`、随机 `JWT_SECRET` 和 `DECK_KEY`，其余 Qwen 配置参考 `.env.example`。
- 端口设为 8000，`PORT=8000`，健康检查路径 `/healthz`；启动宽限建议先给 300 秒。测试期固定最多一个副本，按可用套餐设置最小副本数。
- 存活检查使用 `/livez`，就绪检查使用 `/healthz`。`Dockerfile.wechat` 默认开启 `STARTUP_BACKGROUND=true`。容器先监听 8000，再登录 Tailscale。初始化期间业务接口返回 503「服务正在初始化」，后端在 `STARTUP_TIMEOUT_SECONDS`（默认 300 秒）内重试暂时性连接错误。微信端遇到初始化中、缓存连接暂不可用这两类 503，或云调用超时 `102002` 时，会在 90 秒窗口内静默重试。调试器的 `[tarot:retry]` 会记录接口、原因和重试次数。
- 开启服务的公网出访，使 Tailscale 和 Qwen 能连外网；不需要为了此方案购买 NAT 网关或固定出口 IP。公网出访与小程序请求入口是两回事。
- 容器不需要特权模式、TUN 设备或额外入站数据库端口，只公开应用 HTTP 端口。云端转发仅监听 loopback。
- 部署后先看 `PostgreSQL: OK` / `Redis: OK` 和健康检查，再验证小程序登录、抽牌、解读。

云托管的出站网络、Tailscale 控制/中继网络在实际地域是否可达，需要部署后实测；配置文件准备好不代表已穿透成功。本机 Docker 的预验通也不能代替云上验通。

## 6. 日常使用与排错

- 电脑休眠、断网或 Docker Desktop 退出时，云端数据库不可用；小程序仍可打开界面，但依赖后端的功能会失败。
- PG/Redis 两个检查都失败：先检查本机连接器在线、HOME_TS_IP、云端 key、访问策略、云端出站网络。检查失败只写日志，不再挡住 API 启动；连不上时业务接口保持 503，直到初始化超时。
- 已显示 `PostgreSQL: OK`、`Redis: OK`，但随后停在 `Waiting for application startup` 且报 `Liveness probe failed ... connection refused`：数据库通路已验通，检查应用初始化耗时与探针宽限。更新到支持后台初始化的镜像；在日志中查看 `startup_stage_started` / `startup_stage_finished` 定位耗时步骤，最终以 `backend_ready` 和 `/healthz` 返回 `status: ok` 为准。修改启动代码后必须重建镜像，复用旧镜像不会带入修复。
- 只有 PG 失败：检查数据库密码和数据库名；只有 Redis 失败：检查 Redis 是否健康。
- Redis 在连接握手或读取响应时超时：应用原先固定的 2 秒等待对公网隧道可能不足。新代码默认连接/读写各等待 10 秒，并在使用空闲连接前定期检查；不自动重放可能已执行的 INCR 或 SET NX。旧镜像可以先把云端 `REDIS_URL` 改成 `redis://127.0.0.1:16379/0?socket_connect_timeout=10&socket_timeout=10&health_check_interval=30&socket_keepalive=true` 并重新部署验证。URL 参数优先于客户端默认值；原来有用户名、密码或其他参数时应保留。
- 新版 `/healthz` 会实际执行数据库 `SELECT 1` 与缓存 `PING`。依赖暂不可用返回 503 和 `dependencies` 状态；`/livez` 只用于进程存活检查。已经显示过 `backend_ready` 不保证之后网络永远正常。仅有 `CancelledError` 不能区分请求取消和内部读超时，需结合同一次请求最外层异常与时间判断。
- 如果 `/livez` 正常而数据库探测很慢，查看 `database_probe` 的取连接、查询、归还连接耗时，以及 `dependency_unavailable` 的 `stage`。取连接耗时包括等待连接池和建立新连接。若每次简单查询都慢，分别检查主机本地 PostgreSQL、Tailscale 直连或中继状态以及云端转发，避免把网络等待归为模型排队。
- 解读请求可以按 `job_id` 查日志。`job_user_checked` 记录从提交到用户校验通过的总耗时，`reading_context_ready` 记录加载上下文耗时，单项读取超过 1 秒时有 `context_read_slow`。`llm_start.queue_ms` 是本进程等待模型名额的时间，`reading_first_token.model_ms` 是取得名额后等到首段文本的时间，`reading_saved` 记录保存耗时。模型服务商内部是否排队需要结合服务商日志判断。
- 追问停在中途时，按同一 `job_id` 查看 `follow_preview_ready.elapsed_ms`（提交到段落就绪）、`follow_preview_sent.redis_ms`（单次推送耗时）、`reading_saved.elapsed_ms`（保存耗时）和 `job_finished.finish_ms`（写入完成状态，含重试）。相邻预览按 `revision` 区分，推送较慢时会合并。出现 `reading_retry` 表示触发了整篇重写。出现 `job_finish_failed` 表示 Redis 完成状态写入失败，后台最多重试两次，不重复调用模型或写数据库。
- 密钥失效：只替换对应端的 key，不把本机高权限 key 填到云端。
- 查看日志时不要运行会打印完整环境配置的 `docker compose config` 或公开上传 `docker inspect` 输出。
- 本方案解决数据库连接；推荐图的进程内 checkpoint、响应后的后台摘要以及小程序云调用/请求超时仍属于独立的云托管适配工作。
- 不执行 `docker compose down -v`，它会删除数据卷。PG 备份仍应定期保留一份。

官方资料：

- https://tailscale.com/docs/concepts/userspace-networking
- https://tailscale.com/docs/features/containers/docker/docker-params
- https://tailscale.com/docs/reference/tailscale-cli （`nc`）
- https://tailscale.com/docs/features/access-control/grants/grants-explained
