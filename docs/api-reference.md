# API reference: Quizladder API 1.0.0

Generated from `src/docs/openapi.yaml` by `npm run docs:api`. Base URL: `/api/v1`. Try every endpoint in Swagger UI at `/api/v1/docs/`.

Every error answers `{ "error": { "code": "...", "message": "..." } }`. "Login" means the header `Authorization: Bearer <token>`.

## Hub Contract

| Method | Path | What it does | Needs | Answers |
|---|---|---|---|---|
| GET | `/health` | Is the API up, and can it reach the database? | nothing | 200, 503 |
| GET | `/game-info` | What the Hub shows about this game | nothing | 200 |
| GET | `/results` | Finished games, every player, and the podium (rule 7) | X-Hub-Key | 200, 400, 401 |

## Accounts

| Method | Path | What it does | Needs | Answers |
|---|---|---|---|---|
| POST | `/auth/register` | Create a PLAYER account | nothing | 201, 400, 409 |
| POST | `/auth/login` | School ID and password in, a token out | nothing | 200, 400, 401 |
| GET | `/auth/me` | The account of the token | login | 200, 401 |
| GET | `/users` | List accounts (ADMIN only) | login | 200, 401, 403 |
| PATCH | `/users/{id}/role` | Change an account role (ADMIN only) | login | 200, 400, 401, 403, 409 |

## Question Bank

| Method | Path | What it does | Needs | Answers |
|---|---|---|---|---|
| GET | `/question-sets` | List the logged-in host's question sets | login | 200, 400, 401, 403 |
| POST | `/question-sets` | Create a question set | login | 201, 400, 401, 403 |
| GET | `/question-sets/{id}` | Read a question set | login | 200, 400, 401, 403, 404 |
| PUT | `/question-sets/{id}` | Update question-set metadata | login | 200, 400, 401, 403, 404, 409 |
| DELETE | `/question-sets/{id}` | Delete an unused question set | login | 204, 400, 401, 403, 404, 409 |
| GET | `/question-sets/{id}/questions` | List a set's questions with choices | login | 200, 400, 401, 403, 404 |
| POST | `/question-sets/{id}/questions` | Add a question and its choices atomically | login | 201, 400, 401, 403, 404, 409 |
| PATCH | `/question-sets/{id}/questions/{questionId}` | Update a question and optionally replace its choices | login | 200, 400, 401, 403, 404, 409 |
| DELETE | `/question-sets/{id}/questions/{questionId}` | Delete a question | login | 204, 400, 401, 403, 404, 409 |
| PUT | `/question-sets/{id}/cover` | Upload a question-set cover | login | 200, 400, 401, 403, 404, 409, 413 |

## Gameplay

| Method | Path | What it does | Needs | Answers |
|---|---|---|---|---|
| GET | `/sessions` | Check the authenticated gameplay route | login | 200, 401, 403 |
| POST | `/sessions` | Create a lobby for an owned four-choice question set | login | 201, 400, 401, 403, 404, 409 |
| GET | `/sessions/{code}` | Read the current shared game state | login | 200, 400, 401, 403, 404 |
| PATCH | `/sessions/{code}` | Advance the question cursor by exactly one | login | 200, 400, 401, 403, 404, 409 |
| POST | `/sessions/{code}/join` | Join an open lobby using only a nickname | login | 201, 400, 401, 403, 404, 409 |
| POST | `/sessions/{code}/start` | Start a lobby with at least two players | login | 200, 400, 401, 403, 404, 409 |
| POST | `/sessions/{code}/roll` | Roll the server-generated six-sided die for the current player | login | 200, 400, 401, 403, 404, 409 |
| GET | `/sessions/{code}/question` | Read the active question without its correct-answer flag | login | 200, 400, 401, 403, 404, 409 |
| POST | `/sessions/{code}/answers` | Submit the current roller's selected question choice | login | 200, 400, 401, 403, 404, 409 |
| POST | `/sessions/{code}/events/answer` | Submit an answer using the event-action alias | login | 200, 400, 401, 403, 404, 409 |
| POST | `/sessions/{code}/events/punishment` | Deduct one to six tiles from another seated player | login | 200, 400, 401, 403, 404, 409 |
| GET | `/sessions/{code}/leaderboard` | Read finish-order rankings and live positions | login | 200, 400, 401, 403, 404 |
| POST | `/sessions/{code}/close` | Close a game after every player has finished | login | 200, 400, 401, 403, 404, 409 |

