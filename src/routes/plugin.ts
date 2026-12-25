import { Hono } from "hono";
import type { Env } from "../types";
import {
  renderPluginJs,
  renderLyricPluginJs,
  PLUGIN_VERSION,
} from "../plugin/template";

const app = new Hono<{ Bindings: Env }>();

app.get("/plugins.json", (c) => {
  const origin = new URL(c.req.url).origin;
  return c.json({
    plugins: [
      {
        name: "TelegramMusic",
        version: PLUGIN_VERSION,
        url: `${origin}/plugin.js`,
      },
      {
        name: "TelegramMusicLyric",
        version: "0.1.0",
        url: `${origin}/lyric-plugin.js`,
      },
    ],
  });
});

app.get("/plugin.js", (c) => {
  const origin = new URL(c.req.url).origin;
  const appVersion = c.env.MF_APP_VERSION || ">=0.1.0";
  const code = renderPluginJs(origin, appVersion);
  return new Response(code, {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-cache",
    },
  });
});

app.get("/lyric-plugin.js", (c) => {
  const origin = new URL(c.req.url).origin;
  const appVersion = c.env.MF_APP_VERSION || ">=0.1.0";
  const code = renderLyricPluginJs(origin, appVersion);
  return new Response(code, {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-cache",
    },
  });
});

export default app;