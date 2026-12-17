# User guide: Quizladder API

How each kind of user works with the API. Base URL: `https://quizladder-api-epinbaltazar.onrender.com/api/v1`. Every endpoint can be tried in live Swagger UI at [https://quizladder-api-epinbaltazar.onrender.com/api/v1/docs/](https://quizladder-api-epinbaltazar.onrender.com/api/v1/docs/).

## Players

1. Register with `POST /auth/register` using `school_id`, `full_name`, `email`, and `password`. The server creates a `PLAYER` account regardless of any role supplied. Errors: `VALIDATION_FAILED`, `SCHOOL_ID_TAKEN`, `EMAIL_TAKEN`.
2. Log in with `POST /auth/login`. Keep the returned JWT and send `Authorization: Bearer <token>` on protected player calls. Errors: `VALIDATION_FAILED`, `INVALID_CREDENTIALS`.
3. Read `GET /sessions/{code}` for the lobby or status, then join with `POST /sessions/{code}/join` using a nickname and optional avatar. Rejoining uses the existing player for the account. Errors: `NOT_FOUND`, `NICKNAME_TAKEN`, `AVATAR_UNAVAILABLE`, `PLAYER_ALREADY_JOINED`, `SESSION_NOT_JOINABLE`.
4. When the host starts the game, read `GET /sessions/{code}/question`, roll with `POST /sessions/{code}/roll`, and submit `question_id` plus `choice_id` to `POST /sessions/{code}/answers`. The server decides correctness and updates position. Errors: `NOT_YOUR_TURN`, `QUESTION_EXPIRED`, `ANSWER_ALREADY_SUBMITTED`, `INVALID_QUESTION`, `INVALID_CHOICE`.
5. Read `GET /sessions/{code}/leaderboard` for ranks and scores. A player counts as completed when every ladder tier is finished and the final score is successfully recorded.

## Hosts

1. Log in as a HOST or ADMIN. Create a question set with `POST /question-sets`, then add questions and choices with `POST /question-sets/{id}/questions`. Upload a cover with `PUT /question-sets/{id}/cover` when needed. Errors: `FORBIDDEN`, `VALIDATION_FAILED`, `NOT_FOUND`.
2. Start a session with `POST /sessions` using `set_id` and `max_players`. Share the returned six-digit `code`. Players join through `POST /sessions/{code}/join`; start play with `POST /sessions/{code}/start`.
3. Use `POST /sessions/{code}/roll` for the turn, deliver the returned question, and submit or record outcomes. Punishments use `POST /sessions/{code}/events/punishment`. End the session with `POST /sessions/{code}/close`; then read `/sessions/{code}/leaderboard` or `/results`.

## Admins

Administrators list accounts with `GET /users` and promote or demote accounts with `PATCH /users/{id}/role`. The first server administrator is created by `scripts/create-admin.js` from `ADMIN_SCHOOL_ID` and `ADMIN_PASSWORD`. Errors: `FORBIDDEN`, `VALIDATION_FAILED`, `NOT_FOUND`, `SELF_ROLE_CHANGE`, `USER_NOT_FOUND`.

## The Library Game Hub

Send `GET /results` with `X-Hub-Key: <HUB_API_KEY>`. Add `?since=2026-12-17T00:00:00Z` to include only games that ended after that time. Read `GET /game-info` for game metadata and `GET /health` for service/database status. Errors: `HUB_KEY_REQUIRED`, `INVALID_SINCE`.

## When something goes wrong

All errors use `{ "error": { "code": "...", "message": "...", "details": [] } }`. Common codes are `AUTH_REQUIRED`, `INVALID_CREDENTIALS`, `FORBIDDEN`, `VALIDATION_FAILED`, `NOT_FOUND`, `CONFLICT`, `SCHOOL_ID_TAKEN`, `EMAIL_TAKEN`, and `HUB_KEY_REQUIRED`. Check the HTTP status, code, and `details` rather than parsing the message for workflow decisions.
