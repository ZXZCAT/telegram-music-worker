# Telegram Music Worker

基于 Cloudflare Workers + Hono + Cloudflare KV 的轻量级 Telegram 音乐库服务，适配 MusicFree 1.0+ 插件规范。

- 支持关键词搜索
- 支持 Range 拖动播放
- 支持 Web 管理页上传
- 支持 Telegram Webhook 自动入库
- 支持 MusicFree 主插件与独立歌词插件
- 歌词源：网易云优先，LrcLib 兜底

## 快速开始

1. 安装依赖：`pnpm install`
2. 配置 `wrangler.toml` 中的域名与 KV ID
3. 配置密钥：

```bash
pnpm wrangler secret put AUTH_SECRET
pnpm wrangler secret put TELEGRAM_BOT_TOKEN
pnpm wrangler secret put TELEGRAM_CHAT_ID
```

4. 校验并部署：

```bash
pnpm check
pnpm deploy
```

5. 设置 Webhook：

```bash
curl "https://<YOUR_DOMAIN>/setup" -H "Authorization: Bearer <AUTH_SECRET>"
```

## MusicFree 插件

- 主插件：`https://<YOUR_DOMAIN>/plugin.js`
- 歌词插件：`https://<YOUR_DOMAIN>/lyric-plugin.js`

## 安全提醒

不要提交任何密钥文件；使用 `wrangler secret put` 配置敏感信息。
