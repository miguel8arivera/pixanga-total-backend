export interface HttpResponse {
  statusCode: number
  headers: Record<string, string>
  body: string
}

export function health(): HttpResponse {
  return {
    statusCode: 200,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ status: 'ok' }),
  }
}
