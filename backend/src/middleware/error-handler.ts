import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/app-error';

export const notFound: RequestHandler = () => {
  throw new AppError(404, 'NOT_FOUND', 'Not found');
};

/** Every error response has the shape { error: { code, message, fields? } }. */
export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  if (err instanceof AppError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } });
    return;
  }

  if (err instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of err.issues) fields[issue.path.join('.')] ??= issue.message;
    res.status(400).json({
      error: { code: 'VALIDATION_ERROR', message: 'Please check the details.', fields },
    });
    return;
  }

  // Errors from express.json(): malformed JSON, body too large
  const status: unknown = err?.status;
  if (typeof status === 'number' && status >= 400 && status < 500) {
    res.status(status).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request' } });
    return;
  }

  console.error(err);
  res.status(500).json({
    error: { code: 'SERVER_ERROR', message: 'Something went wrong. Please try again.' },
  });
};
