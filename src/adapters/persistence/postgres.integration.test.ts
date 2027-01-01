import { randomUUID } from 'node:crypto'
import { sql } from 'drizzle-orm'
import pg from 'pg'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { bookingUseCases } from '../../application/bookings.js'
import { fieldUseCases } from '../../application/fields.js'
import type { BookingRequest } from '../../domain/booking.js'
import { type Registration, register } from '../../domain/field.js'
import { connect, type Database, runMigrations } from './database.js'
import { postgresBookings, postgresFields } from './postgres.js'

// A separate database, because every test empties the tables.
const server = process.env.TEST_DATABASE_SERVER ?? 'postgres://postgres@127.0.0.1:5433'
const testDatabase = 'pichanga_test'

const registration: Registration = {
  businessName: 'Canchas El Sol',
  contactName: 'Ana Perez',
  phone: '987654321',
  email: 'ana@example.com',
  consent: true,
  fieldName: 'El Sol 1',
  fieldType: 'futbol-7',
  city: 'tacna',
  address: 'Av. Bolognesi 123',
  lat: -18.01,
  lng: -70.25,
}

const clock = { now: () => new Date('2026-12-29T03:00:00Z') }
const ids = { next: () => randomUUID() }

let db: Database
let close: () => Promise<void>

beforeAll(async () => {
  const admin = new pg.Client({ connectionString: `${server}/postgres` })
  await admin.connect()
  const existing = await admin.query('select 1 from pg_database where datname = $1', [testDatabase])
  if (existing.rowCount === 0) await admin.query(`create database ${testDatabase}`)
  await admin.end()
  ;({ db, close } = connect(`${server}/${testDatabase}`))
  await runMigrations(db)
})

beforeEach(async () => {
  await db.execute(sql`truncate bookings, fields, owners`)
})

afterAll(async () => {
  await close()
})

function setup() {
  return {
    fields: fieldUseCases(postgresFields(db), clock, ids),
    bookings: bookingUseCases(postgresBookings(db), postgresFields(db), clock, ids),
  }
}

async function approvedFieldRequest(app: ReturnType<typeof setup>): Promise<BookingRequest> {
  const { fieldId } = await app.fields.registerField(registration)
  await app.fields.moderateField(fieldId, 'approved')
  return {
    fieldId,
    date: '2026-12-28',
    time: '23:00',
    fullName: 'Luis Quispe',
    phone: '912345678',
    email: 'luis@example.com',
    notes: '',
    consent: true,
  }
}

describe('postgres repositories', () => {
  it('stores a registration and publishes it once approved', async () => {
    const app = setup()

    await approvedFieldRequest(app)

    expect(await app.fields.listPublicFields()).toMatchObject([
      { name: 'El Sol 1', city: 'tacna', lat: -18.01 },
    ])
    expect(await app.fields.listClients()).toEqual([{ name: 'Canchas El Sol' }])
  })

  it('returns a booking with the same values it stored', async () => {
    const app = setup()
    const request = await approvedFieldRequest(app)

    await app.bookings.requestBooking(request)

    expect(await app.bookings.listBookings()).toMatchObject([
      { date: '2026-12-28', time: '23:00', status: 'pending', createdAt: clock.now() },
    ])
  })

  it('confirms only one of two simultaneous confirmations (R7)', async () => {
    const app = setup()
    const request = await approvedFieldRequest(app)
    const first = await app.bookings.requestBooking(request)
    const second = await app.bookings.requestBooking(request)

    const results = await Promise.allSettled([
      app.bookings.confirmBooking(first.bookingId),
      app.bookings.confirmBooking(second.bookingId),
    ])

    expect(results.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected'])
    expect(results.find((r) => r.status === 'rejected')).toMatchObject({
      reason: { code: 'SLOT_TAKEN' },
    })
  })

  it('refuses a second confirmed booking even without the previous check (R7)', async () => {
    const app = setup()
    const request = await approvedFieldRequest(app)
    await app.bookings.requestBooking(request)
    await app.bookings.requestBooking(request)
    const repository = postgresBookings(db)
    const [first, second] = await repository.findAll()
    if (!first || !second) throw new Error('Expected two bookings.')
    await repository.save({ ...first, status: 'confirmed' })

    await expect(repository.save({ ...second, status: 'confirmed' })).rejects.toMatchObject({
      code: 'SLOT_TAKEN',
    })
  })

  it('stores neither owner nor field when the field is rejected by the database', async () => {
    const repository = postgresFields(db)
    const ownerId = randomUUID()
    const { owner, field } = register(registration, { ownerId, fieldId: randomUUID() }, clock.now())

    await expect(
      repository.saveRegistration(owner, { ...field, ownerId: randomUUID() }),
    ).rejects.toThrow()

    expect(await repository.findOwners([ownerId])).toEqual([])
  })

  it('treats a malformed id as not found', async () => {
    const app = setup()

    await expect(app.fields.moderateField('nope', 'approved')).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
  })
})
