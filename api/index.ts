// Vercel serverless entry for every /api/* request.
//
// The file is api/index.ts on purpose: Vercel's zero-config router treats a
// bracketed segment such as [...path] as exactly ONE path segment (there is no
// Next.js-style catch-all outside Next.js), so /api/trpc/* would never reach the
// function. Instead, vercel.json rewrites /api/(.*) to this single function and
// Hono receives the original URL, whose routes already carry the /api prefix.
//
// The Hono app is wrapped in the Node.js (req, res) adapter instead of being
// exported directly: Vercel's Node.js runtime always understands a classic
// request listener, whereas a bare Hono instance depends on the runtime
// detecting a `fetch` method.
import { handle } from "@hono/node-server/vercel";
import app from "../server/boot.js";

export default handle(app);
