# AI Toolspec

- 放置 OpenAPI JSON 文件（如 `google.json`, `hk.json`）。
- 应用启动时会自动加载目录（默认 `backend/ai/tools`，或通过 `AI_TOOLS_DIR` 指定）。
- 规范需包含 `servers[0].url` 指向当前应用的基础地址（开发默认 `http://localhost:3000`）。 