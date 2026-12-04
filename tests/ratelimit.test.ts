import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { rateLimit } from "../server/lib/ratelimit";

describe("per-IP rate limit", () => {
  it("answers 429 past the budget, per IP, until the window resets", async () => {
    const app = new Hono();
    app.use("*", rateLimit({ limit: 3, windowMs: 200 }));
    app.get("/", (c) => c.text("ok"));
    const hit = (ip: string) => app.request("/", { headers: { "x-real-ip": ip } });

    for (let i = 0; i < 3; i += 1) expect((await hit("1.1.1.1")).status).toBe(200);
    const limited = await hit("1.1.1.1");
    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).toBe("1");
    expect((await hit("2.2.2.2")).status).toBe(200);

    await new Promise((resolve) => setTimeout(resolve, 220));
    expect((await hit("1.1.1.1")).status).toBe(200);
  });
});
