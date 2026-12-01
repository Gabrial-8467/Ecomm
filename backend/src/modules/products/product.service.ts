import crypto from 'crypto';
import { ProductRepository } from './product.repository.js';
import { CreateProductInput, UpdateProductInput, ProductQueryFilter } from './product.types.js';
import { NotFoundError, ConflictError } from '../../utils/errors.js';
import { prisma } from '../../config/database.js';
import { backInStockService } from '../back-in-stock/back-in-stock.service.js';
import { BulkProductRow, buildBulkTemplateWorkbook } from './product-excel.js';

function parseBulkRowFields(row: any) {
  const name = String(row.name || '').trim();
  const sku = String(row.sku || '').trim().toUpperCase();
  const rawPrice = row.price !== undefined && row.price !== null ? String(row.price).replace(/,/g, '').trim() : '';
  const price = rawPrice === '' ? NaN : Number(rawPrice);

  const rawCompareAt =
    row.compareAtPrice !== undefined && row.compareAtPrice !== null
      ? String(row.compareAtPrice).replace(/,/g, '').trim()
      : '';
  const compareAtPrice = rawCompareAt !== '' && !isNaN(Number(rawCompareAt)) ? Number(rawCompareAt) : null;

  const rawStock = row.stock !== undefined && row.stock !== null ? String(row.stock).replace(/,/g, '').trim() : '';
  const hasStock = rawStock !== '' && !isNaN(Number(rawStock));
  const parsedStockNum = hasStock ? Math.round(Number(rawStock)) : null;
  const stock = parsedStockNum !== null && parsedStockNum >= 0 ? parsedStockNum : null;

  let error: string | null = null;
  if (!name) error = 'Product name is required';
  else if (!sku) error = 'Product SKU is required';
  else if (isNaN(price) || price <= 0) error = 'Valid positive price is required';
  else if (parsedStockNum !== null && parsedStockNum < 0) error = 'Stock quantity cannot be negative';

  return { name, sku, price, compareAtPrice, hasStock, stock, error };
}

export class ProductService {
  private productRepo = new ProductRepository();

  private slugify(text: string): string {
    return text
      .toLowerCase()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  async getProducts(filters: ProductQueryFilter) {
    return this.productRepo.findMany(filters);
  }

  async getProductBySlug(slugOrId: string) {
    let product = await this.productRepo.findBySlug(slugOrId);
    if (!product) {
      product = await this.productRepo.findById(slugOrId);
    }
    if (!product) {
      throw new NotFoundError('Product not found');
    }
    return product;
  }

  async getFeaturedProducts() {
    return this.productRepo.findMany({ isFeatured: true, limit: 8, status: 'ACTIVE' });
  }

  async createProduct(input: CreateProductInput) {
    const slug = input.slug ? this.slugify(input.slug) : this.slugify(input.name);
    const existing = await this.productRepo.findBySlug(slug);
    if (existing) {
      throw new ConflictError('A product with this slug already exists');
    }

    // Ensure distinct SKUs within variants
    const skus = new Set<string>();
    for (const v of input.variants) {
      if (skus.has(v.sku)) {
        throw new ConflictError(`Duplicate SKU '${v.sku}' in variant list`);
      }
      skus.add(v.sku);
    }

    return this.productRepo.create({
      ...input,
      slug,
    });
  }

  async updateProduct(id: string, input: UpdateProductInput) {
    const product = await this.productRepo.findById(id);
    if (!product) {
      throw new NotFoundError('Product not found');
    }

    if (input.slug) {
      const slug = this.slugify(input.slug);
      const existing = await this.productRepo.findBySlug(slug);
      if (existing && existing.id !== id) {
        throw new ConflictError('Product slug already taken');
      }
      input.slug = slug;
    }

    return this.productRepo.update(id, input);
  }

  async deleteProduct(id: string) {
    const product = await this.productRepo.findById(id);
    if (!product) {
      throw new NotFoundError('Product not found');
    }
    return this.productRepo.softDelete(id);
  }

  async previewBulkImport(rows: BulkProductRow[]) {
    const parsedRows = rows.map((row, idx) => ({
      rowNumber: row.rowNumber ?? idx + 2,
      raw: row,
      parsed: parseBulkRowFields(row),
    }));

    const skus = Array.from(
      new Set(parsedRows.map((entry) => entry.parsed.sku).filter((s) => s.length > 0))
    );

    const existingVariants =
      skus.length > 0
        ? await prisma.productVariant.findMany({
            where: { sku: { in: skus } },
            select: { sku: true },
          })
        : [];
    const existingSkuSet = new Set(existingVariants.map((v) => v.sku.toUpperCase()));

    const previewRows = parsedRows.map(({ rowNumber, raw, parsed }) => ({
      rowNumber,
      name: parsed.name,
      sku: parsed.sku,
      category: (raw.categoryName || raw.categorySlug || 'living-room').trim(),
      price: isNaN(parsed.price) ? 0 : parsed.price,
      stock: parsed.stock,
      action: parsed.sku && existingSkuSet.has(parsed.sku) ? ('update' as const) : ('create' as const),
      valid: !parsed.error,
      error: parsed.error,
    }));

    const validCount = previewRows.filter((r) => r.valid).length;
    return {
      rows: previewRows,
      totalRows: previewRows.length,
      validCount,
      invalidCount: previewRows.length - validCount,
    };
  }

  async bulkImport(rows: any[]) {
    let createdCount = 0;
    let updatedCount = 0;
    const errors: { row: number; sku?: string; error: string }[] = [];

    const categories = await prisma.category.findMany();
    const brands = await prisma.brand.findMany();

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      try {
        const { name, sku, price, compareAtPrice, hasStock, stock, error } = parseBulkRowFields(row);

        if (error) throw new Error(error);

        const existingVariant = await prisma.productVariant.findUnique({
          where: { sku },
          include: { inventory: true, product: true },
        });

        if (existingVariant) {
          if (existingVariant.product.deletedAt) {
            throw new Error(`Product associated with SKU '${sku}' is archived/deleted`);
          }

          // Update existing variant
          const updateData: any = {
            price,
            compareAtPrice,
          };
          if (row.variantName) updateData.name = String(row.variantName).trim();

          await prisma.productVariant.update({
            where: { id: existingVariant.id },
            data: updateData,
          });

          if (hasStock && stock !== null) {
            const newStock = stock;
            const prevStock = existingVariant.inventory?.availableQuantity ?? 0;
            const delta = newStock - prevStock;

            if (existingVariant.inventory) {
              await prisma.inventory.update({
                where: { variantId: existingVariant.id },
                data: { availableQuantity: newStock },
              });
            } else {
              await prisma.inventory.create({
                data: {
                  variantId: existingVariant.id,
                  availableQuantity: newStock,
                },
              });
            }

            if (delta !== 0) {
              await prisma.inventoryMovement.create({
                data: {
                  variantId: existingVariant.id,
                  type: delta > 0 ? 'RESTOCK' : 'ADJUSTMENT',
                  quantity: Math.abs(delta),
                  reason: 'Bulk Excel catalog import update',
                },
              });
            }

            if (prevStock <= 0 && newStock > 0) {
              await backInStockService.notifySubscribersForVariant(existingVariant.id, newStock);
            }
          }

          updatedCount++;
        } else {
          // Create new product & variant
          const catRaw = String(row.categorySlug || row.categoryName || 'living-room').trim();
          const catLookup = catRaw.toLowerCase();
          const catSlug = this.slugify(catRaw || 'living-room') || 'living-room';
          let category = categories.find(
            (c) => c.slug === catLookup || c.slug === catSlug || c.name.toLowerCase() === catLookup
          );
          if (!category) {
            category = await prisma.category.create({
              data: {
                name: String(row.categoryName || row.categorySlug || 'Living Room').trim(),
                slug: catSlug,
              },
            });
            categories.push(category);
          }

          let brandId: string | null = null;
          if (row.brandSlug || row.brandName) {
            const brandRaw = String(row.brandSlug || row.brandName || '').trim();
            const brandLookup = brandRaw.toLowerCase();
            const brandSlug = this.slugify(brandRaw) || `brand-${crypto.randomUUID().slice(0, 6)}`;
            let brand = brands.find(
              (b) => b.slug === brandLookup || b.slug === brandSlug || b.name.toLowerCase() === brandLookup
            );
            if (!brand) {
              brand = await prisma.brand.create({
                data: {
                  name: String(row.brandName || row.brandSlug).trim(),
                  slug: brandSlug,
                },
              });
              brands.push(brand);
            }
            brandId = brand.id;
          }

          let slug = this.slugify(name) || 'product';
          const slugExists = await prisma.product.findUnique({ where: { slug } });
          if (slugExists) {
            slug = `${slug}-${crypto.randomUUID().slice(0, 6)}`;
          }

          const initialStock = hasStock && stock !== null ? stock : 5;

          const created = await prisma.product.create({
            data: {
              name,
              slug,
              description: row.description || `Handcrafted ${name} constructed with premium hardwood.`,
              categoryId: category.id,
              brandId,
              status: 'ACTIVE',
              variants: {
                create: {
                  name: row.variantName ? String(row.variantName).trim() : 'Standard Edition',
                  sku,
                  price,
                  compareAtPrice,
                  inventory: {
                    create: {
                      availableQuantity: initialStock,
                      lowStockThreshold: 3,
                    },
                  },
                },
              },
              ...(row.imageUrl && {
                images: {
                  create: {
                    url: String(row.imageUrl).trim(),
                    isPrimary: true,
                    sortOrder: 0,
                  },
                },
              }),
            },
          });

          if (row.material || row.finish || row.dimensions) {
            const specs: { name: string; value: string; groupName: string }[] = [];
            if (row.material)
              specs.push({ name: 'Material', value: String(row.material).trim(), groupName: 'Materials & Craft' });
            if (row.finish)
              specs.push({ name: 'Finish', value: String(row.finish).trim(), groupName: 'Materials & Craft' });
            if (row.dimensions)
              specs.push({ name: 'Dimensions', value: String(row.dimensions).trim(), groupName: 'Dimensions & Weight' });

            for (const sp of specs) {
              await prisma.productSpecification.create({
                data: {
                  productId: created.id,
                  name: sp.name,
                  value: sp.value,
                  groupName: sp.groupName,
                },
              });
            }
          }

          createdCount++;
        }
      } catch (err: any) {
        errors.push({
          row: row.rowNumber ?? i + 1,
          sku: row.sku,
          error: err.message || 'Failed to process row',
        });
      }
    }

    return {
      message: `Processed ${rows.length} product rows: ${createdCount} created, ${updatedCount} updated${errors.length > 0 ? `, ${errors.length} failed` : ''}`,
      total: rows.length,
      createdCount,
      updatedCount,
      failedCount: errors.length,
      errors,
    };
  }

  async getBulkTemplateWorkbook(): Promise<Buffer> {
    const [categories, brands] = await Promise.all([
      prisma.category.findMany({
        select: { name: true, slug: true },
        orderBy: { name: 'asc' },
      }),
      prisma.brand.findMany({
        select: { name: true, slug: true },
        orderBy: { name: 'asc' },
      }),
    ]);
    return buildBulkTemplateWorkbook(this.getBulkTemplate(), categories, brands);
  }

  getBulkTemplate() {
    return [
      {
        name: 'Scandinavian Solid Teak Coffee Table',
        sku: 'CT-SCAN-TEAK-01',
        variantName: 'Natural Teak Finish',
        price: 18999,
        compareAtPrice: 24999,
        categorySlug: 'tables',
        brandSlug: 'urban-living',
        stock: 12,
        description: 'Mid-century minimalist coffee table carved from seasoned CP teakwood.',
        material: 'Solid CP Teak',
        finish: 'Matte PU Coat',
        dimensions: '120cm L x 60cm W x 45cm H',
        imageUrl: 'https://images.unsplash.com/photo-1533090481720-856c6e3c1fdc?auto=format&fit=crop&w=800&q=80',
      },
      {
        name: 'Artisan Curved Fabric Armchair',
        sku: 'CHR-ART-OAT-01',
        variantName: 'Oatmeal Bouclé',
        price: 14500,
        compareAtPrice: 19000,
        categorySlug: 'chairs',
        brandSlug: 'urban-living',
        stock: 8,
        description: 'Ergonomic sculptured accent chair wrapped in stain-resistant textured bouclé.',
        material: 'Solid Ashwood Frame & High Density Foam',
        finish: 'Textured Bouclé',
        dimensions: '82cm W x 80cm D x 78cm H',
        imageUrl: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=800&q=80',
      },
    ];
  }
}
