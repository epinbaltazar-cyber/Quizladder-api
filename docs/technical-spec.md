# Technical specification: Quizladder API

Version 1.0.0, SE1 final build. Developer: Rainier Barintos (epinbaltazar-cyber), BSCS 3-1. Group: Group 8.

## 1. Purpose and scope

Quizladder is a multiplayer, campus-library quiz and board game. Players join a six-digit game session, roll a die, answer questions, receive tile outcomes, and progress toward tile 100. Hosts manage question sets and run sessions. Administrators manage account roles. The Library Game Hub reads public game metadata and finished-game results.

SE1 covers the Node.js/Express backend, PostgreSQL persistence, authentication, validation, and API contracts. SE2 adds the browser or mobile frontend. The backend remains responsible for game rules, state transitions, and protected results.

## 2. Architecture

![Architecture](diagrams/architecture.png)

Each request enters `src/app.js`, passes Helmet and CORS middleware, and is mounted under `/api/v1`. Route files select the operation and apply role checks and validators. Controllers parse validated input and call services. Services enforce gameplay or account rules and call repositories or Sequelize models. The middleware or error handler converts failures into the common `{ "error": { "code", "message" } }` response.

| Layer | Folder | Responsibility | Never |
|---|---|---|---|
| Routes | `src/routes` | Map HTTP methods and paths; attach authentication, role, and validation middleware. | Do not contain database queries or gameplay calculations. |
| Validators | `src/validators` | Describe and enforce request shape, formats, identifiers, and numeric ranges. | Do not fetch records or return HTTP responses. |
| Controllers | `src/controllers` | Read validated request values and invoke services; send the HTTP response. | Do not implement domain rules or raw SQL. |
| Services | `src/services` | Enforce account, question-bank, and gameplay rules and coordinate repositories/models. | Do not assemble Express responses. |
| Repositories | `src/repositories` | Centralize selected persistence operations and query construction. | Do not decide authorization or HTTP status. |
| Models | `src/models` | Define Sequelize entities and associations between users, question sets, games, players, and answers. | Do not replace database or API validation. |

## 3. Data

The database has seven application tables: Users, QuestionSets, Questions, Choices, GameSessions, Players, and Answers, plus Sequelize migration metadata. See the [data dictionary](data-dictionary.md) for generated columns and constraints.

![ERD](diagrams/erd.png)

PostgreSQL enforces primary keys, foreign keys, uniqueness, nullability, and migrations define relevant checks. The application maps selected database constraint names through `src/errors/constraint-map.js` to stable HTTP 409 codes such as `SCHOOL_ID_TAKEN`, `NICKNAME_TAKEN`, `ANSWER_ALREADY_SUBMITTED`, and `QUESTION_SET_IN_USE`.

## 4. Security

| Concern | Decision |
|---|---|
| Passwords | bcrypt hashes passwords; plaintext passwords are never stored. |
| Login and tokens | Login returns a signed JWT with a configured lifetime. Protected routes require `Authorization: Bearer <token>`. |
| Roles | The server distinguishes PLAYER, HOST, and ADMIN; public registration always creates PLAYER accounts. |
| Input | Express-validator validates body, query, and route values before controllers run. |
| Trust boundary | The server validates question sets, rolls, answers, positions, ownership, and role permissions; the client cannot mark a player correct or change the session state directly. |
| Browsers (CORS) | CORS allows only origins listed in `CORS_ORIGINS`; credentials and origins are configured per environment. |
| The Hub | `/results` requires the `X-Hub-Key` header. `/health` and `/game-info` are public Hub discovery endpoints. |

## 5. Quality

Jest provides unit and HTTP coverage. The repository currently passes 56 tests across 16 suites. The normal and coverage scripts run in-band, recreate the test database configuration, and require at least 60% global line coverage; the latest run reports 92.8% line coverage. The Postman collection contains 60 saved requests and assertions and can play a game through completion. GitHub Actions runs migrations and the CS 313 check after every push and manual dispatch.

## 6. Deployment

Render deploys the Node web service and PostgreSQL database from `render.yaml`. The start command migrates the database, creates or ensures the configured administrator, and starts `src/server.js`. Production is available at `https://quizladder-api-epinbaltazar.onrender.com/api/v1`; Swagger UI is at `/api/v1/docs/`. Render free-plan services may sleep and databases or services may be time-limited, so the first request can incur a cold start.

## 7. Decisions and their reasons

| Decision | Reason | Alternative not taken |
|---|---|---|
| Decision | Reason | Alternative not taken | Cost accepted |
|---|---|---|---|
| Use Express with route/controller/service/repository layers | Clear responsibility boundaries make account and gameplay logic testable and maintainable. | Put all logic in route handlers. | More files and additional integration between layers. |
| Store persisted state in PostgreSQL with Sequelize | Transactions and relational constraints fit account, set, session, and answer relationships. | Store game state in memory. | Database setup and migrations are required in every environment. |
| Use JWT bearer authentication | Stateless tokens are compatible with browser, mobile, and API clients. | Server-side sessions. | The server must protect secret configuration and cannot revoke a token immediately before expiry. |
| Authorize with `PLAYER`, `HOST`, and `ADMIN` roles | Roles match real user actions and the Hub contract. | Permit every authenticated user to manage content. | Role promotion and authorization checks add maintenance work. |
| Keep gameplay state and correctness server-side | Prevents clients from fabricating rolls, scores, or answer correctness. | Let the frontend submit final results. | Gameplay actions require more API calls and strict state-machine handling. |
| Deploy through Render Blueprint | One declarative file provisions the web service and database together. | Configure infrastructure manually in the dashboard. | Environment secrets must still be supplied and free-tier services have cold starts. |
