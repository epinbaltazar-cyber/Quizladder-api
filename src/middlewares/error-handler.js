'use strict';

const { AppError } = require('../errors/app-error');
const { mapConstraintError } = require('../errors/constraint-map');
const { validationResult } = require('express-validator');

module.exports = (err, req, res, next) => {
  // Handle mapped DB constraint errors
  const mappedError = mapConstraintError(err);
  if (mappedError) {
    return res.status(mappedError.statusCode).json({
      error: { code: mappedError.code, message: mappedError.message },
    });
  }

  // Handle custom AppError instances
  if (err instanceof AppError) {
    return res.status(err.status).json({
      error: {
        code: err.code || 'INTERNAL_ERROR',
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
      },
    });
  }

  const validation = validationResult(req);
  if (!validation.isEmpty()) {
    return res.status(400).json({
      error: {
        code: 'VALIDATION_FAILED',
        message: 'The request contains invalid fields.',
        details: validation.array().map(({ path, param, msg }) => ({
          field: path || param,
          message: msg,
        })),
      },
    });
  }

  // Fallback internal server error
  console.error(err);
  return res.status(500).json({
    error: 'Internal Server Error',
  });
};