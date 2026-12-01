import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/errors.js';
import { sendError } from '../utils/response.js';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    sendError(res, err.statusCode, err.code, err.message, err.details);
    return;
  }

  if (err instanceof ZodError) {
    const details = err.errors.map((e) => ({
      field: e.path.join('.'),
      message: e.message,
    }));
    sendError(res, 422, 'VALIDATION_ERROR', details[0]?.message || 'Validation failed', details);
    return;
  }

  // Prisma unique constraint violation
  if ('code' in err && (err as { code?: string }).code === 'P2002') {
    const meta = (err as { meta?: { target?: string[] } }).meta;
    const fields = meta?.target ? meta.target.join(', ') : 'field';
    sendError(res, 409, 'DUPLICATE_RESOURCE', `A record with this ${fields} already exists.`);
    return;
  }

  // Prisma foreign key constraint violation
  if ('code' in err && (err as { code?: string }).code === 'P2003') {
    sendError(
      res,
      409,
      'RESOURCE_IN_USE',
      'This resource is referenced by existing records and cannot be deleted.'
    );
    return;
  }

  // Prisma record not found
  if ('code' in err && (err as { code?: string }).code === 'P2025') {
    sendError(res, 404, 'NOT_FOUND', 'Requested resource was not found.');
    return;
  }

  logger.error('Unhandled Application Error:', err);

  const message = env.NODE_ENV === 'production' ? 'An internal server error occurred.' : err.message;
  const details = env.NODE_ENV === 'development' ? err.stack : undefined;

  sendError(res, 500, 'INTERNAL_SERVER_ERROR', message, details);
}
