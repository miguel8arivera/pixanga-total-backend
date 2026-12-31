import { describe, expect, it } from 'vitest'
import { toRequest } from './api-gateway.js'

const event = { rawPath: '/admin/fields', requestContext: { http: { method: 'GET' } } }

describe('toRequest', () => {
  it('is not an administrator without verified claims', () => {
    expect(toRequest(event).isAdmin).toBe(false)
  })

  it('is an administrator when the authorizer added claims', () => {
    const requestContext = {
      ...event.requestContext,
      authorizer: { jwt: { claims: { sub: 'admin-id' } } },
    }

    expect(toRequest({ ...event, requestContext }).isAdmin).toBe(true)
  })

  it('decodes a base64 body', () => {
    const body = Buffer.from('{"a":1}').toString('base64')

    expect(toRequest({ ...event, body, isBase64Encoded: true }).body).toBe('{"a":1}')
  })
})
