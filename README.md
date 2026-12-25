# Telegram Music Worker

基于 **Cloudflare Workers + Hono + Cloudflare KV** 的轻量级 Telegram 音乐库服务，适配 **MusicFree 1.0+** 插件规范。

将 Telegram 频道/群组作为音频存储，通过 Telegram Bot API 入库与回源，提供：

- 关键词搜索
- 支持 `Range` 的流式播放（可拖动进度条）
- Web 管理页上传
- Telegram Webhook 自动入库
- MusicFree 主插件与独立歌词插件
- 网易云音乐 / LrcLib 在线歌词查询

> 本项目为自托管模板。请自行准备 Cloudflare、Telegram Bot 与域名，**不要将任何密钥提交到仓库**。

---

## ✨ 特性

- 🎵 **Telegram 即存储**：音频保存在频道/聊天中，KV 仅存轻量元数据
- 🔍 **KV 搜索**：按歌名 / 歌手 / 专辑匹配
- ▶️ **Range 流式播放**：`/play` 代理 Telegram 文件，支持 `206 Partial Content`
- 📤 **Web 上传管理页**：`/admin` 支持拖拽上传、自动解析 `歌手 - 歌名`
- 🤖 **Webhook 自动入库**：频道/群发送音频自动写入 KV 并回复入库结果
- 🎼 **歌词支持**：
  - 主插件内置 `getLyric`（网易云优先 → LrcLib 兜底）
  - 提供独立歌词插件 `TelegramMusicLyric`
  - 严格使用 MusicFree 1.0+ 字段：`rawLrc` / `translatedLrc`
- 🧩 **模块化代码**：Hono 路由分离、TypeScript 类型检查、插件模板文本注入
- ✅ **一键校验**：`pnpm check` 同时执行 `tsc --noEmit` 与插件模板静态检查
- 🔐 **鉴权中间件**：`/admin`、`/upload`、`/setup` 统一保护
- 🌐 **自定义域名友好**：默认 `workers_dev = false`

---

## 🏗️ 架构

```text
MusicFree 插件
   │  GET /plugin.js, /lyric-plugin.js, /search, /play
   ▼
Cloudflare Worker (Hono)
   ├── MUSIC_KV
   │     ├── songlist          // 歌曲索引 JSON 数组
   │     └── song:<id>         // 单曲元数据（file_id, mime_type, size...）
   │
   └── Telegram Bot API
         ├── getFile / file    // 播放回源
         ├── sendAudio         // /upload 上传
         └── /webhook          // 频道音频自动入库
```

> 注意：Telegram 的 `file_id` 与具体 Bot 绑定。**更换 `TELEGRAM_BOT_TOKEN` 后，旧 `file_id` 会失效**，需要用新 Bot 重新入库。

---

## 📁 目录结构

```text
telegram-music-worker/
├── package.json
├── wrangler.toml
├── tsconfig.json
├── .gitignore
├── .vscode/
│   ├── settings.json
│   └── extensions.json
├── scripts/
│   ├── build-plugin-check.mjs       # 插件模板静态校验
│   └── test-lyric.mjs               # 歌词源本地测试（可选）
└── src/
    ├── index.ts                     # 应用入口与中间件
    ├── types.ts
    ├── types.d.ts
    ├── lib/
    │   ├── http.ts                  # 鉴权中间件等
    │   └── telegram.ts              # Telegram API URL / chat 白名单
    ├── plugin/
    │   ├── telegram-music.txt       # 主插件模板（Wrangler Text rule 注入）
    │   ├── telegram-music-lyric.txt # 独立歌词插件模板
    │   └── template.ts              # 占位符替换与渲染
    └── routes/
        ├── plugin.ts                # /plugin.js, /lyric-plugin.js, /plugins.json
        ├── search.ts                # /search
        ├── play.ts                  # /play（Range 回源）
        ├── webhook.ts               # /webhook
        ├── upload.ts                # /upload
        ├── admin.ts                 # /admin, /setup
        └── debug.ts                 # /debug（诊断）
```

---

## 🚀 快速开始

### 1. 环境要求

- Node.js >= 18（推荐 20/22）
- pnpm >= 8
- Cloudflare 账号
- Telegram Bot（通过 [@BotFather](https://t.me/BotFather) 创建）
- 一个用于存放音频的 Telegram 频道或群组

> pnpm 10+ 若提示 `ERR_PNPM_IGNORED_BUILDS`，请在 `package.json` 中保留：
> ```json
> "pnpm": {
>   "onlyBuiltDependencies": ["esbuild", "sharp", "workerd"]
> }
> ```

### 2. 克隆并安装

```bash
git clone <your-repo-url>
cd telegram-music-worker
pnpm install
```

### 3. 创建 KV Namespace

```bash
pnpm wrangler kv namespace list
# 如无可用 namespace：
pnpm wrangler kv namespace create MUSIC_KV
```

把返回的 `id` 填入 `wrangler.toml`。

### 4. 配置 `wrangler.toml`

```toml
name = "telegram-music-worker"
main = "src/index.ts"
compatibility_date = "2024-09-23"

workers_dev = false

routes = [
  { pattern = "<YOUR_DOMAIN>", custom_domain = true }
]

[[kv_namespaces]]
binding = "MUSIC_KV"
id = "<YOUR_KV_NAMESPACE_ID>"
# preview_id = "<YOUR_PREVIEW_KV_ID>"

[vars]
# MF_APP_VERSION = ">=0.1.0"
# TELEGRAM_API_SERVER = "https://api.telegram.org"

[[rules]]
type = "Text"
globs = ["**/*.txt"]
fallthrough = true
```

> 插件模板必须保持 `.txt` 扩展名，并通过 Text rule 注入；否则会被当作 ESM 模块打包，出现 `No matching export`。

### 5. 配置 Secrets

```bash
pnpm wrangler secret put AUTH_SECRET
pnpm wrangler secret put TELEGRAM_BOT_TOKEN
pnpm wrangler secret put TELEGRAM_CHAT_ID
```

- `AUTH_SECRET`：管理接口与 `/upload` 的鉴权密钥
- `TELEGRAM_BOT_TOKEN`：BotFather 获取的 Token
- `TELEGRAM_CHAT_ID`：允许的 chat id，多个用英文逗号分隔；频道 id 通常为负数（如 `-100xxxxxxxxxx`）

### 6. 校验并部署

```bash
pnpm check
pnpm deploy
```

### 7. 设置 Webhook

先把 Bot 拉入目标频道并设为管理员（至少具备“发布消息”权限），然后：

```bash
curl "https://<YOUR_DOMAIN>/setup" \
  -H "Authorization: Bearer <AUTH_SECRET>"
```

---

## ⚙️ 环境变量

| 变量 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `MUSIC_KV` | KV Binding | 是 | 存储 `songlist`、`song:<id>` |
| `AUTH_SECRET` | Secret | 是 | 管理接口鉴权密钥 |
| `TELEGRAM_BOT_TOKEN` | Secret | 是 | Telegram Bot Token |
| `TELEGRAM_CHAT_ID` | Secret | 是 | 允许的 chat id，逗号分隔 |
| `TELEGRAM_API_SERVER` | Var | 否 | 自定义 Bot API 地址，默认 `https://api.telegram.org` |
| `MF_APP_VERSION` | Var | 否 | 注入插件的 `appVersion`，默认 `>=0.1.0` |

---

## 🔌 API 接口

### 公开接口

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/plugin.js` | MusicFree 主插件代码 |
| GET | `/lyric-plugin.js` | MusicFree 独立歌词插件代码 |
| GET | `/plugins.json` | 插件列表信息 |
| GET | `/search?keyword=&page=` | 搜索歌曲 |
| GET | `/play?id=` | 播放音频（支持 `Range`） |
| POST | `/webhook` | Telegram Webhook |
| GET | `/debug?token=` | 鉴权与配置自检 |

### 受保护接口（`Authorization: Bearer <AUTH_SECRET>` 或 `?token=<AUTH_SECRET>`）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/admin` | Web 上传管理页 |
| POST | `/upload` | 上传音频并入库 |
| GET | `/setup` | 设置 Telegram Webhook |

---

## 🎧 MusicFree 插件使用

### 主插件

MusicFree → 插件管理 → 从链接安装：

```text
https://<YOUR_DOMAIN>/plugin.js
```

- `platform: TelegramMusic`
- 搜索 → `/search`
- 播放 → `/play`
- 歌词 → 网易云优先，LrcLib 兜底

### 独立歌词插件

```text
https://<YOUR_DOMAIN>/lyric-plugin.js
```

- `platform: TelegramMusicLyric`
- 优先搜索 Worker 中已有歌曲；无结果时用网易云搜索兜底

### MusicFree 1.0+ 规范注意点

- 插件环境不注入全局 `axios`，必须：
  ```js
  const axiosModule = require("axios");
  const axios = axiosModule.default || axiosModule;
  ```
- `getLyric` 返回字段必须是 `rawLrc` / `translatedLrc` / `romaLrc`，不是 `rawLyric`
- 更新插件后建议：删除旧插件 → 完全退出重启 MusicFree → 重新导入

---

## 📤 入库方式

### Webhook 自动入库

在频道/群中发送音频（可选 caption：`歌名 | 歌手 | 专辑`），Bot 自动写入 KV 并回复入库信息。

### 管理页上传

1. 打开：
   ```text
   https://<YOUR_DOMAIN>/admin?token=<AUTH_SECRET>
   ```
2. 在页面中再次填写 `AUTH_SECRET`
3. 选择音频（Bot API 单文件 multipart 上限 50 MB）
4. 填写歌名 / 歌手 / 专辑（可留空自动解析）
5. 点击上传

### 命令行上传

```bash
curl -X POST "https://<YOUR_DOMAIN>/upload" \
  -H "Authorization: Bearer <AUTH_SECRET>" \
  -F "file=@test.mp3" \
  -F "name=歌名" \
  -F "artist=歌手" \
  -F "album=专辑"
```

---

## 🧪 本地开发与测试

```bash
pnpm dev        # 本地开发
pnpm check      # tsc + 插件模板校验
pnpm deploy     # 校验并部署
pnpm tail       # 查看线上实时日志
```

歌词源本地测试（可选）：

```bash
node scripts/test-lyric.mjs
```

验证接口：

```bash
curl "https://<YOUR_DOMAIN>/search?keyword=brave"
curl -i -H "Range: bytes=0-1023" "https://<YOUR_DOMAIN>/play?id=<song-id>"
curl "https://<YOUR_DOMAIN>/debug?token=<AUTH_SECRET>"
```

> 命令行传中文关键词时，建议用 Node 或浏览器，避免终端编码问题：
> ```bash
> node -e 'fetch("https://<YOUR_DOMAIN>/search?keyword="+encodeURIComponent("海阔天空")).then(r=>r.text()).then(console.log)'
> ```

---

## 🛠️ 常见问题

### 1. `pnpm check` 报插件缺少占位符

`src/plugin/*.txt` 必须保留：
- `{{WORKER_ORIGIN}}`
- `{{MF_APP_VERSION}}`

### 2. `wrangler deploy` 报 `No matching export`

确认 `wrangler.toml` 有 Text rule，且插件模板是 `.txt`：
```toml
[[rules]]
type = "Text"
globs = ["**/*.txt"]
fallthrough = true
```

### 3. MusicFree 显示“加载失败”或 `axios is not defined`

- 插件必须 `require("axios")`
- 删除旧插件并完全重启 MusicFree 后重新导入
- 确认设备网络可访问自定义域名

### 4. 搜索为空但 KV 有数据

- 检查 `wrangler.toml` 的 KV id 是否正确
- 中文关键词避免直接在部分终端里用 curl，改用 Node/浏览器

### 5. `/play` 返回 `502 Telegram getFile failed`

通常是 `file_id` 失效，最常见原因是更换过 Bot Token。需要重新入库。

### 6. 上传返回 `chat not found` / `not enough rights`

- 检查 `TELEGRAM_CHAT_ID` 是否含正确频道 id
- Bot 需为频道管理员且有“发布消息”权限
- 注意 50 MB 单文件限制

---

## 🔐 安全建议

- 密钥一律使用 `pnpm wrangler secret put`，不要写入仓库
- 生产环境建议给 `/debug` 加上鉴权或删除
- 定期轮换 `AUTH_SECRET` 与 `TELEGRAM_BOT_TOKEN`
- `.gitignore` 建议包含：
  ```gitignore
  node_modules/
  .wrangler/
  .dev.vars
  .env
  .env.*
  *.log
  ```

---

## 📄 License

[MIT](./LICENSE)

---

## 🙏 致谢

- [Cloudflare Workers](https://workers.cloudflare.com/)
- [Hono](https://hono.dev/)
- [MusicFree](https://github.com/maotoumao/MusicFree)
- [LrcLib](https://lrclib.net/) 与网易云音乐公开歌词接口
