import type { MiddlewareHandler } from "hono";

// A per-IP request budget for the public API. It lives in the memory of one
// function instance, so it is a speed bump against a single script hammering
// the API (and with it the RPC quotas and database connections), not a hard
// global limit; Vercel's firewall (Pro plan) is the stronger layer.
export function rateLimit(input: { limit: number; windowMs: number }): MiddlewareHandler {
  const windows = new Map<string, { count: number; resetAt: number }>();
  return async (c, next) => {
    const now = Date.now();
    // Vercel sets x-real-ip and overwrites x-forwarded-for with the client IP,
    // so neither can be forged from outside.
    const ip = c.req.header("x-real-ip") ?? c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
    if (windows.size > 10_000) {
      for (const [key, window] of windows) if (window.resetAt <= now) windows.delete(key);
    }
    let window = windows.get(ip);
    if (!window || window.resetAt <= now) {
      window = { count: 0, resetAt: now + input.windowMs };
      windows.set(ip, window);
    }
    window.count += 1;
    if (window.count > input.limit) {
      c.header("Retry-After", String(Math.ceil((window.resetAt - now) / 1000)));
      return c.json({ error: "Too many requests. Wait a minute and try again." }, 429);
    }
    await next();
  };
}
