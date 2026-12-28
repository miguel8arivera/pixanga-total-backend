import { randomUUID } from 'node:crypto'
import { createRouter } from './adapters/http/router.js'
import type { Database } from './adapters/persistence/database.js'
import { postgresBookings, postgresFields } from './adapters/persistence/postgres.js'
import { bookingUseCases } from './application/bookings.js'
import { fieldUseCases } from './application/fields.js'

export function createApp(db: Database) {
  const clock = { now: () => new Date() }
  const ids = { next: () => randomUUID() }
  const fields = postgresFields(db)
  return createRouter({
    fields: fieldUseCases(fields, clock, ids),
    bookings: bookingUseCases(postgresBookings(db), fields, clock, ids),
  })
}
