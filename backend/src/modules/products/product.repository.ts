import { prisma } from '../../config/database.js';
import { CreateProductInput, UpdateProductInput, ProductQueryFilter } from './product.types.js';
import { Prisma } from '@prisma/client';

export class ProductRepository {
  async findMany(filters: ProductQueryFilter) {
    const page = filters.page || 1;
    const limit = filters.limit || 12;
    const skip = (page - 1) * limit;

    const where: Prisma.ProductWhereInput = {
      deletedAt: null,
      ...(filters.status ? { status: filters.status } : { status: 'ACTIVE' }),
      ...(filters.isFeatured !== undefined && { isFeatured: filters.isFeatured }),
    };

    if (filters.category) {
      where.category = {
        OR: [{ slug: filters.category }, { id: filters.category }],
      };
    }

    if (filters.brand) {
      where.brand = {
        OR: [{ slug: filters.brand }, { id: filters.brand }],
      };
    }

    if (filters.search) {
      where.OR = [
        { name: { contains: filters.search, mode: 'insensitive' } },
        { description: { contains: filters.search, mode: 'insensitive' } },
        { shortDescription: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    const variantSome: Prisma.ProductVariantWhereInput = { isActive: true };
    let hasVariantFilter = false;

    if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
      hasVariantFilter = true;
      variantSome.price = {
        ...(filters.minPrice !== undefined && { gte: filters.minPrice }),
        ...(filters.maxPrice !== undefined && { lte: filters.maxPrice }),
      };
    }

    if (filters.inStock) {
      hasVariantFilter = true;
      variantSome.inventory = {
        availableQuantity: { gt: 0 },
      };
    }

    if (hasVariantFilter) {
      where.variants = { some: variantSome };
    }

    let orderBy: Prisma.ProductOrderByWithRelationInput = { createdAt: 'desc' };
    if (filters.sort === 'bestseller') {
      orderBy = { isBestSeller: 'desc' };
    }

    const isPriceSort = filters.sort === 'price_asc' || filters.sort === 'price_desc';

    const [allOrPagedProducts, total] = await Promise.all([
      prisma.product.findMany({
        where,
        ...(isPriceSort ? {} : { skip, take: limit }),
        orderBy,
        include: {
          category: { select: { id: true, name: true, slug: true } },
          brand: { select: { id: true, name: true, slug: true, logo: true } },
          images: {
            orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
          },
          variants: {
            where: { isActive: true },
            include: { inventory: true },
            orderBy: { price: 'asc' },
          },
          specifications: true,
        },
      }),
      prisma.product.count({ where }),
    ]);

    let products = allOrPagedProducts;
    if (filters.sort === 'price_asc') {
      products = [...allOrPagedProducts].sort((a, b) => {
        const minA = a.variants[0] ? Number(a.variants[0].price) : 0;
        const minB = b.variants[0] ? Number(b.variants[0].price) : 0;
        return minA - minB;
      }).slice(skip, skip + limit);
    } else if (filters.sort === 'price_desc') {
      products = [...allOrPagedProducts].sort((a, b) => {
        const maxA = a.variants[a.variants.length - 1] ? Number(a.variants[a.variants.length - 1].price) : 0;
        const maxB = b.variants[b.variants.length - 1] ? Number(b.variants[b.variants.length - 1].price) : 0;
        return maxB - maxA;
      }).slice(skip, skip + limit);
    }

    return {
      products,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findBySlug(slug: string) {
    return prisma.product.findFirst({
      where: { slug, deletedAt: null },
      include: {
        category: true,
        brand: true,
        images: {
          orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
        },
        variants: {
          where: { isActive: true },
          include: { inventory: true },
        },
        specifications: true,
        reviews: {
          where: { isApproved: true },
          include: { user: { select: { name: true } } },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
  }

  async findById(id: string, includeDeleted = false) {
    return prisma.product.findFirst({
      where: { id, ...(includeDeleted ? {} : { deletedAt: null }) },
      include: {
        category: true,
        brand: true,
        images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }] },
        variants: { include: { inventory: true } },
        specifications: true,
        reviews: {
          where: { isApproved: true },
          include: { user: { select: { name: true } } },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
  }

  async create(data: CreateProductInput & { slug: string }) {
    return prisma.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: {
          name: data.name,
          slug: data.slug,
          description: data.description,
          shortDescription: data.shortDescription,
          categoryId: data.categoryId,
          brandId: data.brandId,
          status: data.status || 'DRAFT',
          isFeatured: data.isFeatured || false,
          isBestSeller: data.isBestSeller || false,
          images: {
            create: data.images?.map((img, index) => ({
              url: img.url,
              altText: img.altText || data.name,
              isPrimary: img.isPrimary !== undefined ? img.isPrimary : index === 0,
              sortOrder: img.sortOrder || index,
            })) || [],
          },
          specifications: {
            create: data.specifications?.map((spec) => ({
              name: spec.name,
              value: spec.value,
              groupName: spec.groupName,
            })) || [],
          },
        },
      });

      // Create variants with their inventory records and movement logs
      for (const variantData of data.variants) {
        const variant = await tx.productVariant.create({
          data: {
            productId: product.id,
            name: variantData.name,
            sku: variantData.sku,
            price: variantData.price,
            compareAtPrice: variantData.compareAtPrice,
            weight: variantData.weight,
            attributes: variantData.attributes,
            inventory: {
              create: {
                availableQuantity: variantData.initialStock || 0,
                reservedQuantity: 0,
                lowStockThreshold: variantData.lowStockThreshold || 5,
              },
            },
          },
        });

        if (variantData.initialStock && variantData.initialStock > 0) {
          await tx.inventoryMovement.create({
            data: {
              variantId: variant.id,
              type: 'RESTOCK',
              quantity: variantData.initialStock,
              reason: 'Initial stock intake upon product creation',
            },
          });
        }
      }

      return tx.product.findUnique({
        where: { id: product.id },
        include: {
          images: true,
          variants: { include: { inventory: true } },
          specifications: true,
        },
      });
    });
  }

  async update(id: string, data: UpdateProductInput) {
    return prisma.$transaction(async (tx) => {
      if (data.specifications) {
        await tx.productSpecification.deleteMany({ where: { productId: id } });
        await tx.productSpecification.createMany({
          data: data.specifications.map((s) => ({
            productId: id,
            name: s.name,
            value: s.value,
            groupName: s.groupName,
          })),
        });
      }

      if (data.images) {
        await tx.productImage.deleteMany({ where: { productId: id } });
        await tx.productImage.createMany({
          data: data.images.map((img, idx) => ({
            productId: id,
            url: img.url,
            altText: img.altText || null,
            sortOrder: img.sortOrder ?? idx,
            isPrimary: img.isPrimary ?? idx === 0,
          })),
        });
      }

      if (data.variants && data.variants.length > 0) {
        for (const v of data.variants) {
          if (v.id) {
            const updatedVariant = await tx.productVariant.updateMany({
              where: { id: v.id, productId: id },
              data: {
                name: v.name,
                sku: v.sku,
                price: v.price,
                compareAtPrice: v.compareAtPrice,
                weight: v.weight,
              },
            });
            if (updatedVariant.count === 1 && v.lowStockThreshold !== undefined) {
              await tx.inventory.updateMany({
                where: { variantId: v.id },
                data: { lowStockThreshold: v.lowStockThreshold },
              });
            }
          }
        }
      }

      const { specifications, variants, images, ...productFields } = data;
      return tx.product.update({
        where: { id },
        data: productFields,
        include: {
          images: true,
          variants: { include: { inventory: true } },
          specifications: true,
        },
      });
    });
  }

  async softDelete(id: string) {
    return prisma.product.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        status: 'INACTIVE',
      },
    });
  }
}
