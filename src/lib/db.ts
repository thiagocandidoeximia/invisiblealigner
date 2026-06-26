import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (!url && process.env.NODE_ENV === "production") {
  console.warn("DATABASE_URL not set — DB queries will throw at runtime");
}

const globalForPool = globalThis as unknown as { __pgPool?: Pool };
const pool =
  globalForPool.__pgPool ??
  new Pool({
    connectionString: url,
    // Self-hosted Postgres in docker-compose: no TLS; managed: TLS via URL.
    ssl: url?.includes("sslmode=require") ? { rejectUnauthorized: false } : undefined,
    max: Number(process.env.DATABASE_POOL_MAX ?? 10),
  });
if (process.env.NODE_ENV !== "production") globalForPool.__pgPool = pool;

export const db = drizzle(pool, { schema });
export type DB = typeof db;
