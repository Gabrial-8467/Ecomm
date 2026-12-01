import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/role.js';
import { validate } from '../../middleware/validate.js';
import { staffController } from './staff.controller.js';
import { auditLogQuerySchema, createStaffSchema, updateStaffSchema } from './staff.validation.js';

export const adminStaffRoutes = Router();
adminStaffRoutes.use(requireAuth, requireRole('ADMIN'));
adminStaffRoutes.get('/', staffController.listStaff);
adminStaffRoutes.post('/', validate({ body: createStaffSchema }), staffController.createStaff);
adminStaffRoutes.patch('/:id', validate({ body: updateStaffSchema }), staffController.updateStaff);

export const adminAuditLogRoutes = Router();
adminAuditLogRoutes.use(requireAuth, requireRole('ADMIN'));
adminAuditLogRoutes.get('/', validate({ query: auditLogQuerySchema }), staffController.listAuditLogs);
