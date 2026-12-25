import { Hono } from "hono";
import { cors } from "hono/cors";
import type { Env } from "./types";
import { authMiddleware } from "./lib/http";

import pluginRouter from "./routes/plugin";
import searchRouter from "./routes/search";
import playRouter from "./routes/play";
import webhookRouter from "./routes/webhook";
import uploadRouter from "./routes/upload";
import adminRouter from "./routes/admin";
import debugRouter from "./routes/debug";

const app = new Hono<{ Bindings: Env }>();

// ── 全局 CORS：允许 GET/POST/OPTIONS 与 Authorization/Content-Type/Range ──
app.use(
  "*",
  cors({
    origin: "*",
    allowMethods: ["GET", "POST", "OPTIONS"],
    allowHeaders: ["Authorization", "Content-Type", "Range"],
    exposeHeaders: ["Content-Length", "Content-Range", "Accept-Ranges"],
    maxAge: 86400,
  })
);

// ── 受保护路由鉴权 ─────────────────────────────────
app.use("/admin", authMiddleware);
app.use("/upload", authMiddleware);
app.use("/setup", authMiddleware);

// ── 公开路由 ───────────────────────────────────────
app.route("/", pluginRouter);   // GET /plugin.js
app.route("/", searchRouter);   // GET /search
app.route("/", playRouter);     // GET /play
app.route("/", webhookRouter);  // POST /webhook
app.route("/", debugRouter);    // GET /debug

// ── 受保护路由 ─────────────────────────────────────
app.route("/", adminRouter);    // GET /admin, GET /setup
app.route("/", uploadRouter);   // POST /upload

// ── 404 ────────────────────────────────────────────
app.notFound((c) => c.text("Not Found", 404));

// ── 兜底错误：保留 CORS 头 ─────────────────────────
app.onError((err, c) => {
  console.error("[worker] unhandled error:", err);
  return c.json({ error: "Internal Error", detail: err.message }, 500);
});

export default app;