import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/role.js';
import { validate } from '../../middleware/validate.js';
import { sendSuccess } from '../../utils/response.js';
import { paramToString } from '../../utils/params.js';
import { wishlistService } from './wishlist.service.js';

const addWishlistSchema = z.object({
  productId: z.string().min(1, 'productId is required'),
});

const mergeWishlistSchema = z.object({
  productIds: z.array(z.string().min(1)).max(100),
});

export const wishlistRoutes = Router();

wishlistRoutes.use(requireAuth, requireRole('CUSTOMER'));

wishlistRoutes.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const items = await wishlistService.getWishlist(req.user!.id);
    sendSuccess(res, items);
  } catch (error) {
    next(error);
  }
});

wishlistRoutes.post(
  '/items',
  validate({ body: addWishlistSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const items = await wishlistService.addItem(req.user!.id, req.body.productId);
      sendSuccess(res, items, 'Saved to wishlist');
    } catch (error) {
      next(error);
    }
  }
);

wishlistRoutes.post(
  '/merge',
  validate({ body: mergeWishlistSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const items = await wishlistService.mergeGuestItems(req.user!.id, req.body.productIds);
      sendSuccess(res, items, 'Wishlist synced');
    } catch (error) {
      next(error);
    }
  }
);

wishlistRoutes.delete('/items/:productId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const productId = paramToString(req.params.productId);
    const items = await wishlistService.removeItem(req.user!.id, productId);
    sendSuccess(res, items, 'Removed from wishlist');
  } catch (error) {
    next(error);
  }
});

wishlistRoutes.delete('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    await wishlistService.clearWishlist(req.user!.id);
    sendSuccess(res, [], 'Wishlist cleared');
  } catch (error) {
    next(error);
  }
});
