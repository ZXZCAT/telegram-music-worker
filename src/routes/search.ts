import { Hono } from "hono";
import type { Env, SongItem } from "../types";

const DEFAULT_PAGE_SIZE = 30;

const app = new Hono<{ Bindings: Env }>();

app.get("/search", async (c) => {
  const sp = new URL(c.req.url).searchParams;
  const keyword = (sp.get("keyword") || "").toLowerCase().trim();
  const page = Math.max(1, Number(sp.get("page") || 1));
  const pageSize = Math.min(
    100,
    Math.max(1, Number(sp.get("pageSize") || DEFAULT_PAGE_SIZE))
  );

  if (!keyword) return c.json({ data: [], isEnd: true, page });

  const raw = await c.env.MUSIC_KV.get("songlist");
  const songlist: SongItem[] = raw ? JSON.parse(raw) : [];

  const matched = songlist.filter((s) => {
    const name = (s.name || "").toLowerCase();
    const artist = (s.artist || "").toLowerCase();
    const album = (s.album || "").toLowerCase();
    return (
      name.includes(keyword) ||
      artist.includes(keyword) ||
      album.includes(keyword)
    );
  });

  const start = (page - 1) * pageSize;
  const slice = matched.slice(start, start + pageSize);
  const isEnd = start + pageSize >= matched.length;

  const data = slice.map((s) => ({
    id: s.id,
    platform: "TelegramMusic",
    title: s.name || "Unknown",
    artist: s.artist || "Unknown",
    album: s.album || "",
    duration: s.duration || 0,
    mime_type: s.mime_type || "audio/mpeg",
  }));

  return c.json({ data, isEnd, page, total: matched.length });
});

export default app;