import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import pg from 'pg'

export type Database = NodePgDatabase

export function connect(url: string): { db: Database; close(): Promise<void> } {
  const pool = new pg.Pool({ connectionString: url, connectionTimeoutMillis: 10_000 })
  // Neon closes idle connections. Without a listener that error would end the process;
  // the pool already discards the connection and opens another one when needed.
  pool.on('error', (error) => console.warn('Idle database connection closed', error.name))
  return { db: drizzle(pool), close: () => pool.end() }
}

/** Applies the pending SQL migrations from ./drizzle. */
export function runMigrations(db: Database): Promise<void> {
  return migrate(db, { migrationsFolder: 'drizzle' })
}
