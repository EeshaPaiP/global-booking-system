import { readFileSync } from 'fs';
import { Pool } from 'pg';

function loadDatabaseUrl(envPath = '.env.local') {
  try {
    const contents = readFileSync(envPath, 'utf8');
    const line = contents.split(/\r?\n/).find((entry) => entry.startsWith('DATABASE_URL='));
    if (!line) return undefined;
    return line.slice('DATABASE_URL='.length).trim().replace(/^"|"$/g, '');
  } catch {
    return undefined;
  }
}

const connectionString = process.env.DATABASE_URL || loadDatabaseUrl();

if (!connectionString) {
  console.error('DATABASE_URL not found. Set it in the environment or .env.local.');
  process.exit(2);
}

const pool = new Pool({
  connectionString,
  connectionTimeoutMillis: 10000,
  ssl: { rejectUnauthorized: false },
});

try {
  const schema = readFileSync('db/schema.sql', 'utf8');
  await pool.query(schema);
  console.log('Database schema is ready.');
} catch (error) {
  console.error('Migration failed:');
  console.error(error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
