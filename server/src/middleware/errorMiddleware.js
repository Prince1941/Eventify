import { sendError } from '../utils/apiResponse.js';

export class ApiError extends Error {
  constructor(statusCode, message, errors = undefined) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
  }
}

export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function notFoundHandler(req, res) {
  return sendError(res, {
    status: 404,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof ApiError) {
    return sendError(res, {
      status: err.statusCode,
      message: err.message,
      errors: err.errors,
    });
  }

  if (err?.name === 'ValidationError') {
    const errors = {};
    for (const [key, detail] of Object.entries(err.errors || {})) {
      errors[key] = detail.message;
    }
    return sendError(res, {
      status: 400,
      message: 'Validation failed.',
      errors,
    });
  }

  if (err?.name === 'CastError') {
    return sendError(res, {
      status: 400,
      message: `Invalid identifier format for "${err.path}".`,
    });
  }

  if (err?.code === 11000) {
    const duplicateKey = Object.keys(err.keyPattern || {})[0] || 'field';
    return sendError(res, {
      status: 409,
      message: `Duplicate value for "${duplicateKey}".`,
    });
  }

  if (err?.name === 'JsonWebTokenError' || err?.name === 'TokenExpiredError') {
    return sendError(res, {
      status: 401,
      message: 'Authentication token is invalid or expired.',
    });
  }

  console.error('Unhandled server error:', err);
  return sendError(res, {
    status: 500,
    message: err?.message || 'Internal server error',
  });
}
