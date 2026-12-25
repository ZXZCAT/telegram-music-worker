import type { Context, Next } from "hono";
import type { Env } from "../types";

export async function authMiddleware(
  c: Context<{ Bindings: Env }>,
  next: Next
): Promise<Response | void> {
  const secret = c.env.AUTH_SECRET;
  if (!secret) {
    return c.json({ error: "Server misconfigured: AUTH_SECRET not set" }, 500);
  }
  const headerToken = (c.req.header("Authorization") || "")
    .replace(/^Bearer\s+/i, "").trim();
  const queryToken = c.req.query("token") || "";
  if (headerToken === secret || queryToken === secret) return next();
  return c.json({ error: "Unauthorized" }, 401);
}

// ── 以下为新增，兼容旧路由风格的辅助函数 ──

export function cors(response: Response): Response {
  const r = new Response(response.body, response);
  r.headers.set("Access-Control-Allow-Origin", "*");
  r.headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  r.headers.set(
    "Access-Control-Allow-Headers",
    "Authorization, Content-Type, Range"
  );
  return r;
}

export function jsonResp(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}