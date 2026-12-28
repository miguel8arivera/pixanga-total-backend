import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import pg from 'pg'

export type Database = NodePgDatabase

export function connect(url: string): { db: Database; close(): Promise<void> } {
  const pool = new pg.Pool({ connectionString: url })
  return { db: drizzle(pool), close: () => pool.end() }
}

/** Applies the pending SQL migrations from ./drizzle. */
export function runMigrations(db: Database): Promise<void> {
  return migrate(db, { migrationsFolder: 'drizzle' })
}
