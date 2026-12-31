import { GetParameterCommand, SSMClient } from '@aws-sdk/client-ssm'
import { type ApiEvent, toRequest } from './adapters/http/api-gateway.js'
import { connect } from './adapters/persistence/database.js'
import { createApp } from './composition.js'

async function start() {
  const name = process.env.DATABASE_URL_PARAMETER
  if (!name) throw new Error('DATABASE_URL_PARAMETER is required.')
  const { Parameter } = await new SSMClient().send(
    new GetParameterCommand({ Name: name, WithDecryption: true }),
  )
  if (!Parameter?.Value) throw new Error(`The parameter ${name} is empty.`)
  return createApp(connect(Parameter.Value).db)
}

// Created once per Lambda instance and reused between invocations.
let app: ReturnType<typeof start> | undefined

export async function handler(event: ApiEvent) {
  app ??= start()
  try {
    return (await app)(toRequest(event))
  } catch (error) {
    // Startup failed: try again on the next invocation instead of caching the failure.
    app = undefined
    throw error
  }
}
