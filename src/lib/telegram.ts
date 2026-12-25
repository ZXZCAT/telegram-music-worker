import type { Env } from "../types";

export function tgBase(env: Env): string {
  return (env.TELEGRAM_API_SERVER || "https://api.telegram.org").replace(/\/$/, "");
}

export function tgApiUrl(env: Env, method: string): string {
  return `${tgBase(env)}/bot${env.TELEGRAM_BOT_TOKEN}/${method}`;
}

export function tgFileUrl(env: Env, filePath: string): string {
  return `${tgBase(env)}/file/bot${env.TELEGRAM_BOT_TOKEN}/${filePath}`;
}

/**
 * 支持 TELEGRAM_CHAT_ID 用逗号分隔多个 chat。
 * 返回的数组为空表示未配置（webhook 侧按“放行所有 chat”处理以保持旧行为）。
 */
export function getAllowedChatIds(env: Env): string[] {
  return (env.TELEGRAM_CHAT_ID || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}