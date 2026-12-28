export interface HttpRequest {
  method: string
  path: string
  body?: string | undefined
}

export interface HttpResponse {
  statusCode: number
  headers: Record<string, string>
  body: string
}

export const MAX_BODY_BYTES = 10_000

export function json(statusCode: number, data: unknown): HttpResponse {
  return {
    statusCode,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
    body: JSON.stringify(data),
  }
}
