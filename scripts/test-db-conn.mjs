import { readFileSync } from 'fs';
import { Pool } from 'pg';

function loadDatabaseUrl(envPath = '.env.local') {
  try {
    const contents = readFileSync(envPath, 'utf8');
    const line = contents.split(/\r?\n/).find(l => l.startsWith('DATABASE_URL='));
    if (!line) return undefined;
    const [, raw] = line.split('=');
    return raw.replace(/^"|"$/g, '');
  } catch {
    return undefined;
  }
}

const connectionString = loadDatabaseUrl();
if (!connectionString) {
  console.error('DATABASE_URL not found in .env.local');
  process.exit(2);
}

const pool = new Pool({
  connectionString,
  connectionTimeoutMillis: 10000,
  ssl: { rejectUnauthorized: false },
});

console.log('Attempting to connect to Postgres...');

(async () => {
  try {
    const client = await pool.connect();
    console.log('Connected successfully. Server version:', (await client.query('SHOW server_version')).rows[0]);
    client.release();
    await pool.end();
    process.exit(0);
  } catch (err) {
    console.error('Connection failed:');
    console.error(err);
    try { await pool.end(); } catch {}
    process.exit(1);
  }
})();
