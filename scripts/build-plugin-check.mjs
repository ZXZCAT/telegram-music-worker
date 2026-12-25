#!/usr/bin/env node
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));

const FILES = [
  resolve(__dirname, "../src/plugin/telegram-music.txt"),
  resolve(__dirname, "../src/plugin/telegram-music-lyric.txt"),
];

const mockRequire = (name) => {
  if (name === "axios") {
    return {
      default: { get: async () => ({ data: {} }) },
      get: async () => ({ data: {} }),
    };
  }
  return {};
};

for (const file of FILES) {
  if (!existsSync(file)) {
    console.error("❌ 插件文件缺失:", file);
    process.exit(1);
  }

  const src = readFileSync(file, "utf-8");
  const missing = ["{{WORKER_ORIGIN}}", "{{MF_APP_VERSION}}"].filter(
    (p) => !src.includes(p)
  );
  if (missing.length > 0) {
    console.error(`❌ ${file} 缺少占位符:`, missing.join(", "));
    process.exit(1);
  }

  try {
    const replaced = src
      .replaceAll("{{WORKER_ORIGIN}}", "https://example.com")
      .replaceAll("{{MF_APP_VERSION}}", "0.0.0");

    const factory = new Function("module", "exports", "require", replaced);
    const mod = { exports: {} };
    factory(mod, mod.exports, mockRequire);

    if (typeof mod.exports !== "object" || !mod.exports.platform) {
      throw new Error("未导出 platform 字段");
    }
    if (typeof mod.exports.search !== "function") {
      throw new Error("未导出 search 函数");
    }
    if (typeof mod.exports.getMediaSource !== "function") {
      throw new Error("未导出 getMediaSource 函数");
    }
    if (typeof mod.exports.getLyric !== "function") {
      throw new Error("未导出 getLyric 函数");
    }
  } catch (err) {
    console.error(`❌ ${file} 语法或结构错误:`, err.message);
    process.exit(1);
  }

  console.log("✅ 插件模板检查通过:", file);
}