# Booking backend: requirements

Status: approved on 2026-12-28.

## Goal

Players in Tacna and Lima see real fields and send booking requests that are stored. Field owners register their fields, and the administrator approves them before publication.

## Requirements (EARS)

### Owners and fields

- **R1.** WHEN an owner submits the registration form, the system SHALL store the owner and the field as pending.
- **R2.** WHILE a field is not approved, the system SHALL NOT show it publicly.
- **R3.** WHEN the administrator approves or rejects a field, the system SHALL update its status. Only an authenticated administrator SHALL be able to do this.

- **R10.** The system SHALL only accept the field types of the chosen city. Tacna: 7 and 11 a side. Lima: 6, 7, 9 and 11 a side.

### Public content

- **R4.** The system SHALL show only approved fields in the fields section and the available-fields list.
- **R5.** The system SHALL show approved businesses in "Nuestros clientes".

### Bookings

- **R6.** WHEN a player submits the booking form, the system SHALL store a pending booking linked to a specific field.
- **R7.** IF that field already has a confirmed booking for the date and time, THEN the system SHALL reject the request.
- **R8.** IF the data is invalid, THEN the system SHALL NOT store it and SHALL report the error.

### Personal data

- **R9.** The system SHALL ask for consent before storing name, phone and email (Peru, Law 29733).
- **R11.** The system SHALL accept registrations and bookings without an email.

## Out of scope for this version

- Owner accounts and login. The administrator manages approvals and bookings.
- WhatsApp notifications.
- Online payments.
