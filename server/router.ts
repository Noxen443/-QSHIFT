import { createRouter, publicQuery } from "./middleware.js";
import { qshiftRouter } from "./qshiftRouter.js";
import { telegramRouter } from "./telegramRouter.js";

export const appRouter = createRouter({
  ping: publicQuery.query(() => ({ ok: true, ts: Date.now() })),
  qshift: qshiftRouter,
  telegram: telegramRouter,
});

export type AppRouter = typeof appRouter;
