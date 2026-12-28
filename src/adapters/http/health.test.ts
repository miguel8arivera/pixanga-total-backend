import { describe, expect, it } from 'vitest'
import { health } from './health.js'

describe('health', () => {
  it('reports that the service is up', () => {
    const response = health()

    expect(response.statusCode).toBe(200)
    expect(JSON.parse(response.body)).toEqual({ status: 'ok' })
  })
})
