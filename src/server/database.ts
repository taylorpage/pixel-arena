import { readdir, readFile } from 'node:fs/promises';
import { Pool, type PoolClient } from 'pg';
import type { Character } from '../shared/items.js';

export type AccountSession = { id: string; email: string; character: Character | null };

let pool: Pool | undefined;

export function database() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL must be set.');
  if (!pool) {
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
    // Without a listener, losing an idle connection (a database restart, say) would crash the server.
    pool.on('error', error => console.error('Lost an idle database connection.', error.message));
  }
  return pool;
}

export async function transaction<T>(work: (db: PoolClient) => Promise<T>): Promise<T> {
  const client = await database().connect();
  let broken: Error | undefined;
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    // A connection that cannot roll back must not go back into the pool.
    await client.query('ROLLBACK').catch((rollbackError: Error) => { broken = rollbackError; });
    throw error;
  } finally {
    client.release(broken);
  }
}

// Runs each file in migrations/ once, in name order. Never edit one that has been released: add another.
export async function initializeDatabase() {
  const folder = new URL('./migrations/', import.meta.url);
  const files = (await readdir(folder)).filter(f => f.endsWith('.sql')).sort();
  await transaction(async db => {
    await db.query('SELECT pg_advisory_xact_lock(726101)'); // servers starting together take turns
    await db.query('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())');
    const { rows } = await db.query<{ name: string }>('SELECT name FROM schema_migrations');
    for (const name of files.filter(f => !rows.some(r => r.name === f))) {
      await db.query(await readFile(new URL(name, folder), 'utf8'));
      await db.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name]);
    }
  });
}

export async function closeDatabase() {
  if (pool) await pool.end();
}
