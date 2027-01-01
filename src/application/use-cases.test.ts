import { beforeEach, describe, expect, it } from 'vitest'
import { inMemoryBookings, inMemoryFields } from '../adapters/persistence/in-memory.js'
import type { BookingRequest } from '../domain/booking.js'
import type { Registration } from '../domain/field.js'
import { bookingUseCases } from './bookings.js'
import { fieldUseCases } from './fields.js'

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

// 22:00 on 2026-12-28 in Lima, already the 29th in UTC.
const clock = { now: () => new Date('2026-12-29T03:00:00Z') }

function setup() {
  let n = 0
  const ids = { next: () => `id-${++n}` }
  const fieldRepo = inMemoryFields()
  const bookingRepo = inMemoryBookings()
  return {
    fields: fieldUseCases(fieldRepo, clock, ids),
    bookings: bookingUseCases(bookingRepo, fieldRepo, clock, ids),
  }
}

describe('fields', () => {
  let app: ReturnType<typeof setup>
  beforeEach(() => {
    app = setup()
  })

  it('keeps a new registration out of public lists (R1, R2)', async () => {
    await app.fields.registerField(registration)

    expect(await app.fields.listFields('pending')).toHaveLength(1)
    expect(await app.fields.listPublicFields()).toEqual([])
    expect(await app.fields.listClients()).toEqual([])
  })

  it('publishes an approved field without personal data (R3, R4, R5)', async () => {
    const { fieldId } = await app.fields.registerField(registration)

    await app.fields.moderateField(fieldId, 'approved')

    const published = await app.fields.listPublicFields()
    expect(published).toHaveLength(1)
    expect(JSON.stringify(published)).not.toContain(registration.phone)
    expect(await app.fields.listClients()).toEqual([{ name: 'Canchas El Sol' }])
  })

  it.each([
    ['tacna', ['futbol-7', 'futbol-11']],
    ['lima', ['futbol-6', 'futbol-7', 'futbol-9', 'futbol-11']],
  ])('accepts only the field types of %s (R10)', async (city, offered) => {
    const accepted = []
    for (const fieldType of ['futbol-6', 'futbol-7', 'futbol-8', 'futbol-9', 'futbol-11']) {
      try {
        await app.fields.registerField({ ...registration, city, fieldType })
        accepted.push(fieldType)
      } catch (error) {
        expect(error).toMatchObject({ issues: { fieldType: expect.any(String) } })
      }
    }

    expect(accepted).toEqual(offered)
  })

  it('rejects an unknown city (R10)', async () => {
    await expect(
      app.fields.registerField({ ...registration, city: 'cusco' }),
    ).rejects.toMatchObject({ issues: { city: expect.any(String) } })
  })

  it('accepts a contact without email, but not a wrong one (R11)', async () => {
    await expect(app.fields.registerField({ ...registration, email: '' })).resolves.toBeDefined()
    await expect(
      app.fields.registerField({ ...registration, email: 'ana@' }),
    ).rejects.toMatchObject({ issues: { email: expect.any(String) } })
  })

  it('cannot moderate a field twice', async () => {
    const { fieldId } = await app.fields.registerField(registration)
    await app.fields.moderateField(fieldId, 'rejected')

    await expect(app.fields.moderateField(fieldId, 'approved')).rejects.toMatchObject({
      code: 'INVALID_STATE',
    })
  })

  it('reports every invalid value and stores nothing (R8, R9)', async () => {
    const invalid = { ...registration, phone: '123', consent: false }

    await expect(app.fields.registerField(invalid)).rejects.toMatchObject({
      code: 'INVALID_DATA',
      issues: { phone: expect.any(String), consent: expect.any(String) },
    })
    expect(await app.fields.listFields('pending')).toEqual([])
  })
})

describe('bookings', () => {
  let app: ReturnType<typeof setup>
  let request: BookingRequest

  beforeEach(async () => {
    app = setup()
    const { fieldId } = await app.fields.registerField(registration)
    await app.fields.moderateField(fieldId, 'approved')
    request = {
      fieldId,
      date: '2026-12-28',
      time: '23:00',
      fullName: 'Luis Quispe',
      phone: '912345678',
      email: 'luis@example.com',
      notes: '',
      consent: true,
    }
  })

  it('accepts a booking for today in Lima (R6)', async () => {
    await app.bookings.requestBooking(request)

    expect(await app.bookings.listBookings()).toMatchObject([{ status: 'pending' }])
  })

  it('rejects a past date', async () => {
    await expect(
      app.bookings.requestBooking({ ...request, date: '2026-12-27' }),
    ).rejects.toMatchObject({ code: 'INVALID_DATA' })
  })

  it('does not accept bookings for an unapproved field', async () => {
    const { fieldId } = await app.fields.registerField(registration)

    await expect(app.bookings.requestBooking({ ...request, fieldId })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
  })

  it('never confirms the same slot twice (R7)', async () => {
    const first = await app.bookings.requestBooking(request)
    const second = await app.bookings.requestBooking(request)
    await app.bookings.confirmBooking(first.bookingId)

    await expect(app.bookings.confirmBooking(second.bookingId)).rejects.toMatchObject({
      code: 'SLOT_TAKEN',
    })
    await expect(app.bookings.requestBooking(request)).rejects.toMatchObject({ code: 'SLOT_TAKEN' })
  })

  it('frees the slot when a confirmed booking is cancelled', async () => {
    const first = await app.bookings.requestBooking(request)
    await app.bookings.confirmBooking(first.bookingId)
    await app.bookings.cancelBooking(first.bookingId)

    await expect(app.bookings.requestBooking(request)).resolves.toHaveProperty('bookingId')
  })
})
