import { createServer } from 'node:http'
import { MAX_BODY_BYTES } from './adapters/http/http.js'
import { connect } from './adapters/persistence/database.js'
import { createApp } from './composition.js'

// Development only. In AWS, API Gateway handles HTTP and CORS.
const url = process.env.DATABASE_URL ?? 'postgres://postgres@127.0.0.1:5433/pichanga'
const port = Number(process.env.PORT ?? 3000)
const handle = createApp(connect(url).db)
// No token configured means no admin access.
const adminToken = process.env.ADMIN_TOKEN
const cors = {
  'access-control-allow-origin': 'http://localhost:5173',
  'access-control-allow-methods': 'GET,POST,PATCH',
  'access-control-allow-headers': 'content-type,authorization',
}

createServer(async (request, response) => {
  if (request.method === 'OPTIONS') {
    response.writeHead(204, cors).end()
    return
  }
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of request) {
    size += chunk.length
    // Stop keeping data once over the limit: the router answers 413.
    if (size <= MAX_BODY_BYTES + chunk.length) chunks.push(chunk)
  }
  const { pathname, searchParams } = new URL(request.url ?? '/', 'http://localhost')
  const result = await handle({
    method: request.method ?? 'GET',
    path: pathname,
    query: Object.fromEntries(searchParams),
    isAdmin: !!adminToken && request.headers.authorization === `Bearer ${adminToken}`,
    body: Buffer.concat(chunks).toString('utf8'),
  })
  response.writeHead(result.statusCode, { ...result.headers, ...cors }).end(result.body)
}).listen(port, '127.0.0.1', () => console.log(`API on http://localhost:${port}`))
