import { createRouter, publicQuery } from "./middleware.js";
import { qshiftRouter } from "./qshiftRouter.js";
import { emailAlertsRouter } from "./emailAlertsRouter.js";

export const appRouter = createRouter({
  ping: publicQuery.query(() => ({ ok: true, ts: Date.now() })),
  qshift: qshiftRouter,
  emailAlerts: emailAlertsRouter,
});

export type AppRouter = typeof appRouter;
