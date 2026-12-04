import { createRouter, publicQuery } from "./middleware.js";
import { qshiftRouter } from "./qshiftRouter.js";

export const appRouter = createRouter({
  ping: publicQuery.query(() => ({ ok: true, ts: Date.now() })),
  qshift: qshiftRouter,
});

export type AppRouter = typeof appRouter;
