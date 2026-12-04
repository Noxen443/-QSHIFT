import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import { env } from "../lib/env.js";
import * as schema from "../../db/schema.js";
import * as relations from "../../db/relations.js";

let _db: ReturnType<typeof drizzle> | null = null;

export function getDb() {
  if (!_db) {
    if (!env.databaseUrl) {
      throw new Error("DATABASE_URL is not configured");
    }
    const pool = mysql.createPool(env.databaseUrl);
    _db = drizzle(pool, { schema: { ...schema, ...relations }, mode: "default" });
  }
  return _db;
}
