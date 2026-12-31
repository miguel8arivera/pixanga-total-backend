import type { z } from 'zod'
import type { bookingUseCases } from '../../application/bookings.js'
import type { fieldUseCases } from '../../application/fields.js'
import { DomainError, type ErrorCode } from '../../domain/errors.js'
import { type HttpRequest, type HttpResponse, json, MAX_BODY_BYTES } from './http.js'
import {
  bookingDecisionSchema,
  bookingSchema,
  fieldDecisionSchema,
  fieldStatusSchema,
  registrationSchema,
} from './schemas.js'

export interface UseCases {
  fields: ReturnType<typeof fieldUseCases>
  bookings: ReturnType<typeof bookingUseCases>
}

const STATUS: Record<ErrorCode, number> = {
  INVALID_DATA: 400,
  NOT_FOUND: 404,
  INVALID_STATE: 409,
  SLOT_TAKEN: 409,
}

type Route = (request: HttpRequest, id: string) => Promise<HttpResponse>

function validate<T>(schema: z.ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data)
  if (result.success) return result.data
  const issues = Object.fromEntries(
    result.error.issues.map((issue) => [issue.path.join('.') || 'body', 'Missing or wrong type.']),
  )
  throw new DomainError('INVALID_DATA', 'The data is invalid.', issues)
}

function parse<T>(schema: z.ZodType<T>, body: string | undefined): T {
  let data: unknown
  try {
    data = JSON.parse(body ?? '')
  } catch {
    throw new DomainError('INVALID_DATA', 'The body must be valid JSON.')
  }
  return validate(schema, data)
}

export function createRouter({ fields, bookings }: UseCases) {
  const routes: Record<string, Route> = {
    'GET /health': async () => json(200, { status: 'ok' }),
    'GET /fields': async () => json(200, await fields.listPublicFields()),
    'GET /clients': async () => json(200, await fields.listClients()),
    'POST /registrations': async ({ body }) =>
      json(201, await fields.registerField(parse(registrationSchema, body))),
    'POST /bookings': async ({ body }) =>
      json(201, await bookings.requestBooking(parse(bookingSchema, body))),

    'GET /admin/fields': async ({ query }) => {
      const status = validate(fieldStatusSchema, query?.status ?? 'pending')
      return json(200, await fields.listFields(status))
    },
    'PATCH /admin/fields/{id}': async ({ body }, id) => {
      const { status } = parse(fieldDecisionSchema, body)
      await fields.moderateField(id, status)
      return json(200, { id, status })
    },
    'GET /admin/bookings': async () => json(200, await bookings.listBookings()),
    'PATCH /admin/bookings/{id}': async ({ body }, id) => {
      const { status } = parse(bookingDecisionSchema, body)
      await (status === 'confirmed' ? bookings.confirmBooking(id) : bookings.cancelBooking(id))
      return json(200, { id, status })
    },
  }

  return async function handle(request: HttpRequest): Promise<HttpResponse> {
    // Checked before routing, so anonymous callers learn nothing about admin routes.
    if (request.path.startsWith('/admin') && request.isAdmin !== true) {
      return json(401, { code: 'UNAUTHORIZED', message: 'Sign in as administrator.' })
    }
    const [, pattern, id = ''] =
      /^(\/admin\/(?:fields|bookings))\/([^/]+)$/.exec(request.path) ?? []
    const path = pattern ? `${pattern}/{id}` : request.path
    const route = routes[`${request.method} ${path}`]
    if (!route) return json(404, { code: 'NOT_FOUND', message: 'Unknown route.' })
    if (Buffer.byteLength(request.body ?? '') > MAX_BODY_BYTES) {
      return json(413, { code: 'INVALID_DATA', message: 'The body is too large.' })
    }
    try {
      return await route(request, id)
    } catch (error) {
      if (error instanceof DomainError) {
        const { code, message, issues } = error
        return json(STATUS[code], { code, message, issues })
      }
      // Database errors carry query values, which include personal data: log only the type.
      const cause = error instanceof Error ? (error.cause as { code?: string } | undefined) : null
      console.error('Unhandled error', (error as Error)?.name, cause?.code)
      return json(500, { code: 'INTERNAL', message: 'Something went wrong.' })
    }
  }
}
