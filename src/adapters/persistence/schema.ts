import { sql } from 'drizzle-orm'
import {
  check,
  date,
  doublePrecision,
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'
import { CITIES, FIELD_TYPES } from '../../domain/field.js'

const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull()

export const owners = pgTable('owners', {
  id: uuid('id').primaryKey(),
  businessName: text('business_name').notNull(),
  contactName: text('contact_name').notNull(),
  phone: text('phone').notNull(),
  email: text('email').notNull(),
  consentAt: timestamp('consent_at', { withTimezone: true }).notNull(),
  createdAt: createdAt(),
})

export const fields = pgTable(
  'fields',
  {
    id: uuid('id').primaryKey(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => owners.id),
    name: text('name').notNull(),
    type: text('type', { enum: FIELD_TYPES }).notNull(),
    // Every field was in Tacna before cities existed.
    city: text('city', { enum: CITIES }).notNull().default('tacna'),
    address: text('address').notNull(),
    lat: doublePrecision('lat').notNull(),
    lng: doublePrecision('lng').notNull(),
    status: text('status', { enum: ['pending', 'approved', 'rejected'] }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index('fields_status_idx').on(t.status),
    check(
      'fields_type_check',
      sql`${t.type} in ('futbol-6', 'futbol-7', 'futbol-8', 'futbol-9', 'futbol-11')`,
    ),
    check('fields_city_check', sql`${t.city} in ('tacna', 'lima')`),
    check('fields_status_check', sql`${t.status} in ('pending', 'approved', 'rejected')`),
  ],
)

export const bookings = pgTable(
  'bookings',
  {
    id: uuid('id').primaryKey(),
    fieldId: uuid('field_id')
      .notNull()
      .references(() => fields.id),
    date: date('date', { mode: 'string' }).notNull(),
    time: text('time').notNull(),
    fullName: text('full_name').notNull(),
    phone: text('phone').notNull(),
    email: text('email').notNull(),
    notes: text('notes').notNull(),
    status: text('status', { enum: ['pending', 'confirmed', 'cancelled'] }).notNull(),
    consentAt: timestamp('consent_at', { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    // R7: the database itself refuses a second confirmed booking for a slot.
    uniqueIndex('bookings_confirmed_slot_idx')
      .on(t.fieldId, t.date, t.time)
      .where(sql`${t.status} = 'confirmed'`),
    check('bookings_status_check', sql`${t.status} in ('pending', 'confirmed', 'cancelled')`),
  ],
)
