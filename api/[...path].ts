// Vercel serverless entry for every /api/* request.
//
// The Hono app is wrapped in the Node.js (req, res) adapter instead of being
// exported directly: Vercel's Node.js runtime always understands a classic
// request listener, whereas a bare Hono instance depends on the runtime
// detecting a `fetch` method. Routes inside the app already carry the /api
// prefix, so no basePath is needed here.
import { handle } from "@hono/node-server/vercel";
import app from "../server/boot.js";

export default handle(app);
