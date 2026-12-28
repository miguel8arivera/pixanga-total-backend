import type { Booking } from '../domain/booking.js'
import type { Field, FieldStatus, Owner } from '../domain/field.js'

export interface FieldRepository {
  /** Stores the owner and the field together, or neither. */
  saveRegistration(owner: Owner, field: Field): Promise<void>
  findById(id: string): Promise<Field | undefined>
  findByStatus(status: FieldStatus): Promise<Field[]>
  findOwners(ids: string[]): Promise<Owner[]>
  update(field: Field): Promise<void>
}

export interface BookingRepository {
  findById(id: string): Promise<Booking | undefined>
  findAll(): Promise<Booking[]>
  hasConfirmed(fieldId: string, date: string, time: string): Promise<boolean>
  /** Must throw SLOT_TAKEN if it would create a second confirmed booking for a slot. */
  save(booking: Booking): Promise<void>
}

export interface Clock {
  now(): Date
}

export interface IdGenerator {
  next(): string
}
