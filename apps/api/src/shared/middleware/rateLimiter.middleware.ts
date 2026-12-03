import { createMiddleware } from "hono/factory";
import type { AppEnv } from "../types/hono.js";
import { env } from "cloudflare:workers";

export const apiLimiter = createMiddleware<AppEnv>(async (c, next) => {
  const userId = c.get("userId");
  const { success } = await env.MY_RATE_LIMITER.limit({
    key: userId,
  });
  if (!success) {
    return new Response("Rate limit exceeded", { status: 429 });
  }
  await next();
});
