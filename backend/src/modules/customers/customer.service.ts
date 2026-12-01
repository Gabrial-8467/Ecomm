import { prisma } from '../../config/database.js';
import { NotFoundError } from '../../utils/errors.js';

export class CustomerService {
  async getCustomers(page = 1, limit = 20, search?: string) {
    const skip = (page - 1) * limit;

    const where: any = { role: 'CUSTOMER' };
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [customers, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip,
        take: limit,
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          status: true,
          createdAt: true,
          _count: {
            select: { orders: true, reviews: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.user.count({ where }),
    ]);

    return {
      customers,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getCustomerById(id: string) {
    const customer = await prisma.user.findUnique({
      where: { id },
      include: {
        addresses: true,
        orders: {
          take: 10,
          orderBy: { createdAt: 'desc' },
          include: { items: true },
        },
      },
    });

    if (!customer) throw new NotFoundError('Customer not found');
    return customer;
  }

  async deleteCustomer(actorId: string, id: string) {
    const customer = await prisma.user.findFirst({
      where: { id, role: 'CUSTOMER' },
      select: { id: true, name: true, phone: true, email: true },
    });

    if (!customer) throw new NotFoundError('Customer not found');

    await prisma.$transaction(async (tx) => {
      // Remove reviews first since Review.user relation does not cascade on delete.
      await tx.review.deleteMany({ where: { userId: id } });
      await tx.user.delete({ where: { id } });
      await tx.adminAuditLog.create({
        data: {
          userId: actorId,
          action: 'DELETE_CUSTOMER',
          entity: 'User',
          entityId: id,
          details: {
            name: customer.name,
            phone: customer.phone,
            email: customer.email,
          },
        },
      });
    });
  }
}
