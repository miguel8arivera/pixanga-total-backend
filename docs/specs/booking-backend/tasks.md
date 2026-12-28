# Booking backend: tasks

Each task is one reviewable pull request with its tests. Backend repository: `pixanga-total-backend`.

## Backend

- [x] **T1. Scaffold.** TypeScript project, hexagonal folders, lint, test runner, CI check, `develop` and `main` branches. _Done when:_ build and tests run in CI.
- [x] **T2. Domain.** Field, owner and booking rules and use cases, with unit tests. Dates in `America/Lima`. _Covers:_ R1, R2, R3, R7, R8, R9.
- [x] **T3. Persistence.** Drizzle schema, migrations, repositories, partial unique index. Local PostgreSQL in Docker. _Done when:_ integration tests pass, including two confirmations of the same slot. _Covers:_ R7.
- [ ] **T4. Public API.** `POST /registrations`, `GET /fields`, `GET /clients`, `POST /bookings`. _Done when:_ tests prove no personal data or unapproved field is returned. _Covers:_ R1, R2, R4, R5, R6, R8, R9.
- [ ] **T5. Admin API.** Approve or reject fields, list and confirm bookings. _Covers:_ R3, R7.
- [ ] **T6. Infrastructure.** CDK: Lambda, HTTP API, Cognito authorizer, throttling, CORS, secrets. Neon database. _Done when:_ deployed and admin routes reject anonymous calls.
- [ ] **T7. Pipeline.** TeamCity build and Octopus deploy for the backend, with its own limited IAM permissions.

## Frontend (`pixanga-total-02`)

- [ ] **T8. Read from the API.** Fields, map, available list and clients, with loading, empty and error states. _Covers:_ R4, R5.
- [ ] **T9. Booking form.** Choose a field, consent, submit, show rejection; re-enable booking; fix the UTC date bug. _Covers:_ R6, R7, R8, R9.
- [ ] **T10. Owner registration form.** _Covers:_ R1, R8, R9.
- [ ] **T11. Admin screen.** Login, approve fields, confirm bookings. _Covers:_ R3.

## Order

T1 → T2 → T3 → T4 → T5 → T6 → T7, then T8 → T9 → T10 → T11.

Do not release T9 or T10 to production before T6 is deployed and T11 (or direct admin API access) is usable.
