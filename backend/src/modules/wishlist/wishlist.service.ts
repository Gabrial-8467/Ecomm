import { prisma } from '../../config/database.js';
import { NotFoundError } from '../../utils/errors.js';

export interface WishlistItemDto {
  productId: string;
  name: string;
  slug: string;
  price: number;
  compareAtPrice: number | null;
  image: string;
  categoryName?: string;
  defaultVariantId?: string;
}

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=600&q=80';

export class WishlistService {
  async getWishlist(userId: string): Promise<WishlistItemDto[]> {
    const rows = await prisma.wishlistItem.findMany({
      where: {
        userId,
        product: {
          deletedAt: null,
          status: { in: ['ACTIVE', 'OUT_OF_STOCK'] },
        },
      },
      include: {
        product: {
          include: {
            category: { select: { name: true } },
            images: {
              orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
              take: 1,
            },
            variants: {
              where: { isActive: true },
              orderBy: { price: 'asc' },
              take: 1,
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return rows.map((row) => {
      const primaryVariant = row.product.variants[0];
      return {
        productId: row.product.id,
        name: row.product.name,
        slug: row.product.slug,
        price: primaryVariant ? Number(primaryVariant.price) : 0,
        compareAtPrice: primaryVariant?.compareAtPrice
          ? Number(primaryVariant.compareAtPrice)
          : null,
        image: row.product.images[0]?.url || FALLBACK_IMAGE,
        categoryName: row.product.category?.name,
        defaultVariantId: primaryVariant?.id,
      };
    });
  }

  async addItem(userId: string, productId: string): Promise<WishlistItemDto[]> {
    const product = await prisma.product.findFirst({
      where: {
        id: productId,
        deletedAt: null,
        status: { in: ['ACTIVE', 'OUT_OF_STOCK'] },
      },
      select: { id: true },
    });

    if (!product) {
      throw new NotFoundError('Product not found');
    }

    await prisma.wishlistItem.upsert({
      where: { userId_productId: { userId, productId } },
      create: { userId, productId },
      update: {},
    });

    return this.getWishlist(userId);
  }

  async mergeGuestItems(userId: string, productIds: string[]): Promise<WishlistItemDto[]> {
    const uniqueIds = Array.from(new Set(productIds.filter(Boolean)));
    if (uniqueIds.length > 0) {
      const validProducts = await prisma.product.findMany({
        where: {
          id: { in: uniqueIds },
          deletedAt: null,
          status: { in: ['ACTIVE', 'OUT_OF_STOCK'] },
        },
        select: { id: true },
      });

      if (validProducts.length > 0) {
        await prisma.wishlistItem.createMany({
          data: validProducts.map((p) => ({ userId, productId: p.id })),
          skipDuplicates: true,
        });
      }
    }

    return this.getWishlist(userId);
  }

  async removeItem(userId: string, productId: string): Promise<WishlistItemDto[]> {
    await prisma.wishlistItem.deleteMany({
      where: { userId, productId },
    });
    return this.getWishlist(userId);
  }

  async clearWishlist(userId: string): Promise<void> {
    await prisma.wishlistItem.deleteMany({
      where: { userId },
    });
  }
}

export const wishlistService = new WishlistService();
