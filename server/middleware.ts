import { initTRPC } from "@trpc/server";
import superjson from "superjson";
import type { TrpcContext } from "./context.js";
import { log } from "./lib/logger.js";

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
  // G9: a procedure that throws never reaches app.onError — the tRPC fetch
  // adapter catches it and returns its own 500 JSON, so the Hono error handler
  // is bypassed entirely. That left the most common real failure (a mutation
  // 500ing) with NO structured record in app.log on the server side; it only
  // appeared if the caller happened to log it in its own catch. This hook is the
  // missing server-side safety net. INTERNAL_SERVER_ERROR only: a thrown
  // TRPCError like UNAUTHORIZED is a deliberate business answer, not a crash,
  // and logging those would drown the file.
  errorFormatter({ shape, error }) {
    if (error.code === "INTERNAL_SERVER_ERROR") {
      log.error("trpc procedure failed", {
        path: shape.data?.path,
        code: error.code,
        error: error.message,
        stack: error.stack,
      });
      // Never echo an unexpected failure to the browser: a database or RPC
      // error message carries the failed SQL, table names or host details.
      // The full message is in the server log above; the caller gets a stable,
      // generic text. Deliberate user-facing failures use other codes
      // (BAD_REQUEST, NOT_FOUND, SERVICE_UNAVAILABLE, ...) and pass through.
      return { ...shape, message: "Internal server error. Please try again shortly." };
    }
    return shape;
  },
});

export const createRouter = t.router;
export const publicQuery = t.procedure;
