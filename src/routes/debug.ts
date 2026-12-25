import { Hono } from "hono";
import type { Env } from "../types";

const app = new Hono<{ Bindings: Env }>();

app.get("/debug", (c) => {
  const queryToken = c.req.query("token") || "";
  const headerToken = (c.req.header("Authorization") || "")
    .replace(/^Bearer\s+/i, "")
    .trim();

  const secret = c.env.AUTH_SECRET;
  const secretSet = !!secret;
  const secretLength = secret?.length ?? 0;
  const queryMatch = secretSet && queryToken === secret;
  const headerMatch = secretSet && headerToken === secret;

  return c.json({
    AUTH_SECRET_defined: secretSet,
    AUTH_SECRET_length: secretLength,
    query_token_received: queryToken
      ? `"${queryToken}" (${queryToken.length} chars)`
      : "(empty)",
    header_token_received: headerToken
      ? `"${headerToken}" (${headerToken.length} chars)`
      : "(empty)",
    query_token_matches: queryMatch,
    header_token_matches: headerMatch,
    verdict:
      queryMatch || headerMatch
        ? "✅ 会通过鉴权"
        : "❌ 不会通过鉴权",
  });
});

export default app;