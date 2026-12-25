import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { env } from "../config/env.js";

const { Pool } = pg;

export const pool = env.DATABASE_URL
  ? new Pool({
      connectionString: env.DATABASE_URL,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    })
  : null;

export const db = pool ? drizzle(pool) : null;

export async function checkDatabaseConnection() {
  if (!pool) {
    return { configured: false, reachable: false };
  }

  try {
    await pool.query("SELECT 1");
    return { configured: true, reachable: true };
  } catch {
    return { configured: true, reachable: false };
  }
}

export async function closeDatabaseConnection() {
  if (pool) await pool.end();
}
