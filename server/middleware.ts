import { initTRPC } from "@trpc/server";
import superjson from "superjson";
import type { TrpcContext } from "./context.js";
import { log } from "./lib/logger.js";

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
});

export const createRouter = t.router;

const loggingMiddleware = t.middleware(async ({ path, type, next }) => {
  const start = Date.now();
  const result = await next();
  const durationMs = Date.now() - start;
  if (result.ok) {
    log.info("tRPC procedure", { path, type, durationMs, ok: true });
  } else {
    log.error("tRPC procedure", { path, type, durationMs, ok: false, error: result.error.message });
  }
  return result;
});

export const publicQuery = t.procedure.use(loggingMiddleware);
