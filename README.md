# pixanga-total-backend

Booking backend for Pichanga Total. Specs: [`docs/specs/booking-backend`](docs/specs/booking-backend).

## Requirements

Node 24 (see `.nvmrc`).

## Commands

| Command                           | Purpose                    |
| --------------------------------- | -------------------------- |
| `npm ci`                          | Install dependencies       |
| `npm test`                        | Run tests                  |
| `npm run lint` / `npm run format` | Check or fix style         |
| `npm run typecheck`               | Type check, tests included |
| `npm run build`                   | Compile to `dist/`         |

## Public API

| Route                 | Result                                  |
| --------------------- | --------------------------------------- |
| `GET /health`         | Service status                          |
| `GET /fields`         | Approved fields                         |
| `GET /clients`        | Businesses with an approved field       |
| `POST /registrations` | Register an owner and a field (pending) |
| `POST /bookings`      | Request a booking (pending)             |

## Admin API

Every route needs the administrator: a Cognito token in AWS. Locally, start with `ADMIN_TOKEN=<any value> npm run dev` and send `Authorization: Bearer <that value>`.

| Route                              | Result                                    |
| ---------------------------------- | ----------------------------------------- |
| `GET /admin/fields?status=pending` | Fields with owner contact                 |
| `PATCH /admin/fields/{id}`         | `{"status":"approved"}` or `"rejected"`   |
| `GET /admin/bookings`              | All bookings                              |
| `PATCH /admin/bookings/{id}`       | `{"status":"confirmed"}` or `"cancelled"` |

## Layout

- `src/domain`: business rules. Imports nothing from the other layers.
- `src/application`: use cases and ports. Imports only the domain.
- `src/adapters`: HTTP and persistence implementations.

## Branches

`feature/*` -> pull request -> `develop` -> pull request -> `main` (production).
