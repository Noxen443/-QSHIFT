import "dotenv/config";

function required(name: string): string {
  const value = process.env[name];
  if (!value && process.env.NODE_ENV === "production") {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value ?? "";
}

export const env = {
  isProduction: process.env.NODE_ENV === "production",
  // The only secret the backend needs. Chain addresses and RPC URLs are read
  // where they are used (server/services/config.ts, solana.ts, rpc.ts) and are
  // optional: vault features stay "pending" until they are configured.
  databaseUrl: required("DATABASE_URL"),
};
