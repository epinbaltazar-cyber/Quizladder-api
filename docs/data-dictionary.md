# Data dictionary

Generated from the database by `npm run docs:dictionary` on 2026-12-17, then described by hand.

### `answers`

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `answer_id` | integer | no | auto number | ; PK | Unique identifier for the submitted answer. |
| `player_id` | integer | no |  | ; FK REFERENCES players(player_id) ON UPDATE CASCADE ON DELETE CASCADE; UNIQUE (uq_answers_player_question) | Player who submitted the answer. |
| `question_id` | integer | no |  | ; FK REFERENCES questions(question_id) ON UPDATE CASCADE ON DELETE RESTRICT; UNIQUE (uq_answers_player_question) | Question that was answered; each player may answer it once. |
| `choice_id` | integer | yes |  | FK REFERENCES choices(choice_id) ON UPDATE CASCADE ON DELETE SET NULL | Selected choice; nullable if the choice record is removed. |
| `is_correct` | boolean | no | `false` |  | Server-calculated result of the submitted choice. |
| `answered_at` | timestamp with time zone | no | `now()` |  | Time the answer was submitted. |

### `choices`

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `choice_id` | integer | no | auto number | ; PK | Unique identifier for the choice. |
| `question_id` | integer | no |  | ; FK REFERENCES questions(question_id) ON UPDATE CASCADE ON DELETE CASCADE | Question that owns this choice. |
| `choice_text` | text | no |  |  | Text displayed to the player. |
| `is_correct` | boolean | no | `false` |  | Whether this choice is the answer; host APIs enforce exactly one correct choice. |
| `position` | integer | no |  |  | Display order for the choice. |

### `game_sessions`

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `session_id` | integer | no | auto number | ; PK | Unique database identifier for the game session. |
| `set_id` | integer | no |  | ; FK REFERENCES question_sets(set_id) ON UPDATE CASCADE ON DELETE RESTRICT | Question set selected for the game. |
| `host_id` | integer | no |  | ; FK REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT | Account that created and controls the game. |
| `join_pin` | character varying(6) | no |  | ; UNIQUE (game_sessions_join_pin_key) | Public six-digit code players use to join. |
| `status` | character varying(20) | no | `'LOBBY'` |  | Current lifecycle state: lobby, running, or closed. |
| `max_players` | integer | no | `4` |  | Maximum allowed player count. |
| `started_at` | timestamp with time zone | yes |  |  | Time the host started the game. |
| `ended_at` | timestamp with time zone | yes |  |  | Time the host closed or completed the game. |
| `created_at` | timestamp with time zone | no | `now()` |  | Time the game session was created. |
| `current_position` | integer | no | `1` |  | Current question position in the selected set. |
| `current_player_id` | integer | yes |  | FK REFERENCES players(player_id) ON UPDATE CASCADE ON DELETE SET NULL | Player whose turn is active. |
| `turn_started_at` | timestamp with time zone | yes |  |  | Time the current turn began. |
| `question_started_at` | timestamp with time zone | yes |  |  | Time the current question was issued. |
| `pending_event_type` | character varying(20) | yes |  |  | Deferred gameplay event, such as a question or punishment. |
| `pending_event_tile` | integer | yes |  |  | Board tile associated with the pending event. |
| `last_roll` | integer | yes |  |  | Most recent die result. |

### `players`

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `player_id` | integer | no | auto number | ; PK | Unique identifier for the player in a session. |
| `session_id` | integer | no |  | ; FK REFERENCES game_sessions(session_id) ON UPDATE CASCADE ON DELETE CASCADE; UNIQUE (uq_players_session_user); UNIQUE (uq_players_session_nickname); UNIQUE (uq_players_session_avatar) | Game session containing this player. |
| `user_id` | integer | no |  | ; FK REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT; UNIQUE (uq_players_session_user) | Account represented by this player. |
| `nickname` | character varying(24) | no |  | ; UNIQUE (uq_players_session_nickname) | Display name; unique within the session. |
| `score` | integer | no | `0` |  | Accumulated game score. |
| `last_seen_at` | timestamp with time zone | yes |  |  | Most recent session activity. |
| `joined_at` | timestamp with time zone | no | `now()` |  | Time the account joined the game. |
| `position` | integer | no | `1` |  | Current one-based board position from 1 to 100. |
| `avatar` | character varying(10) | no |  | ; UNIQUE (uq_players_session_avatar) | Selected avatar color; unique within the session. |
| `finish_order` | integer | yes |  |  | Placement assigned when the player finishes. |
| `finished_at` | timestamp with time zone | yes |  |  | Time the player completed the game. |

### `question_sets`

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `set_id` | integer | no | auto number | ; PK | Unique identifier for the question set. |
| `host_id` | integer | no |  | ; FK REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT | Host account that owns the set. |
| `title` | character varying(150) | no |  |  | Public title displayed in host and gameplay lists. |
| `subject` | character varying(60) | yes |  |  | Optional subject or category. |
| `is_public` | boolean | no | `false` |  | Whether the set is discoverable to eligible hosts. |
| `created_at` | timestamp with time zone | no | `now()` |  | Time the set was created. |
| `cover_url` | character varying(2048) | yes |  |  | Relative or absolute URL for the set cover image. |

### `questions`

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `question_id` | integer | no | auto number | ; PK | Unique identifier for the question. |
| `set_id` | integer | no |  | ; FK REFERENCES question_sets(set_id) ON UPDATE CASCADE ON DELETE CASCADE | Question set containing the question. |
| `question_text` | text | no |  |  | Prompt presented to the player. |
| `tier` | integer | no | `1` |  | Difficulty tier used for gameplay organization. |
| `created_at` | timestamp with time zone | no | `now()` |  | Time the question was created. |
| `position` | integer | no |  |  | Order of the question within the set. |

### `users`

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `id` | integer | no | auto number | ; PK | Primary Sequelize identifier for the account. |
| `name` | character varying(255) | no |  |  | Legacy display-name field retained by the initial migration. |
| `email` | character varying(255) | no |  | ; UNIQUE (users_email_key) | Account email address; unique across users. |
| `password` | character varying(255) | yes |  |  | Legacy password field; retained for migration compatibility and not used for login. |
| `createdAt` | timestamp with time zone | no | `now()` |  | Sequelize legacy creation timestamp. |
| `updatedAt` | timestamp with time zone | no | `now()` |  | Sequelize legacy update timestamp. |
| `user_id` | integer | no |  | UNIQUE (users_user_id_key);  | Legacy unique integer identifier retained during account migration. |
| `school_id` | character varying(20) | no |  | UNIQUE (users_school_id_key);  | Campus school identifier used for login; unique across users. |
| `full_name` | character varying(100) | no |  |  | Human-readable account name. |
| `role` | character varying(20) | no | `'PLAYER'` |  | Authorization role: PLAYER, HOST, or ADMIN. |
| `created_at` | timestamp with time zone | no |  |  | Account creation time in the account migration schema. |
| `password_hash` | character varying(60) | yes |  |  | bcrypt password hash; never stores the plaintext password. |

