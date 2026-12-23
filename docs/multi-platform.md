# Web、抖音小程序与 Android

现有 `miniprogram/` 仍是 UI 源文件。`clients/` 使用 uni-app Vue 3 构建 Web 和抖音版本，Android 使用 Capacitor 包装同一套 Web 页面。9 个页面、组件、字体、颜色、动画和业务逻辑均从微信版本同步；桌面浏览器沿用手机布局，内容最大宽度为 480px。

## 本机启动 Web

前端构建需要 Node.js 22.12 或更高版本。

先按 README 启动数据库与 FastAPI，接口监听 `127.0.0.1:8000`。另开终端：

```powershell
cd clients
npm ci
npm run dev:web
```

打开 http://127.0.0.1:5173/ 。开发服务器通过 `/api` 代理访问后端，默认不需要域名或修改跨域设置。开发服务默认只监听本机。

手机与电脑连接同一 Wi-Fi 后，可以运行 `npm run dev:lan`，用终端显示的电脑局域网地址访问。只应在受信任的网络中开放开发服务；Windows 防火墙可能需要放行该端口。该方式会把前端调试服务开放到局域网。

修改 `miniprogram/` 页面后重新运行上述命令，或执行 `npm run sync`。生成的 `clients/src/pages/`、`components/`、`utils/`、`shared.wxss`、`pages.json` 和 `manifest.json` 不应手工修改。平台差异写在 `clients/src/platform/`，应用初始化写在 `clients/src/App.vue`。

## 构建 Web

```powershell
cd clients
npm run build:web
```

产物为 `clients/dist/build/h5/`。重启本机 FastAPI 后访问 http://127.0.0.1:8000/web/ 。默认接口与页面同源。若部署到单独的静态服务器，应设置 `VITE_API_BASE_URL` 并在后端 `CORS_ORIGINS` 中显式添加页面的 origin；`CORS_ORIGINS` 是 JSON 数组。

## 抖音小程序

将 `clients/.env.example` 复制为 `clients/.env.local`，填写：

```dotenv
VITE_DOUYIN_APP_ID=你申请的抖音小程序AppID
VITE_API_BASE_URL=http://电脑的局域网IP:8000
```

后端根目录 `.env` 中填写 `DOUYIN_APP_ID` 与 `DOUYIN_APP_SECRET`。AppSecret 只在后端保存，不应发到聊天或写入客户端。

```powershell
cd clients
npm run build:douyin
```

用抖音开发者工具导入 `clients/dist/build/mp-toutiao/`。暂未申请 AppID 时仍能构建和查看页面，但真实登录、接口联调和上传体验版需要真实 AppID 与后端密钥；没有提供共用账号或伪造登录回退。

局域网真机测试时后端需监听 `0.0.0.0:8000`，手机和电脑在同一 Wi-Fi。必要时使用工具的开发调试选项临时关闭域名校验；不能把开发工具的豁免视为体验版的网络配置。上传体验版之前，需要按抖音平台要求准备可访问的 HTTPS 域名和白名单，完成账号配置并添加相应测试权限。本次没有进行平台上传。

## Android APK

Android 项目位于 `clients/android/`，包名为 `com.arcanaceladon.tarot`。页面随 APK 打包，不需要托管前端；接口仍由电脑提供。请安装 Android Studio、Android SDK 35 和 JDK 21，并在 Android Studio 中选好 SDK 与 Gradle JDK。

在 `clients/.env.local` 中配置手机能访问的 `VITE_API_BASE_URL`，例如 `http://192.168.3.29:8000`。此地址不能使用手机自身的 `localhost` 或 `127.0.0.1`。

```powershell
cd clients
npm run android:sync
npm run android:open
```

在 Android Studio 中构建 Debug APK；也可以在环境齐备后运行：

```powershell
cd clients/android
.\gradlew.bat assembleDebug
```

APK 输出位置：`clients/android/app/build/outputs/apk/debug/app-debug.apk`。Debug 构建允许局域网 HTTP 接口。正式分发前使用 HTTPS 重新同步、设置自己的应用图标与发布签名，然后构建 Release APK。发布签名和密码不能提交 Git。签名测试 APK 可直接安装，应用商店上架是另一个流程。

仓库还提供 `.github/workflows/android.yml`：将代码推送到你自己的 GitHub 仓库后，可以手工运行 **Build Android test APK**，填入 API 地址，从构建产物下载测试 APK。该工作流尚未在远端执行。

## 登录、数据与慢请求

- 微信保持原有登录。抖音通过 `tt.login` / `/auth/douyin` 换取服务端 JWT，不向客户端返回平台 session key。
- Web 和 APK 使用 `/auth/guest` 获取独立访客身份，并以服务端生成的随机凭证恢复。刷新或重新打开后记录保留；清除网站数据、卸载应用或更换设备后不会自动找回。微信、抖音、Web、APK 不自动共享身份。
- 牌阵推荐、补充回答、解读和追问通过 `/client-jobs` 提交，微信云托管默认通过 `callContainer` 调用 `/client-jobs/{job_id}/wait?after=版本号` 长轮询。其他端继续订阅 `/client-jobs/{job_id}/events` 接收 SSE。任务结果按用户隔离，保留 10 分钟。后端重启时正在运行的任务中断，已经落库的牌局和解读可从历史查看。
- 电脑休眠、关机或断网会使所有端的后端功能不可用。没有公网入口时，本次部署只覆盖本机或同一局域网。

## 验证

```powershell
cd clients
npm test
npm run build:web
npm run build:douyin
```

浏览器流程测试使用独立 SQLite 数据库与 FakeLLM，不调用付费模型。先在仓库根目录运行 `python -m uvicorn tests.browser_server:app --host 127.0.0.1 --port 18003`，再在 `clients/` 运行 `npm run dev:web -- --port 5176`，最后运行 `node tools/smoke.mjs`。默认使用本机 Chrome，可用 `CHROME_PATH` 指定浏览器路径；截图保存在 `clients/artifacts/`。

参考：[uni-app CLI](https://uniapp.dcloud.net.cn/worktile/CLI.html)、[抖音登录接口](https://developer.open-douyin.com/docs/resource/zh-CN/mini-app/develop/server/basic-abilities/log-in/code-2-session)、[抖音网络要求](https://partner.open-douyin.com/docs/resource/zh-CN/mini-app/develop/api/network/network/)、[Capacitor 环境要求](https://capacitorjs.com/docs/getting-started/environment-setup)。

本次验证：Web 与抖音构建通过；后端接口与新增平台测试 17 项通过，页面转换测试 2 项通过，浏览器手机流程与桌面窄布局验证通过。全量后端测试为 52 项通过、5 项失败；失败均在 `test_facts.py` / `test_graphs.py`，依赖并不存在的预置测试用户，在原始 HEAD 隔离副本中也复现。Android 已生成原生工程并同步资源，本机缺少 SDK 且 `JAVA_HOME` 无效，尚未完成 APK 编译或 Android 真机验证。抖音尚未使用真实 AppID 登录、真机验证或上传体验版。
