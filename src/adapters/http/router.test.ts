import { beforeEach, describe, expect, it, vi } from 'vitest'
import { bookingUseCases } from '../../application/bookings.js'
import { fieldUseCases } from '../../application/fields.js'
import { inMemoryBookings, inMemoryFields } from '../persistence/in-memory.js'
import { createRouter } from './router.js'

const registration = {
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

const booking = {
  date: '2026-12-28',
  time: '20:00',
  fullName: 'Luis Quispe',
  phone: '912345678',
  email: 'luis@example.com',
  consent: true,
}

function setup() {
  let n = 0
  const ids = { next: () => `id-${++n}` }
  const clock = { now: () => new Date('2026-12-28T15:00:00Z') }
  const fieldRepo = inMemoryFields()
  const fields = fieldUseCases(fieldRepo, clock, ids)
  const bookings = bookingUseCases(inMemoryBookings(), fieldRepo, clock, ids)
  const handle = createRouter({ fields, bookings })
  const call = async (
    method: string,
    path: string,
    body?: unknown,
    extra?: { isAdmin?: boolean; query?: Record<string, string> },
  ) => {
    const text = typeof body === 'string' ? body : JSON.stringify(body)
    const response = await handle({ method, path, body: text, ...extra })
    return { status: response.statusCode, data: JSON.parse(response.body) }
  }
  return { fields, bookings, call }
}

describe('public API', () => {
  let app: ReturnType<typeof setup>
  beforeEach(() => {
    app = setup()
  })

  async function register() {
    const response = await app.call('POST', '/registrations', registration)
    return response.data.fieldId as string
  }

  it('answers the health check', async () => {
    expect(await app.call('GET', '/health')).toEqual({ status: 200, data: { status: 'ok' } })
  })

  it('accepts a registration but does not publish it (R1, R2)', async () => {
    expect((await app.call('POST', '/registrations', registration)).status).toBe(201)

    expect((await app.call('GET', '/fields')).data).toEqual([])
    expect((await app.call('GET', '/clients')).data).toEqual([])
  })

  it('publishes approved fields and clients without personal data (R4, R5)', async () => {
    await app.fields.moderateField(await register(), 'approved')

    const fields = await app.call('GET', '/fields')
    const clients = await app.call('GET', '/clients')

    expect(Object.keys(fields.data[0]).sort()).toEqual([
      'address',
      'city',
      'id',
      'lat',
      'lng',
      'name',
      'type',
    ])
    expect(clients.data).toEqual([{ name: 'Canchas El Sol' }])
  })

  it('stores a booking for an approved field (R6)', async () => {
    const fieldId = await register()
    await app.fields.moderateField(fieldId, 'approved')

    const response = await app.call('POST', '/bookings', { ...booking, fieldId })

    expect(response.status).toBe(201)
    expect(await app.bookings.listBookings()).toHaveLength(1)
  })

  it('answers 404 for a booking on an unapproved field', async () => {
    const fieldId = await register()

    expect((await app.call('POST', '/bookings', { ...booking, fieldId })).status).toBe(404)
  })

  it('answers 409 for a confirmed slot (R7)', async () => {
    const fieldId = await register()
    await app.fields.moderateField(fieldId, 'approved')
    const first = await app.call('POST', '/bookings', { ...booking, fieldId })
    await app.bookings.confirmBooking(first.data.bookingId)

    const second = await app.call('POST', '/bookings', { ...booking, fieldId })

    expect(second).toMatchObject({ status: 409, data: { code: 'SLOT_TAKEN' } })
  })

  it('reports invalid values by field name (R8, R9)', async () => {
    const response = await app.call('POST', '/registrations', { ...registration, consent: false })

    expect(response).toMatchObject({
      status: 400,
      data: { issues: { consent: expect.any(String) } },
    })
  })

  it.each([
    ['not JSON', 'nope'],
    ['a wrong type', { ...registration, lat: 'north' }],
    ['a NUL character', { ...registration, fieldName: 'a\u0000b' }],
  ])('answers 400 for %s and stores nothing', async (_, body) => {
    expect((await app.call('POST', '/registrations', body)).status).toBe(400)
    expect(await app.fields.listFields('pending')).toEqual([])
  })

  it('rejects oversized bodies', async () => {
    expect((await app.call('POST', '/registrations', 'x'.repeat(20_000))).status).toBe(413)
  })

  it('hides internal errors and does not log their values', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const failing = createRouter({
      bookings: app.bookings,
      fields: {
        ...app.fields,
        listPublicFields: () => Promise.reject(new Error('secret ana@example.com')),
      },
    })

    const response = await failing({ method: 'GET', path: '/fields' })

    expect(response.statusCode).toBe(500)
    expect(response.body).not.toContain('secret')
    expect(JSON.stringify(log.mock.calls)).not.toContain('ana@example.com')
    log.mockRestore()
  })
})

describe('admin API', () => {
  const admin = { isAdmin: true }
  let app: ReturnType<typeof setup>
  let fieldId: string
  beforeEach(async () => {
    app = setup()
    fieldId = (await app.call('POST', '/registrations', registration)).data.fieldId
  })

  const approve = () => app.call('PATCH', `/admin/fields/${fieldId}`, { status: 'approved' }, admin)

  it.each([
    ['GET', '/admin/fields'],
    ['PATCH', '/admin/fields/id-2'],
    ['GET', '/admin/bookings'],
    ['PATCH', '/admin/bookings/id-3'],
    ['GET', '/admin/unknown'],
  ])('refuses %s %s to anonymous callers (R3)', async (method, path) => {
    const response = await app.call(method, path, { status: 'approved' })

    expect(response.status).toBe(401)
    expect((await app.call('GET', '/fields')).data).toEqual([])
  })

  it('lists pending fields with the owner contact', async () => {
    const response = await app.call('GET', '/admin/fields', undefined, admin)

    expect(response.data).toMatchObject([{ id: fieldId, owner: { phone: registration.phone } }])
  })

  it('approves a field and publishes it (R3)', async () => {
    expect((await approve()).status).toBe(200)

    expect((await app.call('GET', '/fields')).data).toHaveLength(1)
    const approved = { ...admin, query: { status: 'approved' } }
    expect((await app.call('GET', '/admin/fields', undefined, approved)).data).toHaveLength(1)
  })

  it('answers 409 when the field was already moderated', async () => {
    await approve()

    expect((await approve()).status).toBe(409)
  })

  it('confirms only one booking per slot, and frees it on cancel (R7)', async () => {
    await approve()
    const first = (await app.call('POST', '/bookings', { ...booking, fieldId })).data.bookingId
    const second = (await app.call('POST', '/bookings', { ...booking, fieldId })).data.bookingId
    const decide = (id: string, status: string) =>
      app.call('PATCH', `/admin/bookings/${id}`, { status }, admin)

    expect((await decide(first, 'confirmed')).status).toBe(200)
    expect(await decide(second, 'confirmed')).toMatchObject({ status: 409 })
    expect((await decide(first, 'cancelled')).status).toBe(200)
    expect((await decide(second, 'confirmed')).status).toBe(200)
    expect((await app.call('GET', '/admin/bookings', undefined, admin)).data).toHaveLength(2)
  })

  it('answers 400 for an unknown status and 404 for an unknown id', async () => {
    const path = `/admin/fields/${fieldId}`

    expect((await app.call('PATCH', path, { status: 'deleted' }, admin)).status).toBe(400)
    expect(
      (await app.call('PATCH', '/admin/bookings/nope', { status: 'confirmed' }, admin)).status,
    ).toBe(404)
  })
})
