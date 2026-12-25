import { Hono } from "hono";
import type { Env } from "../types";
import { tgApiUrl } from "../lib/telegram";

const app = new Hono<{ Bindings: Env }>();

app.get("/admin", (c) => {
  const origin = new URL(c.req.url).origin;

  const html = `<!DOCTYPE html>
<html lang="zh">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Music Library — 上传</title>
<style>
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    min-height: 100vh; display: flex; align-items: center; justify-content: center;
    background: #0f0f13;
    font-family: 'SF Pro Display', system-ui, sans-serif;
    color: #e8e8f0;
  }
  .card {
    width: min(480px, 94vw);
    background: #18181f;
    border: 1px solid #2a2a35;
    border-radius: 16px;
    padding: 36px 32px 32px;
    box-shadow: 0 24px 64px #00000080;
  }
  h1 { font-size: 1.3rem; font-weight: 600; margin-bottom: 28px; letter-spacing: -.02em; }
  h1 span { color: #7c6af7; }
  label { display: block; font-size: .78rem; color: #888; margin-bottom: 6px; letter-spacing: .04em; text-transform: uppercase; }
  input[type=text], input[type=password] {
    width: 100%; padding: 10px 14px; border-radius: 8px;
    background: #0f0f13; border: 1px solid #2a2a35; color: #e8e8f0;
    font-size: .95rem; outline: none; transition: border .2s;
  }
  input[type=text]:focus, input[type=password]:focus { border-color: #7c6af7; }
  .drop {
    width: 100%; margin: 18px 0 6px;
    border: 2px dashed #2a2a35; border-radius: 10px;
    padding: 28px 16px; text-align: center; cursor: pointer;
    transition: border .2s, background .2s; position: relative;
  }
  .drop.over { border-color: #7c6af7; background: #7c6af710; }
  .drop input[type=file] { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
  .drop-icon { font-size: 2rem; margin-bottom: 8px; }
  .drop-text { font-size: .88rem; color: #666; }
  .drop-name { font-size: .9rem; color: #bbb; margin-top: 6px; font-weight: 500; }
  .row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 14px; }
  .field { display: flex; flex-direction: column; gap: 6px; }
  button {
    margin-top: 22px; width: 100%; padding: 12px;
    background: #7c6af7; color: #fff; border: none; border-radius: 8px;
    font-size: 1rem; font-weight: 600; cursor: pointer;
    transition: opacity .2s, transform .1s;
  }
  button:hover { opacity: .9; }
  button:active { transform: scale(.98); }
  button:disabled { opacity: .4; cursor: not-allowed; }
  .progress {
    margin-top: 14px; height: 4px; border-radius: 2px;
    background: #2a2a35; overflow: hidden; display: none;
  }
  .progress-bar { height: 100%; background: #7c6af7; width: 0; transition: width .3s; border-radius: 2px; }
  .status { margin-top: 14px; font-size: .88rem; min-height: 1.4em; }
  .status.ok  { color: #5cb85c; }
  .status.err { color: #e05c5c; }
</style>
</head>
<body>
<div class="card">
  <h1>🎵 Music <span>Library</span></h1>

  <div class="field" style="margin-bottom:16px">
    <label>AUTH SECRET</label>
    <input type="password" id="secret" placeholder="输入 AUTH_SECRET">
  </div>

  <label>音频文件</label>
  <div class="drop" id="drop">
    <input type="file" id="file" accept="audio/*">
    <div class="drop-icon">🎧</div>
    <div class="drop-text">点击选择或拖拽音频文件</div>
    <div class="drop-name" id="fname"></div>
  </div>

  <div class="row">
    <div class="field">
      <label>歌名</label>
      <input type="text" id="name" placeholder="自动读取">
    </div>
    <div class="field">
      <label>歌手</label>
      <input type="text" id="artist" placeholder="自动读取">
    </div>
  </div>
  <div class="field" style="margin-top:12px">
    <label>专辑</label>
    <input type="text" id="album" placeholder="选填">
  </div>

  <button id="btn" onclick="upload()">上传</button>
  <div class="progress" id="progress"><div class="progress-bar" id="bar"></div></div>
  <div class="status" id="status"></div>
</div>

<script>
const ORIGIN = "${origin}";

const drop = document.getElementById("drop");
const fileInput = document.getElementById("file");
const fname = document.getElementById("fname");

drop.addEventListener("dragover", e => { e.preventDefault(); drop.classList.add("over"); });
drop.addEventListener("dragleave", () => drop.classList.remove("over"));
drop.addEventListener("drop", e => {
  e.preventDefault(); drop.classList.remove("over");
  if (e.dataTransfer.files[0]) { fileInput.files = e.dataTransfer.files; onFile(); }
});
fileInput.addEventListener("change", onFile);

function onFile() {
  const f = fileInput.files[0];
  if (!f) return;
  fname.textContent = f.name;
  const base = f.name.replace(/\\.[^.]+$/, "");
  const parts = base.split(" - ");
  if (!document.getElementById("name").value)   document.getElementById("name").value   = parts[1] || parts[0] || "";
  if (!document.getElementById("artist").value) document.getElementById("artist").value = parts[0] || "";
}

async function upload() {
  const secret = document.getElementById("secret").value.trim();
  const file   = fileInput.files[0];
  const name   = document.getElementById("name").value.trim();
  const artist = document.getElementById("artist").value.trim();
  const album  = document.getElementById("album").value.trim();
  const btn    = document.getElementById("btn");
  const status = document.getElementById("status");
  const progress = document.getElementById("progress");
  const bar    = document.getElementById("bar");

  if (!secret) return setStatus("请输入 AUTH_SECRET", "err");
  if (!file)   return setStatus("请选择音频文件", "err");

  const form = new FormData();
  form.append("file", file);
  if (name)   form.append("name", name);
  if (artist) form.append("artist", artist);
  if (album)  form.append("album", album);

  btn.disabled = true;
  progress.style.display = "block";
  bar.style.width = "30%";
  setStatus("上传中…", "");

  try {
    const result = await new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", ORIGIN + "/upload");
      xhr.setRequestHeader("Authorization", "Bearer " + secret);
      xhr.upload.onprogress = e => {
        if (e.lengthComputable) bar.style.width = (e.loaded / e.total * 80) + "%";
      };
      xhr.onload = () => {
        bar.style.width = "100%";
        try { resolve(JSON.parse(xhr.responseText)); }
        catch { reject(new Error("Invalid response")); }
      };
      xhr.onerror = () => reject(new Error("Network error"));
      xhr.send(form);
    });

    if (result.ok) {
      setStatus("✅ 已入库：" + result.song.name + " — " + result.song.artist, "ok");
      fileInput.value = ""; fname.textContent = "";
      ["name","artist","album"].forEach(id => document.getElementById(id).value = "");
    } else {
      setStatus("❌ " + (result.error || "上传失败"), "err");
    }
  } catch (e) {
    setStatus("❌ " + e.message, "err");
  } finally {
    btn.disabled = false;
    setTimeout(() => { progress.style.display = "none"; bar.style.width = "0"; }, 1000);
  }
}

function setStatus(msg, type) {
  const s = document.getElementById("status");
  s.textContent = msg;
  s.className = "status " + type;
}
</script>
</body>
</html>`;

  return new Response(html, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
});

app.get("/setup", async (c) => {
  const origin = new URL(c.req.url).origin;
  const res = await fetch(tgApiUrl(c.env, "setWebhook"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url: `${origin}/webhook` }),
  });
  return c.json(await res.json());
});

export default app;