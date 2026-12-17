# SE2 handoff: building the Quizladder frontend

## Connection

| Item | Value |
|---|---|
| Base URL (production) | https://quizladder-api-epinbaltazar.onrender.com/api/v1 |
| Base URL (local) | http://localhost:3001/api/v1 |
| Contract | Hub Contract v1.3; Swagger UI at `/docs/`, `src/docs/openapi.yaml` |
| Live Swagger UI | https://quizladder-api-epinbaltazar.onrender.com/api/v1/docs/ |
| CORS | Add the exact frontend origin to `CORS_ORIGINS`, comma-separated. Example: `https://your-front-end.onrender.com,http://localhost:5173`. |
| Login | `POST /auth/login` returns `{ token, token_type, expires_in, user }`. Store the token securely, and send `Authorization: Bearer <token>`. On `401 AUTH_REQUIRED`, return to login and remove the expired or invalid token. |
| First request | Render free services may sleep. Allow a retry and show a loading state while `/health` or the first API request wakes the service. |

## Screens and the endpoints they use

| Screen | Endpoints |
|---|---|
| Login and registration | `POST /auth/register`, `POST /auth/login`, `GET /auth/me` |
| Player lobby | `GET /sessions/{code}`, `POST /sessions/{code}/join`, `GET /sessions/{code}/leaderboard` |
| Gameplay | `POST /sessions/{code}/start`, `POST /sessions/{code}/roll`, `GET /sessions/{code}/question`, `POST /sessions/{code}/answers`, `POST /sessions/{code}/events/punishment` |
| Host question bank | `GET /question-sets`, `POST /question-sets`, `PUT /question-sets/{id}`, `DELETE /question-sets/{id}`, `GET|POST|PATCH|DELETE /question-sets/{id}/questions` |
| Cover upload | `PUT /question-sets/{id}/cover` with `multipart/form-data` |
| Admin accounts | `GET /users`, `PATCH /users/{id}/role` |
| Hub and status | `GET /health`, `GET /game-info`, `GET /results` |

## Known limits and the SE2 backlog

## Known limits

- The production database uses the free Render tier and may incur cold starts or temporary availability limits.
- No WebSocket or real-time push channel is implemented; the frontend must poll session and question endpoints or add a real-time transport in SE2.
- The JWT is a bearer token stored by the client and expires after one hour by the default configuration.
- The API is the authoritative game state; it does not expose correct-answer flags through live gameplay questions.
- Uploaded covers are stored on the local filesystem and are therefore ephemeral unless persistent storage is configured.

## SE2 backlog by priority

1. Build responsive Player, Host, and Admin screens and login/role routing.
2. Add polling or WebSocket synchronization for lobby, turn, question, and leaderboard updates.
3. Build question-set and question editors with cover upload feedback.
4. Add confirmation, reconnection, and retry flows for every documented error code.
5. Replace ephemeral uploaded storage with managed object storage for production.
