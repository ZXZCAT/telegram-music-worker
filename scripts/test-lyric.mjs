// scripts/test-lyric.mjs
// 需要 Node >= 18（原生 fetch）
// 运行：node scripts/test-lyric.mjs
// 只测某首：node scripts/test-lyric.mjs --only=海阔天空

const CASES = [
  { title: "海阔天空", artist: "Unknown", duration: 0 },
  { title: "真的爱你", artist: "Unknown", duration: 0 },
  { title: "brave heart", artist: "brave heart", duration: 209 },
  { title: "稻香", artist: "周杰伦", duration: 223 },
  { title: "晴天", artist: "Unknown", duration: 268 },
  { title: "汪苏泷 - 有点甜", artist: "02", duration: 235 },
  { title: "Beyond-海阔天空", artist: "Beyond-海阔天空", duration: 0 },
  { title: "演员", artist: "薛之谦", duration: 261 },
];

const UA = "TelegramMusicWorker/1.0 (youdomain.com)";
const TIMEOUT_MS = 6000;

async function fetchJson(url, headers = {}) {
  const r = await fetch(url, {
    headers: { "User-Agent": UA, ...headers },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const text = await r.text();
  let json = null;
  try { json = JSON.parse(text); } catch { }
  if (!r.ok) throw new Error(`HTTP ${r.status} ${text.slice(0, 120)}`);
  return json;
}

function buildTitleCandidates(title) {
  const raw = String(title || "").trim();
  const list = [];
  const add = (s) => {
    s = String(s || "").trim();
    if (s && !list.includes(s)) list.push(s);
  };
  add(raw);
  const m = raw.match(/^(.+?)\s*[-–—]\s*(.+)$/);
  if (m) {
    add(m[2]); // 歌名（歌手 - 歌名）
    add(m[1]); // 可能是 歌名 - 歌手
  }
  add(raw.replace(/[（(【\[].*?[）)】\]]/g, "").trim());
  return list.slice(0, 4);
}

function norm(s) {
  return String(s || "").toLowerCase().replace(/\s+/g, "");
}

async function queryLrcLib(item) {
  const candidates = buildTitleCandidates(item.title);
  const artist = item.artist && item.artist !== "Unknown" ? item.artist : "";
  let attempts = 0;

  for (const track of candidates) {
    for (const withArtist of artist ? [true, false] : [false]) {
      attempts++;
      const url = new URL("https://lrclib.net/api/search");
      url.searchParams.set("track_name", track);
      if (withArtist) url.searchParams.set("artist_name", artist);

      let list;
      try {
        list = await fetchJson(url.toString());
      } catch (e) {
        return { ok: false, error: `LrcLib ${e.message}`, attempts };
      }
      if (!Array.isArray(list) || !list.length) continue;

      const scored = list.map((x) => {
        let score = 0;
        if (norm(x.trackName) === norm(track)) score += 100;
        else if (norm(x.trackName).includes(norm(track))) score += 50;
        if (artist && norm(x.artistName).includes(norm(artist))) score += 80;
        if (item.duration > 0 && x.duration > 0) {
          const diff = Math.abs(x.duration - item.duration);
          if (diff <= 3) score += 60;
          else if (diff <= 10) score += 30;
        }
        if (x.syncedLyrics) score += 20;
        if (x.plainLyrics) score += 5;
        return { x, score };
      });
      scored.sort((a, b) => b.score - a.score);
      const best = scored[0].x;

      return {
        ok: true,
        attempts,
        matched: `${best.trackName} / ${best.artistName} / ${best.duration}s`,
        lyric: best.syncedLyrics || best.plainLyrics || "",
        synced: !!best.syncedLyrics,
      };
    }
  }
  return { ok: false, error: "no match", attempts };
}

async function queryNetEase(item) {
  const candidates = buildTitleCandidates(item.title);
  const artist = item.artist && item.artist !== "Unknown" ? item.artist : "";
  let attempts = 0;

  for (const track of candidates.slice(0, 2)) {
    const kw = [track, artist].filter(Boolean).join(" ");
    attempts++;
    const url = new URL("https://music.163.com/api/search/get");
    url.searchParams.set("s", kw);
    url.searchParams.set("type", "1");
    url.searchParams.set("limit", "5");

    let json;
    try {
      json = await fetchJson(url.toString(), { Referer: "https://music.163.com/" });
    } catch (e) {
      return { ok: false, error: `163 search ${e.message}`, attempts };
    }

    const songs = json?.result?.songs || [];
    if (!songs.length) continue;

    const picked =
      songs.find((s) => norm(s.name) === norm(track)) ||
      songs.find((s) => norm(s.name).includes(norm(track))) ||
      songs[0];

    attempts++;
    const lyricUrl = new URL("https://music.163.com/api/song/lyric");
    lyricUrl.searchParams.set("id", String(picked.id));
    lyricUrl.searchParams.set("lv", "1");
    lyricUrl.searchParams.set("kv", "1");
    lyricUrl.searchParams.set("tv", "-1");

    let lyricJson;
    try {
      lyricJson = await fetchJson(lyricUrl.toString(), { Referer: "https://music.163.com/" });
    } catch (e) {
      return { ok: false, error: `163 lyric ${e.message}`, attempts };
    }

    const lyric = lyricJson?.lrc?.lyric || "";
    if (!lyric) continue;

    return {
      ok: true,
      attempts,
      matched: `${picked.name} / ${(picked.artists || []).map((a) => a.name).join(",")}`,
      lyric,
      synced: /\[\d{1,2}:\d{2}/.test(lyric),
    };
  }
  return { ok: false, error: "no match", attempts };
}

function preview(s) {
  return String(s || "").replace(/\s+/g, " ").slice(0, 90);
}

async function main() {
  const onlyArg = process.argv.find((a) => a.startsWith("--only="));
  const only = onlyArg ? onlyArg.slice(7) : null;
  const cases = only ? CASES.filter((c) => c.title.includes(only)) : CASES;

  console.log(`测试 ${cases.length} 首歌，Node ${process.version}\n`);

  for (const item of cases) {
    console.log(`── ${item.title}  [artist=${item.artist}, dur=${item.duration}]`);

    const t0 = Date.now();
    const lr = await queryLrcLib(item);
    const t1 = Date.now();
    if (lr.ok) {
      console.log(`  LrcLib ✅ (${t1 - t0}ms, ${lr.attempts} 次请求) → ${lr.matched}`);
      console.log(`     synced=${lr.synced} len=${lr.lyric.length} | ${preview(lr.lyric)}`);
    } else {
      console.log(`  LrcLib ❌ (${t1 - t0}ms) ${lr.error}`);
    }

    const t2 = Date.now();
    const ne = await queryNetEase(item);
    const t3 = Date.now();
    if (ne.ok) {
      console.log(`  163    ✅ (${t3 - t2}ms, ${ne.attempts} 次请求) → ${ne.matched}`);
      console.log(`     synced=${ne.synced} len=${ne.lyric.length} | ${preview(ne.lyric)}`);
    } else {
      console.log(`  163    ❌ (${t3 - t2}ms) ${ne.error}`);
    }

    const verdict = lr.ok && ne.ok ? "双源命中" : lr.ok ? "仅 LrcLib" : ne.ok ? "仅 163" : "都未命中";
    console.log(`  → ${verdict}\n`);
  }
}

main().catch((e) => {
  console.error("测试脚本自身异常:", e);
  process.exit(1);
});