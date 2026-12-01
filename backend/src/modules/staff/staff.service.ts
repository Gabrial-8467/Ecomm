import bcrypt from 'bcryptjs';
import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { BadRequestError, ConflictError, NotFoundError } from '../../utils/errors.js';
import { CreateStaffInput, UpdateStaffInput } from './staff.validation.js';

const staffSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: { auditLogs: true },
  },
} as const;

export class StaffService {
  async listStaff() {
    return prisma.user.findMany({
      where: {
        role: { in: ['ADMIN', 'STAFF'] },
      },
      select: staffSelect,
      orderBy: [{ role: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async createStaff(actorId: string, input: CreateStaffInput) {
    const cleanEmail = input.email ? input.email.trim().toLowerCase() : null;

    const existingPhone = await prisma.user.findUnique({ where: { phone: input.phone } });
    if (existingPhone) {
      throw new ConflictError('A user with this phone number already exists');
    }

    if (cleanEmail) {
      const existingEmail = await prisma.user.findFirst({
        where: { email: { equals: cleanEmail, mode: 'insensitive' } },
      });
      if (existingEmail) {
        throw new ConflictError('A user with this email address already exists');
      }
    }

    const passwordHash = await bcrypt.hash(input.password, 12);

    return prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          name: input.name,
          phone: input.phone,
          email: cleanEmail,
          passwordHash,
          role: input.role,
          status: 'ACTIVE',
        },
        select: staffSelect,
      });

      await tx.adminAuditLog.create({
        data: {
          userId: actorId,
          action: 'CREATE_STAFF',
          entity: 'User',
          entityId: created.id,
          details: {
            name: created.name,
            phone: created.phone,
            email: created.email,
            role: created.role,
          },
        },
      });

      return created;
    });
  }

  async updateStaff(actorId: string, id: string, input: UpdateStaffInput) {
    const target = await prisma.user.findFirst({
      where: { id, role: { in: ['ADMIN', 'STAFF'] } },
    });

    if (!target) {
      throw new NotFoundError('Staff member not found');
    }

    if (id === actorId) {
      if (input.role && input.role !== 'ADMIN') {
        throw new BadRequestError('You cannot downgrade your own administrator role');
      }
      if (input.status && input.status !== 'ACTIVE') {
        throw new BadRequestError('You cannot deactivate or block your own account');
      }
    }

    const cleanEmail =
      input.email === undefined ? undefined : input.email ? input.email.trim().toLowerCase() : null;

    if (cleanEmail && cleanEmail !== target.email) {
      const existingEmail = await prisma.user.findFirst({
        where: {
          email: { equals: cleanEmail, mode: 'insensitive' },
          id: { not: id },
        },
      });
      if (existingEmail) {
        throw new ConflictError('This email address is already in use by another account');
      }
    }

    const passwordResetRequested = Boolean(input.password && input.password.trim().length > 0);
    const passwordHash = passwordResetRequested
      ? await bcrypt.hash(input.password!.trim(), 12)
      : undefined;

    return prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id },
        data: {
          ...(input.name !== undefined && { name: input.name }),
          ...(cleanEmail !== undefined && { email: cleanEmail }),
          ...(input.role !== undefined && { role: input.role }),
          ...(input.status !== undefined && { status: input.status }),
          ...(passwordHash !== undefined && { passwordHash }),
        },
        select: staffSelect,
      });

      if ((input.status && input.status !== 'ACTIVE') || passwordResetRequested) {
        await tx.userSession.updateMany({
          where: { userId: id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      await tx.adminAuditLog.create({
        data: {
          userId: actorId,
          action: 'UPDATE_STAFF',
          entity: 'User',
          entityId: id,
          details: {
            ...(input.name !== undefined && { name: input.name }),
            ...(cleanEmail !== undefined && { email: cleanEmail }),
            ...(input.role !== undefined && { role: input.role }),
            ...(input.status !== undefined && { status: input.status }),
            ...(passwordResetRequested && { passwordReset: true }),
          },
        },
      });

      return updated;
    });
  }

  async listAuditLogs(params: {
    page?: number;
    limit?: number;
    entity?: string;
    action?: string;
    userId?: string;
  }) {
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(100, Math.max(1, params.limit || 25));
    const skip = (page - 1) * limit;

    const where: Prisma.AdminAuditLogWhereInput = {};
    if (params.entity) {
      where.entity = { contains: params.entity, mode: 'insensitive' };
    }
    if (params.action) {
      where.action = { contains: params.action, mode: 'insensitive' };
    }
    if (params.userId) {
      where.userId = params.userId;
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

    return {
      logs,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}

export const staffService = new StaffService();
