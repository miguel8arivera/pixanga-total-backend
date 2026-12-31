import { connect, runMigrations } from './database.js'

const url = process.env.DATABASE_URL
if (!url) throw new Error('DATABASE_URL is required.')

const { db, close } = connect(url)
try {
  await runMigrations(db)
} finally {
  await close()
}
