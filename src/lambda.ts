import { type ApiEvent, toRequest } from './adapters/http/api-gateway.js'
import { connect } from './adapters/persistence/database.js'
import { createApp } from './composition.js'

const url = process.env.DATABASE_URL
if (!url) throw new Error('DATABASE_URL is required.')

// Created once per Lambda instance and reused between invocations.
const handle = createApp(connect(url).db)

export function handler(event: ApiEvent) {
  return handle(toRequest(event))
}
