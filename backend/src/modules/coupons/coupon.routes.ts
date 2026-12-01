import { Router } from 'express';
import { z } from 'zod';
import { CouponController } from './coupon.controller.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/role.js';
import { validate } from '../../middleware/validate.js';
import { couponLimiter } from '../../middleware/rate-limiter.js';

const controller = new CouponController();

const validateCouponBody = z.object({
  code: z.string().trim().min(1, 'Coupon code is required'),
  subtotal: z.coerce.number().min(0, 'Subtotal must be non-negative'),
});

const createCouponBody = z.object({
  code: z.string().trim().min(2, 'Coupon code is required').max(50),
  description: z.string().max(500).optional(),
  discountType: z.enum(['PERCENTAGE', 'FIXED']),
  discountValue: z.coerce.number().positive('Discount value must be positive'),
  minimumOrder: z.coerce.number().min(0).optional(),
  maximumDiscount: z.coerce.number().positive().optional(),
  usageLimit: z.coerce.number().int().positive().optional(),
  startsAt: z.coerce.date().optional(),
  expiresAt: z.coerce.date().optional(),
});

const updateCouponBody = z.object({
  code: z.string().trim().min(2).max(50).optional(),
  description: z.string().max(500).nullable().optional(),
  discountType: z.enum(['PERCENTAGE', 'FIXED']).optional(),
  discountValue: z.coerce.number().positive().optional(),
  minimumOrder: z.coerce.number().min(0).optional(),
  maximumDiscount: z.coerce.number().positive().nullable().optional(),
  usageLimit: z.coerce.number().int().positive().nullable().optional(),
  isActive: z.boolean().optional(),
  startsAt: z.coerce.date().nullable().optional(),
  expiresAt: z.coerce.date().nullable().optional(),
});

export const adminCouponRoutes = Router();

adminCouponRoutes.get('/', requireAuth, requireRole('ADMIN', 'STAFF'), controller.getAll);
adminCouponRoutes.post('/', requireAuth, requireRole('ADMIN'), validate({ body: createCouponBody }), controller.create);
adminCouponRoutes.put('/:id', requireAuth, requireRole('ADMIN'), validate({ body: updateCouponBody }), controller.update);
adminCouponRoutes.delete('/:id', requireAuth, requireRole('ADMIN'), controller.delete);

export const storefrontCouponRoutes = Router();

storefrontCouponRoutes.post('/validate', couponLimiter, validate({ body: validateCouponBody }), controller.validate);
