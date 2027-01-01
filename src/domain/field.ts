import { type Contact, contactIssues, textIssue } from './contact.js'
import { assertNoIssues, DomainError } from './errors.js'

// 'futbol-8' is no longer offered in any city: it stays for fields registered before that.
export const FIELD_TYPES = ['futbol-6', 'futbol-7', 'futbol-8', 'futbol-9', 'futbol-11'] as const
export type FieldType = (typeof FIELD_TYPES)[number]

export const CITIES = ['tacna', 'lima'] as const
export type City = (typeof CITIES)[number]

/** The field types that can be registered in each city. */
const TYPES_BY_CITY: Record<City, readonly FieldType[]> = {
  tacna: ['futbol-7', 'futbol-11'],
  lima: ['futbol-6', 'futbol-7', 'futbol-9', 'futbol-11'],
}

export type FieldStatus = 'pending' | 'approved' | 'rejected'

export interface Owner extends Contact {
  id: string
  businessName: string
  contactName: string
  consentAt: Date
  createdAt: Date
}

export interface Field {
  id: string
  ownerId: string
  name: string
  type: FieldType
  city: City
  address: string
  lat: number
  lng: number
  status: FieldStatus
  createdAt: Date
}

export interface Registration extends Contact {
  businessName: string
  contactName: string
  consent: boolean
  fieldName: string
  fieldType: string
  city: string
  address: string
  lat: number
  lng: number
}

const findCity = (value: string) => CITIES.find((city) => city === value)

/** A registration always starts as pending: it is not public until approved. */
export function register(
  input: Registration,
  ids: { ownerId: string; fieldId: string },
  now: Date,
): { owner: Owner; field: Field } {
  const issues = contactIssues(input)
  const texts = {
    businessName: textIssue(input.businessName, 2, 100),
    contactName: textIssue(input.contactName, 3, 100),
    fieldName: textIssue(input.fieldName, 2, 100),
    address: textIssue(input.address, 5, 200),
  }
  for (const [key, message] of Object.entries(texts)) {
    if (message) issues[key] = message
  }
  const city = findCity(input.city)
  const type = city && TYPES_BY_CITY[city].find((offered) => offered === input.fieldType)
  if (!city) issues.city = 'Unknown city.'
  else if (!type) issues.fieldType = 'Not a field type of this city.'
  if (!(Math.abs(input.lat) <= 90)) issues.lat = 'Must be a latitude.'
  if (!(Math.abs(input.lng) <= 180)) issues.lng = 'Must be a longitude.'
  if (input.consent !== true) issues.consent = 'Consent is required.'
  assertNoIssues(issues)

  return {
    owner: {
      id: ids.ownerId,
      businessName: input.businessName.trim(),
      contactName: input.contactName.trim(),
      phone: input.phone,
      email: input.email,
      consentAt: now,
      createdAt: now,
    },
    field: {
      id: ids.fieldId,
      ownerId: ids.ownerId,
      name: input.fieldName.trim(),
      type: type as FieldType,
      city: city as City,
      address: input.address.trim(),
      lat: input.lat,
      lng: input.lng,
      status: 'pending',
      createdAt: now,
    },
  }
}

export function moderate(field: Field, decision: 'approved' | 'rejected'): Field {
  if (field.status !== 'pending') {
    throw new DomainError('INVALID_STATE', `The field is already ${field.status}.`)
  }
  return { ...field, status: decision }
}
