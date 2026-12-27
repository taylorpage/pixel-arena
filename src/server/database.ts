import { readFile } from 'node:fs/promises';
import { Pool } from 'pg';

export type Character = { id: string; name: string; level: number; shield: boolean };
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

export async function initializeDatabase() {
  const schema = await readFile(new URL('./schema.sql', import.meta.url), 'utf8');
  await database().query(schema);
}

export async function closeDatabase() {
  if (pool) await pool.end();
}
