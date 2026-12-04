import "dotenv/config";

// Vercel does not document NODE_ENV for its Node.js functions, so production
// behaviour is also switched on by the VERCEL variable the platform always sets.
const productionRuntime = process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL);

function required(name: string): string {
  const value = process.env[name];
  if (!value && productionRuntime) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value ?? "";
}

export const env = {
  isProduction: productionRuntime,
  // The only secret the backend needs. Chain addresses and RPC URLs are read
  // where they are used (server/services/config.ts, solana.ts, rpc.ts) and are
  // optional: vault features stay "pending" until they are configured.
  databaseUrl: required("DATABASE_URL"),
};
