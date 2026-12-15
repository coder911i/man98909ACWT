const config = require('../config/env');
const { isEngineFailure, isPrismaError, lastLine } = require('../utils/prismaEngine');

const errorHandler = (err, req, res, next) => {
  // Prisma's query-engine process being down isn't a bug in the request —
  // log it as one compact, greppable line and answer 503 so clients (and
  // monitoring) can tell "try again" apart from a real server error.
  if (isPrismaError(err) && isEngineFailure(err)) {
    console.error(`[prisma] Query engine unavailable on ${req.method} ${req.originalUrl}: ${lastLine(err)}`);
    return res.status(503).json({
      success: false,
      message: 'Service temporarily unavailable. Please try again in a moment.'
    });
  }

  console.error('[Error Handler Log]:', err);

  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';
  // err.statusCode is only ever set deliberately by our own error classes
  // (OrderError, ShiprocketError, the CORS rejection in server.js, etc.)
  // with a message written to be shown to a caller. Anything without one is
  // an unexpected failure - a bug, a DB engine crash, a third-party library
  // throwing - whose raw `message` can contain file paths, query text, or
  // other internals, so it's never handed to a recognized case below.
  const isRecognized = Boolean(err.statusCode);

  // Handle Prisma Unique Constraint Error (P2002)
  if (err.code === 'P2002') {
    statusCode = 400;
    const fields = err.meta ? err.meta.target : [];
    message = `Duplicate field value entered for fields: ${fields.join(', ')}`;
  } else if (err.code === 'P2025') {
    // Handle Prisma Record Not Found (P2025)
    statusCode = 404;
    message = err.meta && err.meta.cause ? err.meta.cause : 'Record not found';
  } else if (err.code === 'P2003') {
    // Handle Prisma Foreign Key Constraint Failure (P2003)
    statusCode = 400;
    message = 'This record cannot be deleted because it is still referenced by other records.';
  } else if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid token. Please log in again.';
  } else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Your token has expired. Please log in again.';
  } else if (!isRecognized && config.NODE_ENV !== 'development') {
    statusCode = 500;
    message = 'Internal Server Error';
  }

  res.status(statusCode).json({
    success: false,
    message,
    stack: config.NODE_ENV === 'development' ? err.stack : undefined
  });
};

module.exports = errorHandler;
