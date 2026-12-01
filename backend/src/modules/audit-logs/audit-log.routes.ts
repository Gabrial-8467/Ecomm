import { Router, Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/database.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/role.js';
import { validate } from '../../middleware/validate.js';
import { sendSuccess } from '../../utils/response.js';

const auditLogQuerySchema = z.object({
  page: z.string().regex(/^\d+$/).optional(),
  limit: z.string().regex(/^\d+$/).optional(),
  entity: z.string().trim().max(100).optional(),
  action: z.string().trim().max(100).optional(),
  userId: z.string().trim().max(100).optional(),
});

export const adminAuditLogRoutes = Router();

adminAuditLogRoutes.get(
  '/',
  requireAuth,
  requireRole('ADMIN'),
  validate({ query: auditLogQuerySchema }),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const page = Math.max(1, req.query.page ? parseInt(String(req.query.page), 10) : 1);
      const limit = Math.min(100, Math.max(1, req.query.limit ? parseInt(String(req.query.limit), 10) : 25));
      const skip = (page - 1) * limit;

      const where: Prisma.AdminAuditLogWhereInput = {};
      if (req.query.entity) {
        where.entity = { contains: String(req.query.entity), mode: 'insensitive' };
      }
      if (req.query.action) {
        where.action = { contains: String(req.query.action), mode: 'insensitive' };
      }
      if (req.query.userId) {
        where.userId = String(req.query.userId);
      }

      const [logs, total] = await Promise.all([
        prisma.adminAuditLog.findMany({
          where,
          skip,
          take: limit,
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                role: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.adminAuditLog.count({ where }),
      ]);

      sendSuccess(res, logs, undefined, 200, {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      });
    } catch (error) {
      next(error);
    }
  }
);
