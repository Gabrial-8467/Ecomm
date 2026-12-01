import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { CreateDeliveryZoneInput, UpdateDeliveryZoneInput } from './delivery.types.js';

export class DeliveryRepository {
  async findAllZones(includeInactive = false) {
    return prisma.deliveryZone.findMany({
      where: includeInactive ? undefined : { isActive: true },
      orderBy: { name: 'asc' },
    });
  }

  async findById(id: string) {
    return prisma.deliveryZone.findUnique({
      where: { id },
    });
  }

  async findZoneByPincode(pincode: string) {
    return prisma.deliveryZone.findFirst({
      where: {
        isActive: true,
        pincodes: {
          has: pincode,
        },
      },
    });
  }

  async create(data: CreateDeliveryZoneInput) {
    return prisma.deliveryZone.create({
      data,
    });
  }

  async update(id: string, data: UpdateDeliveryZoneInput) {
    return prisma.deliveryZone.update({
      where: { id },
      data,
    });
  }

  async delete(id: string) {
    return prisma.deliveryZone.delete({
      where: { id },
    });
  }

  async recordUnserviceableDemand(input: {
    pincode: string;
    city?: string;
    state?: string;
    source?: 'CHECK' | 'CHECKOUT';
  }) {
    const cleanCity = input.city?.trim() || undefined;
    const cleanState = input.state?.trim() || undefined;
    const isCheckout = input.source === 'CHECKOUT';

    return prisma.unserviceablePincodeDemand.upsert({
      where: { pincode: input.pincode },
      create: {
        pincode: input.pincode,
        city: cleanCity,
        state: cleanState,
        requestCount: 1,
        checkCount: isCheckout ? 0 : 1,
        checkoutCount: isCheckout ? 1 : 0,
        lastRequestedAt: new Date(),
      },
      update: {
        requestCount: { increment: 1 },
        ...(isCheckout ? { checkoutCount: { increment: 1 } } : { checkCount: { increment: 1 } }),
        ...(cleanCity && { city: cleanCity }),
        ...(cleanState && { state: cleanState }),
        lastRequestedAt: new Date(),
      },
    });
  }

  async findUnserviceableDemands(filters: { page?: number; limit?: number; search?: string }) {
    const page = Math.max(1, filters.page || 1);
    const limit = Math.min(100, Math.max(1, filters.limit || 20));
    const skip = (page - 1) * limit;

    const where: Prisma.UnserviceablePincodeDemandWhereInput = {};
    if (filters.search) {
      where.OR = [
        { pincode: { contains: filters.search } },
        { city: { contains: filters.search, mode: 'insensitive' } },
        { state: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      prisma.unserviceablePincodeDemand.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ requestCount: 'desc' }, { lastRequestedAt: 'desc' }],
      }),
      prisma.unserviceablePincodeDemand.count({ where }),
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

  async clearDemandByPincodes(pincodes: string[]) {
    if (pincodes.length === 0) return;
    return prisma.unserviceablePincodeDemand.deleteMany({
      where: { pincode: { in: pincodes } },
    });
  }

  async findDemandById(id: string) {
    return prisma.unserviceablePincodeDemand.findUnique({ where: { id } });
  }

  async deleteDemandById(id: string) {
    return prisma.unserviceablePincodeDemand.delete({ where: { id } });
  }
}
