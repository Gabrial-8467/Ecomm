import { Request, Response, NextFunction } from 'express';
import { ProductService } from './product.service.js';
import { sendSuccess, sendCreated } from '../../utils/response.js';
import { paramToString } from '../../utils/params.js';
import { NotFoundError, BadRequestError } from '../../utils/errors.js';
import { parseProductsExcelBuffer } from './product-excel.js';

const productService = new ProductService();

export class ProductController {
  async getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const isStaffOrAdmin = req.user?.role === 'ADMIN' || req.user?.role === 'STAFF';
      const filters = { ...req.query } as any;

      // Prevent draft / inactive catalog data leakage to storefront
      if (!isStaffOrAdmin) {
        filters.status = 'ACTIVE';
      }

      const result = await productService.getProducts(filters);
      sendSuccess(res, result.products, undefined, 200, result.pagination);
    } catch (error) {
      next(error);
    }
  }

  async getFeatured(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await productService.getFeaturedProducts();
      sendSuccess(res, result.products);
    } catch (error) {
      next(error);
    }
  }

  async getBySlug(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const isStaffOrAdmin = req.user?.role === 'ADMIN' || req.user?.role === 'STAFF';
      const slug = paramToString(req.params.slug);
      const product = await productService.getProductBySlug(slug);

      // Prevent unpublished product leakage to storefront
      if (!isStaffOrAdmin && product.status !== 'ACTIVE' && product.status !== 'OUT_OF_STOCK') {
        throw new NotFoundError('Product not found');
      }

      sendSuccess(res, product);
    } catch (error) {
      next(error);
    }
  }

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const product = await productService.createProduct(req.body);
      sendCreated(res, product, 'Product created successfully');
    } catch (error) {
      next(error);
    }
  }

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = paramToString(req.params.id);
      const product = await productService.updateProduct(id, req.body);
      sendSuccess(res, product, 'Product updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async delete(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = paramToString(req.params.id);
      await productService.deleteProduct(id);
      sendSuccess(res, null, 'Product deactivated successfully');
    } catch (error) {
      next(error);
    }
  }

  async bulkPreview(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      let items: any[];
      if (req.file) {
        items = await parseProductsExcelBuffer(req.file.buffer);
      } else {
        const bodyItems = Array.isArray(req.body) ? req.body : req.body.items || req.body.rows;
        if (!Array.isArray(bodyItems) || bodyItems.length === 0) {
          throw new BadRequestError('Please upload an Excel (.xlsx) file or provide product rows.');
        }
        items = bodyItems;
      }
      const preview = await productService.previewBulkImport(items);
      sendSuccess(res, preview);
    } catch (error) {
      next(error);
    }
  }

  async bulkImport(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      let items: any[];
      if (req.file) {
        items = await parseProductsExcelBuffer(req.file.buffer);
      } else {
        const bodyItems = Array.isArray(req.body) ? req.body : req.body.items || req.body.rows;
        if (!Array.isArray(bodyItems) || bodyItems.length === 0) {
          throw new BadRequestError('Please upload an Excel (.xlsx) file or provide a non-empty array of product rows.');
        }
        items = bodyItems;
      }
      const result = await productService.bulkImport(items);
      sendSuccess(res, result, result.message);
    } catch (error) {
      next(error);
    }
  }

  async getBulkTemplate(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const workbookBuffer = await productService.getBulkTemplateWorkbook();
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="products_bulk_import_template.xlsx"'
      );
      res.status(200).send(workbookBuffer);
    } catch (error) {
      next(error);
    }
  }
}

