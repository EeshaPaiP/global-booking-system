import { Pool } from 'pg';

const globalForPool = globalThis as unknown as { pool?: Pool };

// Always create a Pool with the desired options; in development, stash it on the
// global to enable reuse across module reloads. Overwrite any previous pool to
// ensure updated options (ssl/timeout) are applied.
const createdPool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
  ssl: process.env.NODE_ENV !== 'production' ? { rejectUnauthorized: false } : undefined,
});

export const pool = createdPool;

if (process.env.NODE_ENV !== 'production') globalForPool.pool = pool;