import { Hono } from "hono";
import type { Env, SongListItem, SongMeta, TelegramUpdate } from "../types";
import { getAllowedChatIds, tgApiUrl } from "../lib/telegram";

const app = new Hono<{ Bindings: Env }>();

app.post("/webhook", async (c) => {
  let body: TelegramUpdate;
  try {
    body = await c.req.json();
  } catch {
    return c.text("Bad Request", 400);
  }

  const message = body?.message || body?.channel_post;
  if (!message) return c.text("OK");

  const allowed = getAllowedChatIds(c.env);
  if (allowed.length > 0 && !allowed.includes(String(message.chat.id))) {
    return c.text("OK");
  }

  const audio = message.audio || message.document;
  if (!audio) return c.text("OK");

  const file_id = audio.file_id;
  const mime_type = audio.mime_type || "audio/mpeg";
  const size = audio.file_size || 0;

  let name = audio.title || audio.file_name || `track_${Date.now()}`;
  let artist = audio.performer || "Unknown";
  let album = "";
  let duration = audio.duration || 0;

  if (message.caption) {
    const parts = message.caption.split("|").map((s) => s.trim());
    if (parts[0]) name = parts[0];
    if (parts[1]) artist = parts[1];
    if (parts[2]) album = parts[2];
  }

  const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const songMeta: SongMeta = {
    id,
    name,
    artist,
    album,
    duration,
    file_id,
    mime_type,
    size,
  };

  await c.env.MUSIC_KV.put(`song:${id}`, JSON.stringify(songMeta));

  const rawList = await c.env.MUSIC_KV.get("songlist");
  const songlist: SongListItem[] = rawList ? JSON.parse(rawList) : [];
  songlist.unshift({ id, name, artist, album, duration });
  await c.env.MUSIC_KV.put("songlist", JSON.stringify(songlist));

  await fetch(tgApiUrl(c.env, "sendMessage"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: message.chat.id,
      text: `✅ 已入库：${name} — ${artist}\nID: \`${id}\``,
      parse_mode: "Markdown",
    }),
  });

  return c.text("OK");
});

export default app;