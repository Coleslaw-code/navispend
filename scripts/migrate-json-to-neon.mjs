// Migrates your existing local data to Neon.
// Run AFTER db-setup.mjs:
//   node scripts/migrate-json-to-neon.mjs
import { neon } from '@neondatabase/serverless';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dir = dirname(fileURLToPath(import.meta.url));

try {
  const env = readFileSync(join(__dir, '../.env.local'), 'utf-8');
  for (const line of env.split('\n')) {
    const [k, ...v] = line.split('=');
    if (k && v.length) process.env[k.trim()] = v.join('=').trim();
  }
} catch { /* ignore */ }

if (!process.env.DATABASE_URL) {
  console.error('❌  DATABASE_URL not set.');
  process.exit(1);
}

const dbFile = join(__dir, '../data/navispend.json');
let data;
try {
  data = JSON.parse(readFileSync(dbFile, 'utf-8'));
} catch {
  console.error('❌  No local data found at data/navispend.json');
  process.exit(1);
}

const sql = neon(process.env.DATABASE_URL);

console.log(`Migrating ${data.users.length} users and ${data.transactions.length} transactions…`);

// Migrate users, track old id → new id
const idMap = {};
for (const u of data.users) {
  const [row] = await sql`
    INSERT INTO users (email, password_hash, name, monthly_budget, created_at)
    VALUES (${u.email}, ${u.password_hash}, ${u.name}, ${u.monthly_budget}, ${u.created_at})
    ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
    RETURNING id
  `;
  idMap[u.id] = row.id;
  console.log(`  ✓ user: ${u.email}`);
}

// Migrate transactions
let txCount = 0;
for (const t of data.transactions) {
  const newUserId = idMap[t.user_id];
  if (!newUserId) { console.warn(`  ⚠ skipping tx ${t.id} — user ${t.user_id} not found`); continue; }
  await sql`
    INSERT INTO transactions
      (user_id, amount, category, date, store_name, location_address, latitude, longitude, receipt_data, notes, created_at)
    VALUES
      (${newUserId}, ${t.amount}, ${t.category}, ${t.date}, ${t.store_name ?? null},
       ${t.location_address ?? null}, ${t.latitude ?? null}, ${t.longitude ?? null},
       ${t.receipt_data ?? null}, ${t.notes ?? null}, ${t.created_at})
  `;
  txCount++;
}

console.log(`✅  Migrated ${txCount} transactions.`);
