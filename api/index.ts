// Vercel serverless entry for every /api/* request.
//
// The file is api/index.ts on purpose: Vercel's zero-config router treats a
// bracketed segment such as [...path] as exactly ONE path segment (there is no
// Next.js-style catch-all outside Next.js), so /api/trpc/* would never reach the
// function. Instead, vercel.json rewrites /api/(.*) to this single function and
// Hono receives the original URL, whose routes already carry the /api prefix.
//
// The function exports the Web-standard `fetch` handler, which Vercel's Node.js
// runtime supports, so Vercel builds the Request itself and hands it to Hono.
// Do NOT go back to `handle(app)` from @hono/node-server/vercel (a classic
// (req, res) listener). For (req, res) listeners Vercel runs its request
// "helpers" first, and those read the whole body of any request that has a
// Content-Type, then replay it by patching only req.on("data" | "end") and
// req.read. The node-server adapter converts the request with
// Readable.toWeb(), which also relies on the stream's own state, so the body it
// reads is either empty (Vercel's dev launcher: tRPC mutations got no input,
// /api/log answered 400) or never finishes (production: tRPC mutations,
// /api/log and bodyless POSTs hung until the function timed out). The helpers
// are never applied to Web-standard handlers.
//
// The handler passes only the Request to Hono, so on Vercel c.env is empty:
// the HttpBindings type in server/boot.ts (c.env.incoming / c.env.outgoing)
// only holds for the local Node server started at the bottom of boot.ts.
import app from "../server/boot.js";

export default {
  fetch(request: Request): Response | Promise<Response> {
    return app.fetch(request);
  },
};
