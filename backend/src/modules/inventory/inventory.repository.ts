import { prisma } from '../../config/database.js';
import { StockAdjustmentInput, InventoryQueryFilter } from './inventory.types.js';
import { BadRequestError, NotFoundError } from '../../utils/errors.js';
import { Prisma } from '@prisma/client';
import { backInStockService } from '../back-in-stock/back-in-stock.service.js';

export class InventoryRepository {
  async findInventoryList(filters: InventoryQueryFilter) {
    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const skip = (page - 1) * limit;

    const where: Prisma.InventoryWhereInput = {};

    if (filters.search) {
      where.variant = {
        OR: [
          { sku: { contains: filters.search, mode: 'insensitive' } },
          { name: { contains: filters.search, mode: 'insensitive' } },
          { product: { name: { contains: filters.search, mode: 'insensitive' } } },
        ],
      };
    }

    if (filters.lowStockOnly) {
      const allItems = await prisma.inventory.findMany({
        where,
        include: {
          variant: {
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  images: { where: { isPrimary: true }, take: 1 },
                },
              },
            },
          },
        },
        orderBy: { updatedAt: 'desc' },
      });

      const lowStockItems = allItems.filter(
        (item) => item.availableQuantity <= item.lowStockThreshold
      );
      const total = lowStockItems.length;

      return {
        items: lowStockItems.slice(skip, skip + limit),
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
      };
    }

    const [items, total] = await Promise.all([
      prisma.inventory.findMany({
        where,
        skip,
        take: limit,
        include: {
          variant: {
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  images: { where: { isPrimary: true }, take: 1 },
                },
              },
            },
          },
        },
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.inventory.count({ where }),
    ]);

    return {
      items,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findMovements(variantId?: string, limit = 50) {
    return prisma.inventoryMovement.findMany({
      where: variantId ? { variantId } : undefined,
      include: {
        variant: {
          include: {
            product: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  async adjustStock(input: StockAdjustmentInput) {
    return prisma.$transaction(async (tx) => {
      const inventory = await tx.inventory.findUnique({
        where: { variantId: input.variantId },
      });

      if (!inventory) {
        throw new NotFoundError('Inventory record for variant not found');
      }

      const previousAvailable = inventory.availableQuantity;

      if (input.quantityDelta < 0) {
        const deduct = Math.abs(input.quantityDelta);
        const atomicDeduct = await tx.inventory.updateMany({
          where: {
            variantId: input.variantId,
            availableQuantity: { gte: deduct },
          },
          data: {
            availableQuantity: { decrement: deduct },
          },
        });
        if (atomicDeduct.count !== 1) {
          throw new BadRequestError(
            `Insufficient stock. Current available: ${inventory.availableQuantity}, requested deduction: ${deduct}`
          );
        }
      } else if (input.quantityDelta > 0) {
        await tx.inventory.update({
          where: { variantId: input.variantId },
          data: {
            availableQuantity: { increment: input.quantityDelta },
          },
        });
      }

      const updated = await tx.inventory.findUniqueOrThrow({
        where: { variantId: input.variantId },
      });
      const newAvailable = updated.availableQuantity;

      await tx.inventoryMovement.create({
        data: {
          variantId: input.variantId,
          type: input.type,
          quantity: Math.abs(input.quantityDelta),
          reason: input.reason,
          reference: input.reference,
        },
      });

      // Automatic trigger: If stock was replenished into positive available quantity, notify waitlist subscribers
      let notifiedCount = 0;
      if ((previousAvailable <= 0 && newAvailable > 0) || (input.type === 'RESTOCK' && newAvailable > 0)) {
        const notifyResult = await backInStockService.notifySubscribersForVariant(
          input.variantId,
          newAvailable,
          tx
        );
        notifiedCount = notifyResult.notifiedCount;
      }

      return {
        ...updated,
        notifiedSubscribersCount: notifiedCount,
      };
    });
  }

  async updateThreshold(variantId: string, lowStockThreshold: number) {
    const record = await prisma.inventory.findUnique({
      where: { variantId },
    });
    if (!record) {
      throw new NotFoundError('Inventory record not found for variant');
    }

    return prisma.inventory.update({
      where: { variantId },
      data: { lowStockThreshold },
    });
  }
}
