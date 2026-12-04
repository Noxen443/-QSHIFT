import { initTRPC } from "@trpc/server";
import superjson from "superjson";
import type { TrpcContext } from "./context.js";
import { log } from "./lib/logger.js";

// The thrown error's own message often hides the reason: Drizzle wraps a
// database failure as "Failed query: <sql>" and keeps the driver error
// (ECONNREFUSED, ER_ACCESS_DENIED_ERROR, a TLS failure...) only in `cause`,
// which Error.stack does not print. Walk the chain so the log says WHY.
function describeCauses(error: Error): string[] {
  const causes: string[] = [];
  let current: unknown = error.cause;
  while (current !== undefined && current !== null && causes.length < 5) {
    if (!(current instanceof Error)) {
      causes.push(String(current));
      break;
    }
    const code = (current as { code?: unknown }).code;
    const label = typeof code === "string" ? `${current.name} [${code}]` : current.name;
    // A wrapper that repeats the outer message adds nothing; keep its cause.
    if (current.message !== error.message) {
      causes.push(current.message ? `${label}: ${current.message}` : label);
    }
    current = current.cause;
  }
  return causes;
}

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
        cause: describeCauses(error),
        stack: error.stack,
      });
      // Never echo an unexpected failure to the browser: a database or RPC
      // error message carries the failed SQL, table names or host details.
      // The full message is in the server log above; the caller gets a stable,
      // generic text. Deliberate user-facing failures use other codes
      // (BAD_REQUEST, NOT_FOUND, SERVICE_UNAVAILABLE, ...) and pass through.
      return { ...shape, message: "Internal server error. Please try again shortly." };
    }
    // The user sees a deliberate "try again" text; the log keeps the reason
    // (a misconfigured or rate-limited RPC, for example).
    if (error.code === "SERVICE_UNAVAILABLE") {
      log.warn("trpc dependency unavailable", {
        path: shape.data?.path,
        error: error.message,
        cause: describeCauses(error),
      });
    }
    return shape;
  },
});

export const createRouter = t.router;
export const publicQuery = t.procedure;
