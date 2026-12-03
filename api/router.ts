import { createRouter, publicQuery } from "./middleware";
import { qshiftRouter } from "./qshiftRouter";

export const appRouter = createRouter({
  ping: publicQuery.query(() => ({ ok: true, ts: Date.now() })),
  qshift: qshiftRouter,
});

export type AppRouter = typeof appRouter;
