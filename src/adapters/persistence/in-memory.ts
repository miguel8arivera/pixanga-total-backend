import type { BookingRepository, FieldRepository } from '../../application/ports.js'
import type { Booking } from '../../domain/booking.js'
import { DomainError } from '../../domain/errors.js'
import type { Field, Owner } from '../../domain/field.js'

/** For tests and local development. Data is lost when the process ends. */
export function inMemoryFields(): FieldRepository {
  const owners = new Map<string, Owner>()
  const fields = new Map<string, Field>()
  return {
    async saveRegistration(owner, field) {
      owners.set(owner.id, owner)
      fields.set(field.id, field)
    },
    async findById(id) {
      return fields.get(id)
    },
    async findByStatus(status) {
      return [...fields.values()].filter((f) => f.status === status)
    },
    async findOwners(ids) {
      return ids.flatMap((id) => owners.get(id) ?? [])
    },
    async update(field) {
      fields.set(field.id, field)
    },
  }
}

export function inMemoryBookings(): BookingRepository {
  const bookings = new Map<string, Booking>()
  const confirmedInSlot = (fieldId: string, date: string, time: string) =>
    [...bookings.values()].find(
      (b) =>
        b.status === 'confirmed' && b.fieldId === fieldId && b.date === date && b.time === time,
    )
  return {
    async findById(id) {
      return bookings.get(id)
    },
    async findAll() {
      return [...bookings.values()]
    },
    async hasConfirmed(fieldId, date, time) {
      return confirmedInSlot(fieldId, date, time) !== undefined
    },
    async save(booking) {
      const other = confirmedInSlot(booking.fieldId, booking.date, booking.time)
      if (booking.status === 'confirmed' && other && other.id !== booking.id) {
        throw new DomainError('SLOT_TAKEN', 'That time is already booked.')
      }
      bookings.set(booking.id, booking)
    },
  }
}
