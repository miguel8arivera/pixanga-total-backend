import { isCalendarDate, limaToday, TIME_SLOTS } from './calendar.js'
import { type Contact, contactIssues, textIssue } from './contact.js'
import { assertNoIssues, DomainError } from './errors.js'

export type BookingStatus = 'pending' | 'confirmed' | 'cancelled'

export interface BookingRequest extends Contact {
  fieldId: string
  date: string
  time: string
  fullName: string
  notes: string
  consent: boolean
}

export interface Booking extends Omit<BookingRequest, 'consent'> {
  id: string
  status: BookingStatus
  consentAt: Date
  createdAt: Date
}

export function createBooking(input: BookingRequest, id: string, now: Date): Booking {
  const issues = contactIssues(input)
  const name = textIssue(input.fullName, 3, 100)
  if (name) issues.fullName = name
  if (input.notes.length > 500) issues.notes = 'Must have at most 500 characters.'
  if (!isCalendarDate(input.date)) issues.date = 'Must be a valid date.'
  else if (input.date < limaToday(now)) issues.date = 'Cannot be in the past.'
  if (!TIME_SLOTS.includes(input.time)) issues.time = 'Not an available time.'
  if (input.consent !== true) issues.consent = 'Consent is required.'
  assertNoIssues(issues)

  return {
    id,
    fieldId: input.fieldId,
    date: input.date,
    time: input.time,
    fullName: input.fullName.trim(),
    phone: input.phone,
    email: input.email,
    notes: input.notes.trim(),
    status: 'pending',
    consentAt: now,
    createdAt: now,
  }
}

export function confirm(booking: Booking): Booking {
  if (booking.status !== 'pending') {
    throw new DomainError('INVALID_STATE', `The booking is already ${booking.status}.`)
  }
  return { ...booking, status: 'confirmed' }
}

export function cancel(booking: Booking): Booking {
  if (booking.status === 'cancelled') {
    throw new DomainError('INVALID_STATE', 'The booking is already cancelled.')
  }
  return { ...booking, status: 'cancelled' }
}
