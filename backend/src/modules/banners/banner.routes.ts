import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/database.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/role.js';
import { validate } from '../../middleware/validate.js';
import { sendSuccess, sendCreated } from '../../utils/response.js';
import { NotFoundError } from '../../utils/errors.js';

const safeUrlSchema = z
  .string()
  .trim()
  .min(1)
  .refine((val) => val.startsWith('/') || /^https?:\/\//i.test(val), {
    message: 'URL must start with /, http://, or https://',
  });

const createBannerSchema = z.object({
  title: z.string().trim().min(1, 'Banner title is required').max(200),
  subtitle: z.string().trim().max(300).nullable().optional(),
  imageUrl: safeUrlSchema,
  linkUrl: safeUrlSchema.nullable().optional(),
  position: z.string().trim().min(1).max(50).optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.coerce.number().int().min(0).max(10000).optional(),
});

const updateBannerSchema = z.object({
  title: z.string().trim().min(1, 'Banner title cannot be empty').max(200).optional(),
  subtitle: z.string().trim().max(300).nullable().optional(),
  imageUrl: safeUrlSchema.optional(),
  linkUrl: safeUrlSchema.nullable().optional(),
  position: z.string().trim().min(1).max(50).optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.coerce.number().int().min(0).max(10000).optional(),
});

async function listActiveBanners(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const banners = await prisma.banner.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
    });
    sendSuccess(res, banners);
  } catch (error) {
    next(error);
  }
}

async function listAllBanners(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const banners = await prisma.banner.findMany({ orderBy: { sortOrder: 'asc' } });
    sendSuccess(res, banners);
  } catch (error) {
    next(error);
  }
}

async function createBanner(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { title, subtitle, imageUrl, linkUrl, position, isActive, sortOrder } = req.body;

    const banner = await prisma.banner.create({
      data: {
        title,
        subtitle: subtitle || null,
        imageUrl,
        linkUrl: linkUrl || '/products',
        position: position || 'hero',
        isActive: isActive !== undefined ? Boolean(isActive) : true,
        sortOrder: sortOrder !== undefined ? Number(sortOrder) : 0,
      },
    });

    sendCreated(res, banner, 'Banner created successfully');
  } catch (error) {
    next(error);
  }
}

async function updateBanner(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = String(req.params.id);
    const { title, subtitle, imageUrl, linkUrl, position, isActive, sortOrder } = req.body;

    const existing = await prisma.banner.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError('Banner not found');
    }

    const banner = await prisma.banner.update({
      where: { id },
      data: {
        ...(title !== undefined && { title }),
        ...(subtitle !== undefined && { subtitle: subtitle || null }),
        ...(imageUrl !== undefined && { imageUrl }),
        ...(linkUrl !== undefined && { linkUrl: linkUrl || null }),
        ...(position !== undefined && { position }),
        ...(isActive !== undefined && { isActive: Boolean(isActive) }),
        ...(sortOrder !== undefined && { sortOrder: Number(sortOrder) }),
      },
    });

    sendSuccess(res, banner, 'Banner updated successfully');
  } catch (error) {
    next(error);
  }
}

async function deleteBanner(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = String(req.params.id);
    const existing = await prisma.banner.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError('Banner not found');
    }

    await prisma.banner.delete({ where: { id } });
    sendSuccess(res, null, 'Banner deleted successfully');
  } catch (error) {
    next(error);
  }
}

export const adminBannerRoutes = Router();

adminBannerRoutes.get('/', requireAuth, requireRole('ADMIN', 'STAFF'), listAllBanners);
adminBannerRoutes.post('/', requireAuth, requireRole('ADMIN', 'STAFF'), validate({ body: createBannerSchema }), createBanner);
adminBannerRoutes.put('/:id', requireAuth, requireRole('ADMIN', 'STAFF'), validate({ body: updateBannerSchema }), updateBanner);
adminBannerRoutes.delete('/:id', requireAuth, requireRole('ADMIN'), deleteBanner);

export const storefrontBannerRoutes = Router();

storefrontBannerRoutes.get('/', listActiveBanners);
