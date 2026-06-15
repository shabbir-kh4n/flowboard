# API reference

Base URL: `http://localhost:5000/api`

All endpoints except registration and login require an
`Authorization: Bearer <token>` header.

## GET /health

Liveness probe.

- **Auth:** none
