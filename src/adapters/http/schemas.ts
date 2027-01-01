import { z } from 'zod'

// Shape and types only: business rules live in the domain.
// PostgreSQL cannot store the NUL character, so it is rejected here.
const text = z.string().refine((value) => !value.includes('\u0000'), 'Invalid characters.')

export const registrationSchema = z.object({
  businessName: text,
  contactName: text,
  phone: text,
  email: text.default(''),
  consent: z.boolean(),
  fieldName: text,
  fieldType: text,
  city: text,
  address: text,
  lat: z.number(),
  lng: z.number(),
})

export const fieldStatusSchema = z.enum(['pending', 'approved', 'rejected'])

export const fieldDecisionSchema = z.object({ status: z.enum(['approved', 'rejected']) })

export const bookingDecisionSchema = z.object({ status: z.enum(['confirmed', 'cancelled']) })

export const bookingSchema = z.object({
  fieldId: text,
  date: text,
  time: text,
  fullName: text,
  phone: text,
  email: text.default(''),
  notes: text.default(''),
  consent: z.boolean(),
})
