const constraints = {
  uq_player_nickname: {
    status: 409,
    code: 'NICKNAME_TAKEN',
    message: 'That nickname is already used in this game.',
  },
  uq_players_session_nickname: {
    status: 409,
    code: 'NICKNAME_TAKEN',
    message: 'That nickname is already used in this game.',
  },
  uq_players_session_user: {
    status: 409,
    code: 'PLAYER_ALREADY_JOINED',
    message: 'You already joined this game.',
  },
  uq_players_session_avatar: {
    status: 409,
    code: 'AVATAR_UNAVAILABLE',
    message: 'That avatar is already used in this game.',
  },
  uq_answers_player_question: {
    status: 409,
    code: 'ANSWER_ALREADY_SUBMITTED',
    message: 'You have already answered this question.',
  },
  game_sessions_set_id_fkey: {
    status: 409,
    code: 'QUESTION_SET_IN_USE',
    message: 'This question set was used in a game and cannot be deleted.',
  },
  users_school_id_key: {
    status: 409,
    code: 'SCHOOL_ID_TAKEN',
    message: 'An account with that school ID already exists.',
  },
  users_email_key: {
    status: 409,
    code: 'EMAIL_TAKEN',
    message: 'An account with that email already exists.',
  },
};

function mapConstraintError(error) {
  const constraint = error.constraint || (error.parent && error.parent.constraint);
  if (constraint && constraints[constraint]) {
    return { statusCode: constraints[constraint].status, ...constraints[constraint] };
  }

  if (error.name === 'SequelizeUniqueConstraintError') {
    const fields = Object.keys(error.fields || {});
    const field = fields[0] || (error.errors && error.errors[0] && error.errors[0].path);
    if (field === 'school_id') return { statusCode: 409, ...constraints.users_school_id_key };
    if (field === 'email') return { statusCode: 409, ...constraints.users_email_key };
  }

  return null;
}

module.exports = { mapConstraintError };