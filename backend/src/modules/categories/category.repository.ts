import { prisma } from '../../config/database.js';
import { CreateCategoryInput, UpdateCategoryInput } from './category.types.js';

export class CategoryRepository {
  async findAll(includeInactive = false) {
    return prisma.category.findMany({
      where: includeInactive ? undefined : { isActive: true },
      include: {
        children: {
          where: includeInactive ? undefined : { isActive: true },
          orderBy: { sortOrder: 'asc' },
        },
        _count: {
          select: {
            products: {
              where: includeInactive ? { deletedAt: null } : { deletedAt: null, status: 'ACTIVE' },
            },
          },
        },
      },
      orderBy: { sortOrder: 'asc' },
    });
  }

  async findRootCategories(includeInactive = false) {
    return prisma.category.findMany({
      where: {
        parentId: null,
        ...(includeInactive ? {} : { isActive: true }),
      },
      include: {
        children: {
          where: includeInactive ? {} : { isActive: true },
          orderBy: { sortOrder: 'asc' },
        },
        _count: {
          select: {
            products: {
              where: includeInactive ? { deletedAt: null } : { deletedAt: null, status: 'ACTIVE' },
            },
          },
        },
      },
      orderBy: { sortOrder: 'asc' },
    });
  }

  async findBySlug(slug: string, includeInactive = false) {
    return prisma.category.findFirst({
      where: {
        slug,
        ...(includeInactive ? {} : { isActive: true }),
      },
      include: {
        parent: true,
        children: {
          where: includeInactive ? undefined : { isActive: true },
          orderBy: { sortOrder: 'asc' },
        },
        _count: {
          select: {
            products: {
              where: includeInactive ? { deletedAt: null } : { deletedAt: null, status: 'ACTIVE' },
            },
          },
        },
      },
    });
  }

  async findById(id: string) {
    return prisma.category.findUnique({
      where: { id },
      include: {
        parent: true,
        children: true,
      },
    });
  }

  async create(data: CreateCategoryInput & { slug: string }) {
    return prisma.category.create({
      data,
    });
  }

  async update(id: string, data: UpdateCategoryInput) {
    return prisma.category.update({
      where: { id },
      data,
    });
  }

  async delete(id: string) {
    return prisma.category.delete({
      where: { id },
    });
  }
}
