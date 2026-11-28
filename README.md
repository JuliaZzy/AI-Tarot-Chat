# Tarot

塔罗解读网站，后端设计见 [技术文档](docs/backend-design.md)。项目正在从生活管理应用调整为塔罗项目。

目前已建立 FastAPI 基础和 Ollama 模型客户端，默认使用文档指定的 `qwen3:14b`，上下文长度为 8192；推荐用的向量模型配置为 `bge-m3`。马赛塔罗牌图保留在 `marseille/`，原有牌库和牌义参考代码保留在 `legacy-tarot/`。

## 本地运行

需要 Python 3.11+ 和运行中的 Ollama。安装项目依赖，复制 `.env.example` 为 `.env`（按需修改），并在 Ollama 中准备模型：

```bash
pip install .
ollama pull qwen3:14b
ollama pull bge-m3
uvicorn app.main:app --reload
```

访问 `http://localhost:8000/healthz` 检查服务。模型实际调用需要 Ollama 服务及对应模型可用。

抽牌、解读、会话、记忆及推荐等业务接口尚未实现，模型客户端也尚未接入解读流程；牌义与牌阵数据需要校对和补全。当前健康检查不检测 Ollama 的连接状态。
