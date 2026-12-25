export interface Env {
  MUSIC_KV: KVNamespace;
  AUTH_SECRET?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  TELEGRAM_API_SERVER?: string;
  MF_APP_VERSION?: string;
}

export interface SongMeta {
  id: string;
  name: string;
  artist: string;
  album: string;
  duration: number;
  file_id: string;
  mime_type: string;
  size: number;
}

export interface SongItem {
  id: string;
  name: string;
  artist: string;
  album: string;
  duration: number;
  mime_type?: string;
}

// 兼容两种命名
export type SongListItem = SongItem;

export interface TelegramAudio {
  file_id: string;
  file_name?: string;
  title?: string;
  performer?: string;
  mime_type?: string;
  duration?: number;
  file_size?: number;
}

export interface TelegramMessage {
  chat: { id: number };
  audio?: TelegramAudio;
  document?: TelegramAudio;
  caption?: string;
}

export interface TelegramUpdate {
  message?: TelegramMessage;
  channel_post?: TelegramMessage;
}