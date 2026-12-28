import type { HttpRequest } from './http.js'

/** The parts of an API Gateway HTTP API (payload 2.0) event that are used. */
export interface ApiEvent {
  rawPath: string
  queryStringParameters?: Record<string, string | undefined>
  requestContext: {
    http: { method: string }
    /** Present only when the Cognito JWT authorizer accepted the token. */
    authorizer?: { jwt?: { claims?: Record<string, unknown> } }
  }
  body?: string
  isBase64Encoded?: boolean
}

export function toRequest(event: ApiEvent): HttpRequest {
  const { body, isBase64Encoded, requestContext } = event
  return {
    method: requestContext.http.method,
    path: event.rawPath,
    query: event.queryStringParameters,
    body: body && isBase64Encoded ? Buffer.from(body, 'base64').toString('utf8') : body,
    // The user pool has a single user, the administrator, and no self sign-up.
    isAdmin: typeof requestContext.authorizer?.jwt?.claims?.sub === 'string',
  }
}
