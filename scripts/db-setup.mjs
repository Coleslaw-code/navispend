// Run once after creating your Neon project:
//   node scripts/db-setup.mjs
import { neon } from '@neondatabase/serverless';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dir = dirname(fileURLToPath(import.meta.url));

// Load .env.local manually since we're outside Next.js
try {
  const env = readFileSync(join(__dir, '../.env.local'), 'utf-8');
  for (const line of env.split('\n')) {
    const [k, ...v] = line.split('=');
    if (k && v.length) process.env[k.trim()] = v.join('=').trim();
  }
} catch { /* .env.local may not exist in CI */ }

if (!process.env.DATABASE_URL) {
  console.error('❌  DATABASE_URL not set. Add it to .env.local first.');
  process.exit(1);
}

const sql = neon(process.env.DATABASE_URL);

console.log('Creating tables…');

await sql`
  CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    name TEXT NOT NULL,
    monthly_budget REAL NOT NULL DEFAULT 2000,
    created_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
  )
`;

await sql`
  CREATE TABLE IF NOT EXISTS transactions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    amount REAL NOT NULL,
    category TEXT NOT NULL DEFAULT 'Other',
    date TEXT NOT NULL,
    store_name TEXT,
    location_address TEXT,
    latitude REAL,
    longitude REAL,
    receipt_data TEXT,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
  )
`;

await sql`CREATE INDEX IF NOT EXISTS idx_transactions_user_date ON transactions(user_id, date)`;

console.log('✅  Database ready.');
