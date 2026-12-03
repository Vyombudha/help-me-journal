import { createMiddleware } from "hono/factory";
import type { AppEnv } from "../types/hono.js";
import { env } from "cloudflare:workers";
import { AppError } from "../errors/AppError.js";

export const apiLimiter = createMiddleware<AppEnv>(async (c, next) => {
  const userId = c.get("userId");
  const { success } = await env.MY_RATE_LIMITER.limit({
    key: userId,
  });
  if (!success) {
    throw new AppError("Rate Limit Exceeded", 429);
  }
  await next();
});
