import { prisma } from '../../config/database.js';
import { BadRequestError, ConflictError, NotFoundError } from '../../utils/errors.js';

export class CouponService {
  async getAllCoupons() {
    return prisma.coupon.findMany({
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { redemptions: true } } },
    });
  }

  async validateCoupon(code: string, subtotal: number) {
    const coupon = await prisma.coupon.findUnique({
      where: { code: code.toUpperCase() },
    });

    if (!coupon || !coupon.isActive) {
      throw new BadRequestError('Invalid or inactive coupon code');
    }

    const now = new Date();
    if (coupon.startsAt && coupon.startsAt > now) throw new BadRequestError('Coupon not yet active');
    if (coupon.expiresAt && coupon.expiresAt < now) throw new BadRequestError('Coupon expired');
    if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
      throw new BadRequestError('Coupon usage limit reached');
    }
    if (Number(coupon.minimumOrder) > 0 && subtotal < Number(coupon.minimumOrder)) {
      throw new BadRequestError(`Coupon requires minimum cart subtotal of ₹${coupon.minimumOrder}`);
    }

    let discount = 0;
    if (coupon.discountType === 'PERCENTAGE') {
      discount = (subtotal * Number(coupon.discountValue)) / 100;
      if (coupon.maximumDiscount && discount > Number(coupon.maximumDiscount)) {
        discount = Number(coupon.maximumDiscount);
      }
    } else {
      discount = Number(coupon.discountValue);
    }

    discount = Math.min(discount, subtotal);

    return {
      code: coupon.code,
      discountType: coupon.discountType,
      discountAmount: discount,
      description: coupon.description,
    };
  }

  async createCoupon(data: {
    code: string;
    description?: string;
    discountType: 'PERCENTAGE' | 'FIXED';
    discountValue: number;
    minimumOrder?: number;
    maximumDiscount?: number;
    usageLimit?: number;
    startsAt?: Date;
    expiresAt?: Date;
  }) {
    return prisma.coupon.create({
      data: {
        ...data,
        code: data.code.toUpperCase(),
      },
    });
  }

  async updateCoupon(
    id: string,
    data: {
      code?: string;
      description?: string | null;
      discountType?: 'PERCENTAGE' | 'FIXED';
      discountValue?: number;
      minimumOrder?: number;
      maximumDiscount?: number | null;
      usageLimit?: number | null;
      isActive?: boolean;
      startsAt?: Date | null;
      expiresAt?: Date | null;
    }
  ) {
    const existing = await prisma.coupon.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError('Coupon not found');

    const normalizedCode = data.code !== undefined ? data.code.trim().toUpperCase() : undefined;
    if (normalizedCode && normalizedCode !== existing.code) {
      const duplicate = await prisma.coupon.findUnique({ where: { code: normalizedCode } });
      if (duplicate) {
        throw new ConflictError('A coupon with this code already exists');
      }
    }

    return prisma.coupon.update({
      where: { id },
      data: {
        ...(normalizedCode !== undefined && { code: normalizedCode }),
        ...(data.description !== undefined && { description: data.description }),
        ...(data.discountType !== undefined && { discountType: data.discountType }),
        ...(data.discountValue !== undefined && { discountValue: data.discountValue }),
        ...(data.minimumOrder !== undefined && { minimumOrder: data.minimumOrder }),
        ...(data.maximumDiscount !== undefined && { maximumDiscount: data.maximumDiscount }),
        ...(data.usageLimit !== undefined && { usageLimit: data.usageLimit }),
        ...(data.isActive !== undefined && { isActive: data.isActive }),
        ...(data.startsAt !== undefined && { startsAt: data.startsAt }),
        ...(data.expiresAt !== undefined && { expiresAt: data.expiresAt }),
      },
      include: { _count: { select: { redemptions: true } } },
    });
  }

  async deleteCoupon(id: string) {
    const coupon = await prisma.coupon.findUnique({
      where: { id },
      include: { _count: { select: { redemptions: true } } },
    });
    if (!coupon) throw new NotFoundError('Coupon not found');
    if (coupon._count.redemptions > 0) {
      throw new ConflictError(
        'Cannot delete a coupon that has already been redeemed; deactivate it instead.'
      );
    }
    return prisma.coupon.delete({ where: { id } });
  }
}
