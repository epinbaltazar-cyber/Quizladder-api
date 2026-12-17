# [Quizladder] API

[![CS 313 check](https://github.com/epinbaltazar-cyber/Quizladder-api/actions/workflows/check.yml/badge.svg)](https://github.com/epinbaltazar-cyber/Quizladder-api/actions/workflows/check.yml)

Backend API for **[Quizladder]**, a tournament game for the SorSU Bulan Campus library.
CS 313 Software Engineering 1, A.Y. 2026-2027.

Live API:
https://quizladder-api-epinbaltazar.onrender.com/api/v1

**Swagger UI:** [Live API documentation](https://quizladder-api-epinbaltazar.onrender.com/api/v1/docs/)

- Developer: [Rainier Barintos] ([Epinbaltazar-cyber]), BSCS [3-1]
- Group and game concept: [Group 8]

This is my own build of my group's game concept. Every commit in this repository was made by me, with Git, on my own computer or in my own Codespace.

## Portfolio documentation

- [Technical specification](docs/technical-spec.md)
- [Data dictionary](docs/data-dictionary.md)
- [API reference](docs/api-reference.md)
- [User guide](docs/user-guide.md)
- [SE2 handoff](docs/se2-handoff.md)
- [Architecture and design diagrams](docs/diagrams/)

## Deploying to Render

This repository includes a Render Blueprint in [`render.yaml`](render.yaml). To deploy:

1. Push the `feature/deploy` branch to GitHub.
2. In Render, select **New > Blueprint** and connect this repository.
3. Set the `HUB_API_KEY`, `CORS_ORIGINS`, `ADMIN_SCHOOL_ID`, and `ADMIN_PASSWORD` environment variables when prompted.
4. Deploy the Blueprint to create the API service and PostgreSQL database.

The live service is [deployed at `/api/v1`](https://quizladder-api-epinbaltazar.onrender.com/api/v1), and its interactive Swagger documentation is available at [`/docs/`](https://quizladder-api-epinbaltazar.onrender.com/api/v1/docs/).

## Tech stack

| Layer | Tool |
|---|---|
| Runtime | Node.js 22 LTS or newer |
| Web framework | Express 5 |
| Database | PostgreSQL 16 or newer |
| ORM and migrations | Sequelize 6 with sequelize-cli |

## Setup

```
git clone [repository-url]
cd [folder-name]
npm install
```

Copy `.env.example` to `.env`, then put your own PostgreSQL password in `DB_PASSWORD`.

```
npm run db:create     (first time only)
npm run db:migrate
npm run db:seed
npm run db:check
npm run dev
```

## Tests

Run the unit and HTTP test suites with:

```
npm test
```

Run them with the line-coverage report and 60% minimum line-coverage gate:

```
npm run test:coverage
```

Jest recreates a separate PostgreSQL database named `<DB_NAME>_test`; it does not
use the development database. Keep a local PostgreSQL instance available and set
the normal `DB_*` values in `.env`. If you change the seeded demo-account
password, set `DEMO_PASSWORD` for the test process. Coverage output is written
under `coverage/`, which is ignored by Git.

## Environment variables

| Key | Example | Purpose |
|---|---|---|
| NODE_ENV | development | Which config block to use |
| PORT | 3001 | Port the API listens on (the library assigns the final port at deployment) |
| DB_HOST | 127.0.0.1 | PostgreSQL host |
| DB_PORT | 5432 | PostgreSQL port |
| DB_NAME | your_game_slug | Database name: your game slug, with underscores |
| DB_USER | postgres | Database user |
| DB_PASSWORD | (your own) | Database password. Never commit this. |
| DATABASE_URL | (optional) | Managed PostgreSQL connection URL; replaces the five `DB_*` connection settings outside tests. |
| DB_SSL | false | Set to `true` to require verified TLS for PostgreSQL. |
| JWT_SECRET | 64 random hex characters | Signs login tokens. Keep it secret and use a different value in each environment. |
| JWT_EXPIRES_IN | 1h | Login-token lifetime. |
| HUB_API_KEY | dev-hub-key | Key the Library Game Hub sends to read results. The library gives the real one at deployment. |
| CORS_ORIGINS | http://localhost:5173 | Comma-separated browser origins permitted to read API responses. |
| ADMIN_SCHOOL_ID | (Render dashboard) | School ID for the first production administrator. |
| ADMIN_PASSWORD | (Render dashboard) | Password for the first production administrator. Never commit this. |
| DEMO_PASSWORD | (optional) | Override the seeded demo password used by HTTP tests. |

Render's `start:render` command applies migrations, creates the administrator from
`ADMIN_SCHOOL_ID` and `ADMIN_PASSWORD`, and starts the API without loading demo
seeders. Keep the admin password, Hub key, and allowed origins in Render's
environment settings, not in this repository.




Start the API with `npm run dev`, then open the public Swagger UI at
`http://localhost:3001/api/v1/docs/`. The OpenAPI 3 document is also available
as JSON at `http://localhost:3001/api/v1/openapi.json`.

To try a protected endpoint, call `POST /api/v1/auth/login`, click **Authorize**
in Swagger UI, and paste the returned token. The docs pages do not require a
token.

## Endpoints (Hub Contract v1.3)

Base URL: `http://localhost:3001/api/v1`

| Method | Path | Purpose | Success |
|---|---|---|---|
| GET | /health | Is the API up and can it reach the database? | 200 (503 when the database is down) |
| GET | /game-info | Slug, name, group, developer, description, player limits, version | 200 |
| GET | /results | Finished games, every player, and the top 3. Needs the `X-Hub-Key` header. Optional `?since=` | 200 (401 without the key) |
| POST | /auth/register | Create a PLAYER account | 201 |
| POST | /auth/login | Exchange a school ID and password for a JWT | 200 (401 for either invalid credential) |
| GET | /auth/me | Read the account represented by a bearer token | 200 (401 without a valid token) |
| GET | /users | List accounts (ADMIN only) | 200 (401/403 otherwise) |
| PATCH | /users/:id/role | Change an account role (ADMIN only) | 200 (409 when changing your own role) |

### Demo accounts

The local seed data creates school IDs `2099-0001` through `2099-0004`; `2099-0004`
is a local-only administrator. Their shared development password is
`Aklat-Demo-2026`. Seeded accounts are for local development only; never deploy
those credentials or seed data to a live environment. New registrations always
receive the `PLAYER` role.

Send authenticated requests with `Authorization: Bearer <token>`. Tokens are
signed, not encrypted; never put passwords or other sensitive information in a
token payload.

## What "completed" means in my game

A player completes the game when they finish answering all ladder tiers of questions and their final score is successfully recorded, regardless of whether individual answers were correct or incorrect.

## Tables

- `Players` - Stores user identity details and unique student identifiers.
- `Questions` - Holds the library tournament questions, organized by difficulty tiers with JSON-stored options and correct answers.
- `GameSessions` - Tracks individual playthrough instances, linking players to their scores, highest tiers reached, and completion status.
- `PlayerAnswers` - Records individual answers submitted by players for each question within a game session, tracking correctness.

## Database scripts

| Command | What it does |
|---|---|
| npm run db:migrate | Runs migrations that have not run yet |
| npm run db:migrate:status | Lists every migration as up or down |
| npm run db:seed | Loads the seed data |
| npm run db:check | Counts the rows in every table |
| npm run db:reset | Empties the database, rebuilds every table and reloads the seed data |
| npm run check | Runs the same automatic check that GitHub runs after every push |
