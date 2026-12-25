import { Hono } from "hono";
import type { Env } from "../types";
import { tgApiUrl, tgFileUrl } from "../lib/telegram";

const app = new Hono<{ Bindings: Env }>();

app.get("/play", async (c) => {
  const id = c.req.query("id");
  if (!id) return c.text("Missing id", 400);

  const raw = await c.env.MUSIC_KV.get(`song:${id}`);
  if (!raw) return c.text("Song not found", 404);

  const { file_id, mime_type = "audio/mpeg" } = JSON.parse(raw);

  const getFileUrl = `${tgApiUrl(c.env, "getFile")}?file_id=${encodeURIComponent(
    file_id
  )}`;
  const tgRes = await fetch(getFileUrl);
  const tgJson: any = await tgRes.json();

  if (!tgJson.ok || !tgJson.result?.file_path) {
    return new Response(
      JSON.stringify({
        error: "Telegram getFile failed",
        detail: tgJson.description,
      }),
      { status: 502, headers: { "Content-Type": "application/json" } }
    );
  }

  const fileUrl = tgFileUrl(c.env, tgJson.result.file_path);
  const rangeHeader = c.req.header("Range");
  const upstream = await fetch(fileUrl, {
    headers: rangeHeader ? { Range: rangeHeader } : {},
  });

  const headers = new Headers({
    "Content-Type": mime_type,
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=86400",
  });
  const cl = upstream.headers.get("Content-Length");
  const cr = upstream.headers.get("Content-Range");
  if (cl) headers.set("Content-Length", cl);
  if (cr) headers.set("Content-Range", cr);

  return new Response(upstream.body, {
    status: upstream.status,
    headers,
  });
});

export default app;