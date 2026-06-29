import { neon, NeonQueryFunction } from '@neondatabase/serverless';

let _sql: NeonQueryFunction<false, false> | null = null;
function sql(): NeonQueryFunction<false, false> {
  if (!_sql) _sql = neon(process.env.DATABASE_URL!);
  return _sql;
}

// ── Types ────────────────────────────────────────────────────────────────

export interface UserRecord {
  id: number;
  email: string;
  password_hash: string;
  name: string;
  monthly_budget: number;
  created_at: string;
}

export interface TransactionRecord {
  id: number;
  user_id: number;
  amount: number;
  category: string;
  date: string;
  store_name: string | null;
  location_address: string | null;
  latitude: number | null;
  longitude: number | null;
  receipt_data: string | null;
  notes: string | null;
  created_at: string;
}

export type TransactionPublic = Omit<TransactionRecord, 'receipt_data'>;

type Row = Record<string, unknown>;

function toStr(v: unknown): string {
  if (v instanceof Date) return v.toISOString();
  return String(v ?? '');
}

function rowToUser(r: Row): UserRecord {
  return {
    id: r.id as number,
    email: r.email as string,
    password_hash: r.password_hash as string,
    name: r.name as string,
    monthly_budget: Number(r.monthly_budget),
    created_at: toStr(r.created_at),
  };
}

function rowToTxPublic(r: Row): TransactionPublic {
  return {
    id: r.id as number,
    user_id: r.user_id as number,
    amount: Number(r.amount),
    category: r.category as string,
    date: r.date as string,
    store_name: (r.store_name as string) ?? null,
    location_address: (r.location_address as string) ?? null,
    latitude: r.latitude != null ? Number(r.latitude) : null,
    longitude: r.longitude != null ? Number(r.longitude) : null,
    notes: (r.notes as string) ?? null,
    created_at: toStr(r.created_at),
  };
}

function rowToTxRecord(r: Row): TransactionRecord {
  return { ...rowToTxPublic(r), receipt_data: (r.receipt_data as string) ?? null };
}

// ── Schema init (run via scripts/db-setup.mjs) ───────────────────────────

export async function initSchema() {
  await sql()`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      monthly_budget REAL NOT NULL DEFAULT 2000,
      created_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
    )
  `;
  await sql()`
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
  await sql()`CREATE INDEX IF NOT EXISTS idx_transactions_user_date ON transactions(user_id, date)`;
}

// ── Users ────────────────────────────────────────────────────────────────

export async function getUserByEmail(email: string): Promise<UserRecord | null> {
  const rows = await sql()`SELECT * FROM users WHERE email = ${email} LIMIT 1`;
  return rows[0] ? rowToUser(rows[0] as Row) : null;
}

export async function getUserById(id: number): Promise<UserRecord | null> {
  const rows = await sql()`SELECT * FROM users WHERE id = ${id} LIMIT 1`;
  return rows[0] ? rowToUser(rows[0] as Row) : null;
}

export async function createUser(input: Omit<UserRecord, 'id' | 'created_at'>): Promise<UserRecord> {
  const rows = await sql()`
    INSERT INTO users (email, password_hash, name, monthly_budget)
    VALUES (${input.email}, ${input.password_hash}, ${input.name}, ${input.monthly_budget})
    RETURNING *
  `;
  return rowToUser(rows[0] as Row);
}

export async function updateUser(userId: number, updates: { name?: string; monthly_budget?: number }): Promise<UserRecord | null> {
  const rows = await sql()`
    UPDATE users
    SET name = COALESCE(${updates.name ?? null}, name),
        monthly_budget = COALESCE(${updates.monthly_budget ?? null}, monthly_budget)
    WHERE id = ${userId}
    RETURNING *
  `;
  return rows[0] ? rowToUser(rows[0] as Row) : null;
}

// ── Transactions ─────────────────────────────────────────────────────────

export async function getTransactions(userId: number, month?: string): Promise<TransactionPublic[]> {
  const rows = month
    ? await sql()`
        SELECT id, user_id, amount, category, date, store_name, location_address,
               latitude, longitude, notes, created_at
        FROM transactions
        WHERE user_id = ${userId} AND date LIKE ${month + '%'}
        ORDER BY date DESC, created_at DESC
      `
    : await sql()`
        SELECT id, user_id, amount, category, date, store_name, location_address,
               latitude, longitude, notes, created_at
        FROM transactions
        WHERE user_id = ${userId}
        ORDER BY date DESC, created_at DESC
      `;
  return (rows as Row[]).map(rowToTxPublic);
}

export async function getTransactionById(id: number, userId: number): Promise<TransactionRecord | null> {
  const rows = await sql()`SELECT * FROM transactions WHERE id = ${id} AND user_id = ${userId} LIMIT 1`;
  return rows[0] ? rowToTxRecord(rows[0] as Row) : null;
}

export async function createTransaction(input: Omit<TransactionRecord, 'id' | 'created_at'>): Promise<TransactionPublic> {
  const rows = await sql()`
    INSERT INTO transactions
      (user_id, amount, category, date, store_name, location_address, latitude, longitude, receipt_data, notes)
    VALUES
      (${input.user_id}, ${input.amount}, ${input.category}, ${input.date},
       ${input.store_name}, ${input.location_address}, ${input.latitude}, ${input.longitude},
       ${input.receipt_data}, ${input.notes})
    RETURNING id, user_id, amount, category, date, store_name, location_address,
              latitude, longitude, notes, created_at
  `;
  return rowToTxPublic(rows[0] as Row);
}

export async function updateTransaction(
  id: number,
  userId: number,
  updates: Partial<Pick<TransactionRecord, 'amount' | 'category' | 'date' | 'store_name' | 'location_address' | 'latitude' | 'longitude' | 'notes'>>
): Promise<TransactionPublic | null> {
  const rows = await sql()`
    UPDATE transactions SET
      amount            = COALESCE(${updates.amount ?? null}, amount),
      category          = COALESCE(${updates.category ?? null}, category),
      date              = COALESCE(${updates.date ?? null}, date),
      store_name        = ${updates.store_name ?? null},
      location_address  = ${updates.location_address ?? null},
      latitude          = ${updates.latitude ?? null},
      longitude         = ${updates.longitude ?? null},
      notes             = ${updates.notes ?? null}
    WHERE id = ${id} AND user_id = ${userId}
    RETURNING id, user_id, amount, category, date, store_name, location_address,
              latitude, longitude, notes, created_at
  `;
  return rows[0] ? rowToTxPublic(rows[0] as Row) : null;
}

export async function deleteTransaction(id: number, userId: number): Promise<boolean> {
  const rows = await sql()`
    DELETE FROM transactions WHERE id = ${id} AND user_id = ${userId} RETURNING id
  `;
  return rows.length > 0;
}

// ── Budget ───────────────────────────────────────────────────────────────

export async function getBudgetSummary(userId: number, month: string) {
  const userRows = await sql()`SELECT monthly_budget FROM users WHERE id = ${userId}`;
  const monthly_budget: number = userRows[0] ? Number((userRows[0] as Row).monthly_budget) : 2000;

  const [spentRow] = await sql()`
    SELECT COALESCE(SUM(amount), 0) AS total FROM transactions
    WHERE user_id = ${userId} AND date LIKE ${month + '%'}
  `;
  const total_spent = Number((spentRow as Row).total ?? 0);

  const catRows = await sql()`
    SELECT category, SUM(amount) AS total, COUNT(*)::int AS count
    FROM transactions
    WHERE user_id = ${userId} AND date LIKE ${month + '%'}
    GROUP BY category ORDER BY total DESC
  `;
  const category_breakdown = (catRows as Row[]).map(r => ({
    category: r.category as string,
    total: Number(r.total),
    count: Number(r.count),
  }));

  const remaining = monthly_budget - total_spent;
  const percentage_used = monthly_budget > 0 ? Math.min((total_spent / monthly_budget) * 100, 100) : 0;
  return { monthly_budget, total_spent, remaining, percentage_used, category_breakdown, month };
}

// ── Analytics ─────────────────────────────────────────────────────────────

export async function getMonthlyTotals(userId: number, count = 6) {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() - (count - 1), 1);
  const startStr = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-01`;

  const rows = await sql()`
    SELECT date, amount FROM transactions
    WHERE user_id = ${userId} AND date >= ${startStr}
  `;
  const monthMap: Record<string, { total: number; count: number }> = {};
  for (const r of rows as Row[]) {
    const m = (r.date as string).slice(0, 7);
    if (!monthMap[m]) monthMap[m] = { total: 0, count: 0 };
    monthMap[m].total += Number(r.amount);
    monthMap[m].count++;
  }
  const result = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
    result.push({ month, label, total: monthMap[month]?.total ?? 0, count: monthMap[month]?.count ?? 0 });
  }
  return result;
}

export async function getTopMerchants(userId: number, month?: string, limit = 8) {
  const rows = month
    ? await sql()`
        SELECT store_name, SUM(amount) AS total, COUNT(*)::int AS count
        FROM transactions
        WHERE user_id = ${userId} AND store_name IS NOT NULL AND date LIKE ${month + '%'}
        GROUP BY store_name ORDER BY total DESC LIMIT ${limit}
      `
    : await sql()`
        SELECT store_name, SUM(amount) AS total, COUNT(*)::int AS count
        FROM transactions
        WHERE user_id = ${userId} AND store_name IS NOT NULL
        GROUP BY store_name ORDER BY total DESC LIMIT ${limit}
      `;
  return (rows as Row[]).map(r => ({
    store_name: r.store_name as string,
    total: Number(r.total),
    count: Number(r.count),
  }));
}

export async function getAnalyticsStats(userId: number, month: string) {
  const userRows = await sql()`SELECT monthly_budget FROM users WHERE id = ${userId}`;
  const monthly_budget = userRows[0] ? Number((userRows[0] as Row).monthly_budget) : 2000;

  const txRows = await sql()`
    SELECT amount, store_name, category, date FROM transactions
    WHERE user_id = ${userId} AND date LIKE ${month + '%'}
  ` as Row[];

  const total_spent = txRows.reduce((s, r) => s + Number(r.amount), 0);
  const transaction_count = txRows.length;

  const now = new Date();
  const [year, mon] = month.split('-').map(Number);
  const isCurrentMonth = now.getFullYear() === year && now.getMonth() + 1 === mon;
  const daysElapsed = isCurrentMonth ? now.getDate() : new Date(year, mon, 0).getDate();
  const avg_per_day = daysElapsed > 0 ? total_spent / daysElapsed : 0;

  const biggest = txRows.reduce<Row | null>((max, r) => !max || Number(r.amount) > Number(max.amount) ? r : max, null);

  const prevDate = new Date(year, mon - 2, 1);
  const prevMonth = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;
  const [prevRow] = await sql()`
    SELECT COALESCE(SUM(amount), 0) AS total FROM transactions
    WHERE user_id = ${userId} AND date LIKE ${prevMonth + '%'}
  `;
  const prev_total = Number((prevRow as Row).total ?? 0);
  const vs_last_month = prev_total > 0 ? ((total_spent - prev_total) / prev_total) * 100 : null;

  return {
    total_spent, transaction_count, avg_per_day, monthly_budget,
    biggest: biggest ? { store_name: biggest.store_name as string | null, amount: Number(biggest.amount), category: biggest.category as string } : null,
    vs_last_month, prev_total,
  };
}
