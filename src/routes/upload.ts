import { Hono } from "hono";
import type { Env, SongListItem, SongMeta } from "../types";
import { getAllowedChatIds, tgApiUrl } from "../lib/telegram";

const app = new Hono<{ Bindings: Env }>();

app.post("/upload", async (c) => {
  let formData: FormData;
  try {
    formData = await c.req.formData();
  } catch {
    return c.json({ ok: false, error: "Invalid form data" }, 400);
  }

  // 原来（第 15-17 行附近）：
  //   const file = formData.get("file");
  //   if (!file || typeof file === "string") {
  //     return c.json({ ok: false, error: "No file provided" }, 400);
  //   }

  const fileEntry = formData.get("file");
  if (!fileEntry || typeof fileEntry === "string") {
    return c.json({ ok: false, error: "No file provided" }, 400);
  }
  const file = fileEntry as unknown as File;
  const rawName = file.name || `track_${Date.now()}`;
  const base = rawName.replace(/\.[^.]+$/, "");
  const parts = base.split(" - ");
  const name =
    (formData.get("name") as string) || parts[1] || parts[0] || rawName;
  const artist = (formData.get("artist") as string) || parts[0] || "Unknown";
  const album = (formData.get("album") as string) || "";
  const mimeType = file.type || "audio/mpeg";

  const chatId = getAllowedChatIds(c.env)[0] || "";
  if (!chatId) {
    return c.json(
      {
        ok: false,
        error:
          "TELEGRAM_CHAT_ID 未设置，请用 wrangler secret put TELEGRAM_CHAT_ID 配置",
      },
      500
    );
  }

  const tgForm = new FormData();
  tgForm.append("chat_id", chatId);
  tgForm.append("title", name);
  tgForm.append("performer", artist);
  tgForm.append("audio", file, rawName);

  let tgRes: Response;
  let tgJson: any;
  try {
    tgRes = await fetch(tgApiUrl(c.env, "sendAudio"), {
      method: "POST",
      body: tgForm,
    });
    tgJson = await tgRes.json();
  } catch (err: any) {
    console.error("[upload] fetch to Telegram failed:", err?.message ?? err);
    return c.json(
      {
        ok: false,
        error:
          "Worker → Telegram 网络错误: " + (err?.message ?? String(err)),
      },
      502
    );
  }

  if (!tgJson.ok) {
    console.error(
      `[upload] Telegram API error | file="${rawName}" | chat_id="${chatId}" | http=${tgRes.status} | error_code=${tgJson.error_code} | description="${tgJson.description}"`
    );
    return c.json(
      {
        ok: false,
        error:
          "Telegram 上传失败: " +
          (tgJson.description || JSON.stringify(tgJson)),
        tg_error_code: tgJson.error_code,
        tg_description: tgJson.description,
      },
      502
    );
  }

  const audio = tgJson.result.audio;
  const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const songMeta: SongMeta = {
    id,
    name,
    artist,
    album,
    duration: audio.duration || 0,
    file_id: audio.file_id,
    mime_type: mimeType,
    size: audio.file_size || file.size || 0,
  };

  await c.env.MUSIC_KV.put(`song:${id}`, JSON.stringify(songMeta));

  const rawList = await c.env.MUSIC_KV.get("songlist");
  const songlist: SongListItem[] = rawList ? JSON.parse(rawList) : [];
  songlist.unshift({ id, name, artist, album, duration: songMeta.duration });
  await c.env.MUSIC_KV.put("songlist", JSON.stringify(songlist));

  return c.json({
    ok: true,
    song: {
      id,
      name,
      artist,
      album,
      duration: songMeta.duration,
    },
  });
});

export default app;