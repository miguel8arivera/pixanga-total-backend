# Booking backend: design

Status: approved on 2026-12-28. Backend lives in a separate repository, `pixanga-total-backend`.

## Architecture

```
React SPA (S3 + CloudFront) -> API Gateway (HTTP API) -> Lambda (Node 24, TypeScript) -> PostgreSQL
                                        |
                              Cognito JWT authorizer (admin routes only)
```

| Concern        | Choice                                   | Reason                                                      |
| -------------- | ---------------------------------------- | ----------------------------------------------------------- |
| Database       | Neon (managed PostgreSQL)                | Free tier; no VPC needed from Lambda. Can move to RDS later |
| Data access    | Drizzle ORM with SQL migrations          | Typed, small, readable SQL                                  |
| Validation     | Zod                                      | Same library the frontend already uses                      |
| Admin auth     | Cognito, a single admin user             | No custom password handling                                 |
| Infrastructure | AWS CDK (TypeScript)                     | One language across the project                             |
| Code layout    | Hexagonal: domain, application, adapters | Business rules independent of AWS and the database          |

## Data model

- `owners`: id, business_name, contact_name, phone, email, consent_at, created_at
- `fields`: id, owner_id, name, type (`futbol-6` | `futbol-7` | `futbol-8` | `futbol-9` | `futbol-11`), city (`tacna` | `lima`), address, lat, lng, status (`pending` | `approved` | `rejected`), created_at
- `bookings`: id, field_id, date, time, full_name, phone, email, notes, status (`pending` | `confirmed` | `cancelled`), consent_at, created_at

A partial unique index on `bookings (field_id, date, time) WHERE status = 'confirmed'` enforces R7 in the database.

## API

| Method and path                                     | Access | Requirements   |
| --------------------------------------------------- | ------ | -------------- |
| `POST /registrations`                               | public | R1, R8-R11     |
| `GET /fields` (approved only)                       | public | R2, R4         |
| `GET /clients`                                      | public | R5             |
| `POST /bookings`                                    | public | R6, R7, R8, R9 |
| `GET /admin/fields?status=pending`                  | admin  | R3             |
| `PATCH /admin/fields/{id}`                          | admin  | R3             |
| `GET /admin/bookings`, `PATCH /admin/bookings/{id}` | admin  | R7             |

Public responses never include owner or player personal data.

## Cross-cutting

- CORS limited to the CloudFront domain (and localhost in development).
- Request throttling on API Gateway against spam.
- Secrets (database URL) in AWS Secrets Manager or SSM Parameter Store.
- Dates are evaluated in `America/Lima`. The current frontend uses UTC for "today", which is wrong after 19:00 local time.

## Frontend changes

- Booking form: choose a specific field and accept consent.
- New owner registration form.
- Fields, map and "Nuestros clientes" read from the API, with loading, empty and error states.
- Minimal admin screen to approve fields and confirm bookings.

## Assumptions to confirm

- Approved fields use a default photo per type (no image upload yet).
- "Nuestros clientes" shows business names (no logo upload yet).
