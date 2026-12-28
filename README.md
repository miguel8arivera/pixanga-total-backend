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

## Layout

- `src/domain`: business rules. Imports nothing from the other layers.
- `src/application`: use cases and ports. Imports only the domain.
- `src/adapters`: HTTP and persistence implementations.

## Branches

`feature/*` -> pull request -> `develop` -> pull request -> `main` (production).
