import { Router } from 'express';
import multer from 'multer';
import { ProductController } from './product.controller.js';
import { validate } from '../../middleware/validate.js';
import { createProductSchema, updateProductSchema, productQuerySchema } from './product.validation.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/role.js';
import { publicActionLimiter } from '../../middleware/rate-limiter.js';
import { BadRequestError } from '../../utils/errors.js';
import { backInStockController } from '../back-in-stock/back-in-stock.controller.js';

const controller = new ProductController();

const excelUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const isXlsxMime =
      file.mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    const isXlsxExt = file.originalname.toLowerCase().endsWith('.xlsx');
    if (isXlsxMime || isXlsxExt) {
      cb(null, true);
    } else {
      cb(new BadRequestError('Only Excel (.xlsx) workbooks are supported for bulk import.'));
    }
  },
});

export const adminProductRoutes = Router();

// Staff can preview drafts and inactive products in the admin API.
adminProductRoutes.get('/', requireAuth, requireRole('ADMIN', 'STAFF'), validate({ query: productQuerySchema }), controller.getAll);
adminProductRoutes.get('/bulk-template', requireAuth, requireRole('ADMIN', 'STAFF'), (req, res, next) => controller.getBulkTemplate(req, res, next));
adminProductRoutes.post('/bulk-preview', requireAuth, requireRole('ADMIN', 'STAFF'), excelUpload.single('file'), (req, res, next) => controller.bulkPreview(req, res, next));
adminProductRoutes.post('/bulk-import', requireAuth, requireRole('ADMIN', 'STAFF'), excelUpload.single('file'), (req, res, next) => controller.bulkImport(req, res, next));
adminProductRoutes.get('/:slug', requireAuth, requireRole('ADMIN', 'STAFF'), controller.getBySlug);
adminProductRoutes.post('/', requireAuth, requireRole('ADMIN', 'STAFF'), validate({ body: createProductSchema }), controller.create);
adminProductRoutes.put('/:id', requireAuth, requireRole('ADMIN', 'STAFF'), validate({ body: updateProductSchema }), controller.update);
adminProductRoutes.delete('/:id', requireAuth, requireRole('ADMIN'), controller.delete);

export const storefrontProductRoutes = Router();

// No optionalAuth: customer catalog can never see admin draft data.
storefrontProductRoutes.get('/', validate({ query: productQuerySchema }), controller.getAll);
storefrontProductRoutes.get('/featured', controller.getFeatured);
storefrontProductRoutes.get('/:slug', controller.getBySlug);
storefrontProductRoutes.post('/:id/back-in-stock', publicActionLimiter, (req, res, next) => backInStockController.subscribe(req, res).catch(next));
