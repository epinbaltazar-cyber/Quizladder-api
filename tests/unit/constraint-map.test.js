const { mapConstraintError } = require('../../src/errors/constraint-map');

test.each([
  ['school_id', 'SCHOOL_ID_TAKEN'],
  ['email', 'EMAIL_TAKEN'],
])('maps a duplicate %s value to a 409 conflict', (field, code) => {
  expect(mapConstraintError({
    name: 'SequelizeUniqueConstraintError',
    fields: { [field]: 'duplicate-value' },
  })).toMatchObject({ statusCode: 409, code });
});
