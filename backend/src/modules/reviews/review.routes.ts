import { Router } from 'express';
import { z } from 'zod';
import { reviewController } from './review.controller.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/role.js';
import { validate } from '../../middleware/validate.js';

const submitReviewBody = z.object({
  productId: z.string().trim().min(1, 'Product ID is required'),
  rating: z.coerce.number().int().min(1, 'Rating must be between 1 and 5').max(5, 'Rating must be between 1 and 5'),
  comment: z.string().trim().min(1, 'Review comment is required').max(2000),
});

export const adminReviewRoutes = Router();

adminReviewRoutes.get('/', requireAuth, requireRole('ADMIN', 'STAFF'), reviewController.getAdminReviews);
adminReviewRoutes.patch('/:id/approval', requireAuth, requireRole('ADMIN', 'STAFF'), reviewController.toggleApproval);
adminReviewRoutes.delete('/:id', requireAuth, requireRole('ADMIN', 'STAFF'), reviewController.deleteReview);

export const storefrontReviewRoutes = Router();

storefrontReviewRoutes.get('/product/:productId', reviewController.getProductReviews);
storefrontReviewRoutes.post('/', requireAuth, requireRole('CUSTOMER'), validate({ body: submitReviewBody }), reviewController.submitReview);
