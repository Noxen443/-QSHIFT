import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { appRouter } from "./router.js";
import { createContext } from "./context.js";
import { env } from "./lib/env.js";
import { log } from "./lib/logger.js";
import { handleClientLog } from "./lib/clientlog.js";
import { REQUEST_ID_HEADER, runWithRequestId } from "./lib/requestcontext.js";

const app = new Hono();

app.use("/api/*", async (c, next) => {
  const requestId = c.req.header("x-request-id") ?? crypto.randomUUID();
  c.header(REQUEST_ID_HEADER, requestId);
  return runWithRequestId(requestId, async () => {
    const start = Date.now();
    try {
      await next();
    } finally {
      log.info("request", {
        method: c.req.method,
        path: c.req.path,
        status: c.res.status,
        durationMs: Date.now() - start,
      });
    }
  });
});

app.use(
  "/api/trpc/*",
  bodyLimit({
    maxSize: 1024 * 1024,
    onError: c => c.json({ error: "Payload too large" }, 413),
  }),
);

app.use("/api/trpc/*", async c => {
  return fetchRequestHandler({
    endpoint: "/api/trpc",
    req: c.req.raw,
    router: appRouter,
    createContext,
    onError({ error, path }) {
      log.error("tRPC request failed", { path, error: error.message, stack: error.stack });
    },
  });
});

app.post(
  "/api/log",
  bodyLimit({ maxSize: 64 * 1024, onError: c => c.body(null, 413) }),
  handleClientLog,
);

app.all("/api/*", c => c.json({ error: "Not Found" }, 404));

app.onError((err, c) => {
  log.error("Unhandled request error", { message: err.message, stack: err.stack });
  return c.json({ error: "Internal Server Error" }, 500);
});

export default app;

if (env.isProduction && !process.env.VERCEL) {
  const { serve } = await import("@hono/node-server");
  const { serveStaticFiles } = await import("./lib/vite.js");
  serveStaticFiles(app);

  const port = parseInt(process.env.PORT || "3000");
  serve({ fetch: app.fetch, port }, () => {
    log.info(`Server running on http://localhost:${port}/`);
  });
}
