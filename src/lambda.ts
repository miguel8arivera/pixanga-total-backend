import { connect } from './adapters/persistence/database.js'
import { createApp } from './composition.js'

/** The parts of an API Gateway HTTP API (payload 2.0) event that are used. */
interface ApiEvent {
  rawPath: string
  requestContext: { http: { method: string } }
  body?: string
  isBase64Encoded?: boolean
}

const url = process.env.DATABASE_URL
if (!url) throw new Error('DATABASE_URL is required.')

// Created once per Lambda instance and reused between invocations.
const handle = createApp(connect(url).db)

export function handler(event: ApiEvent) {
  const body =
    event.body && event.isBase64Encoded
      ? Buffer.from(event.body, 'base64').toString('utf8')
      : event.body
  return handle({ method: event.requestContext.http.method, path: event.rawPath, body })
}
