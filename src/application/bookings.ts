import {
  type Booking,
  type BookingRequest,
  cancel,
  confirm,
  createBooking,
} from '../domain/booking.js'
import { DomainError } from '../domain/errors.js'
import type { BookingRepository, Clock, FieldRepository, IdGenerator } from './ports.js'

export function bookingUseCases(
  bookings: BookingRepository,
  fields: FieldRepository,
  clock: Clock,
  ids: IdGenerator,
) {
  async function existing(id: string): Promise<Booking> {
    const booking = await bookings.findById(id)
    if (!booking) throw new DomainError('NOT_FOUND', 'Booking not found.')
    return booking
  }

  async function assertSlotFree({ fieldId, date, time }: Booking): Promise<void> {
    if (await bookings.hasConfirmed(fieldId, date, time)) {
      throw new DomainError('SLOT_TAKEN', 'That time is already booked.')
    }
  }

  return {
    async requestBooking(input: BookingRequest): Promise<{ bookingId: string }> {
      const booking = createBooking(input, ids.next(), clock.now())
      const field = await fields.findById(booking.fieldId)
      // A field that is not approved must look like it does not exist.
      if (field?.status !== 'approved') throw new DomainError('NOT_FOUND', 'Field not found.')
      await assertSlotFree(booking)
      await bookings.save(booking)
      return { bookingId: booking.id }
    },

    listBookings(): Promise<Booking[]> {
      return bookings.findAll()
    },

    async confirmBooking(id: string): Promise<void> {
      const confirmed = confirm(await existing(id))
      await assertSlotFree(confirmed)
      await bookings.save(confirmed)
    },

    async cancelBooking(id: string): Promise<void> {
      await bookings.save(cancel(await existing(id)))
    },
  }
}
