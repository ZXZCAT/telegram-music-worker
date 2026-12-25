// @ts-ignore — 通过 wrangler.toml Text rule 纯文本注入
import templateRaw from "./telegram-music.txt";
// @ts-ignore — 独立歌词插件模板
import lyricTemplateRaw from "./telegram-music-lyric.txt";

const template: string = templateRaw as unknown as string;
const lyricTemplate: string = lyricTemplateRaw as unknown as string;

const DEFAULT_APP_VERSION = ">=0.1.0";

export const PLUGIN_VERSION = DEFAULT_APP_VERSION;
export const LYRIC_PLUGIN_VERSION = "0.1.0";

export function buildPluginCode(origin: string, appVersion?: string): string {
  return template
    .replaceAll("{{WORKER_ORIGIN}}", origin)
    .replaceAll("{{MF_APP_VERSION}}", appVersion || DEFAULT_APP_VERSION);
}

export function renderPluginJs(
  origin: string,
  appVersion: string = PLUGIN_VERSION
): string {
  return buildPluginCode(origin, appVersion);
}

export function renderLyricPluginJs(
  origin: string,
  appVersion?: string
): string {
  return lyricTemplate
    .replaceAll("{{WORKER_ORIGIN}}", origin)
    .replaceAll("{{MF_APP_VERSION}}", appVersion || DEFAULT_APP_VERSION);
}