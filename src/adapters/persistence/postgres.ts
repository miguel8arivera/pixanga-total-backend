import { and, eq, inArray } from 'drizzle-orm'
import type { BookingRepository, FieldRepository } from '../../application/ports.js'
import { DomainError } from '../../domain/errors.js'
import type { Database } from './database.js'
import { bookings, fields, owners } from './schema.js'

// Ids arrive from the outside: anything that is not a UUID simply does not exist.
const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)

function isSlotConflict(error: unknown): boolean {
  const cause = error instanceof Error ? error.cause : undefined
  const { code, constraint } = (cause ?? {}) as { code?: string; constraint?: string }
  return code === '23505' && constraint === 'bookings_confirmed_slot_idx'
}

export function postgresFields(db: Database): FieldRepository {
  return {
    async saveRegistration(owner, field) {
      await db.transaction(async (tx) => {
        await tx.insert(owners).values(owner)
        await tx.insert(fields).values(field)
      })
    },
    async findById(id) {
      if (!isUuid(id)) return undefined
      const [field] = await db.select().from(fields).where(eq(fields.id, id))
      return field
    },
    findByStatus(status) {
      return db.select().from(fields).where(eq(fields.status, status)).orderBy(fields.createdAt)
    },
    async findOwners(ids) {
      return db.select().from(owners).where(inArray(owners.id, ids))
    },
    async update(field) {
      await db.update(fields).set(field).where(eq(fields.id, field.id))
    },
  }
}

export function postgresBookings(db: Database): BookingRepository {
  return {
    async findById(id) {
      if (!isUuid(id)) return undefined
      const [booking] = await db.select().from(bookings).where(eq(bookings.id, id))
      return booking
    },
    findAll() {
      return db.select().from(bookings).orderBy(bookings.createdAt)
    },
    async hasConfirmed(fieldId, date, time) {
      const found = await db
        .select({ id: bookings.id })
        .from(bookings)
        .where(
          and(
            eq(bookings.fieldId, fieldId),
            eq(bookings.date, date),
            eq(bookings.time, time),
            eq(bookings.status, 'confirmed'),
          ),
        )
        .limit(1)
      return found.length > 0
    },
    async save(booking) {
      try {
        await db
          .insert(bookings)
          .values(booking)
          .onConflictDoUpdate({ target: bookings.id, set: booking })
      } catch (error) {
        if (isSlotConflict(error)) {
          throw new DomainError('SLOT_TAKEN', 'That time is already booked.')
        }
        throw error
      }
    },
  }
}
