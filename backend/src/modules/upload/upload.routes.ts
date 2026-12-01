import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/role.js';
import { publicActionLimiter } from '../../middleware/rate-limiter.js';
import { env } from '../../config/env.js';
import { cloudinary } from '../../config/cloudinary.js';
import { sendSuccess } from '../../utils/response.js';
import { BadRequestError } from '../../utils/errors.js';
import { logger } from '../../utils/logger.js';

// In-memory storage for handling upload to Cloudinary or disk fallback
const storage = multer.memoryStorage();

const fileFilter = (
  _req: Request,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback
) => {
  const allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  if (allowedMimes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new BadRequestError('Only image files (JPEG, PNG, WEBP, GIF) are allowed'));
  }
};

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB max
  fileFilter,
});

/**
 * Verifies actual file magic bytes so spoofed MIME types or HTML/script uploads cannot be saved.
 */
function detectImageExtension(buffer: Buffer): string | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return '.jpg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return '.png';
  }
  // GIF87a / GIF89a
  if (
    buffer[0] === 0x47 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x38 &&
    (buffer[4] === 0x37 || buffer[4] === 0x39) &&
    buffer[5] === 0x61
  ) {
    return '.gif';
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return '.webp';
  }

  return null;
}

// Helper to save a single file buffer to Cloudinary or local disk
async function saveImageBuffer(
  req: Request,
  file: Express.Multer.File,
  subfolder: string = 'products'
): Promise<{ url: string; originalName: string; size: number }> {
  const verifiedExt = detectImageExtension(file.buffer);
  if (!verifiedExt) {
    throw new BadRequestError('Invalid image file content. Allowed formats: JPEG, PNG, WEBP, GIF.');
  }
  // Try Cloudinary first if configured
  if (env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET) {
    try {
      const uploadResult = await new Promise<{ secure_url: string }>((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          { folder: `furniture-store/${subfolder}` },
          (error, result) => {
            if (error || !result) {
              return reject(error || new Error('Cloudinary upload returned empty result'));
            }
            resolve(result);
          }
        );
        stream.end(file.buffer);
      });

      return {
        url: uploadResult.secure_url,
        originalName: file.originalname,
        size: file.size,
      };
    } catch (cloudinaryErr) {
      logger.warn('Cloudinary upload failed, falling back to local storage:', cloudinaryErr);
    }
  }

  // Fallback: save to local public/uploads directory
  const uploadsDir = path.join(process.cwd(), 'public', 'uploads', subfolder);
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  const cleanBase = path
    .basename(file.originalname, path.extname(file.originalname))
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 40);
  const filename = `${Date.now()}-${Math.round(Math.random() * 1e9)}-${cleanBase}${verifiedExt}`;
  const filePath = path.join(uploadsDir, filename);

  await fs.promises.writeFile(filePath, file.buffer);

  const host = req.get('host') || `localhost:${env.PORT}`;
  const protocol = req.protocol || 'http';
  const fileUrl = `${protocol}://${host}/uploads/${subfolder}/${filename}`;

  return {
    url: fileUrl,
    originalName: file.originalname,
    size: file.size,
  };
}

export const adminUploadRouter = Router();

adminUploadRouter.post(
  '/image',
  requireAuth,
  requireRole('ADMIN', 'STAFF'),
  upload.single('image'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.file) {
        throw new BadRequestError('No image file provided in "image" field');
      }

      const result = await saveImageBuffer(req, req.file);
      sendSuccess(res, result, 'Image uploaded successfully');
    } catch (error) {
      next(error);
    }
  }
);

adminUploadRouter.post(
  '/images',
  requireAuth,
  requireRole('ADMIN', 'STAFF'),
  upload.array('images', 10),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const files = req.files as Express.Multer.File[];
      if (!files || files.length === 0) {
        throw new BadRequestError('No image files provided in "images" field');
      }

      const results = await Promise.all(files.map((file) => saveImageBuffer(req, file)));
      sendSuccess(res, results, 'Images uploaded successfully');
    } catch (error) {
      next(error);
    }
  }
);

export const storefrontUploadRouter = Router();

// Customer return damage photos upload endpoint (up to 4 photos)
storefrontUploadRouter.post(
  '/return-images',
  publicActionLimiter,
  requireAuth,
  requireRole('CUSTOMER'),
  upload.array('images', 4),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const files = req.files as Express.Multer.File[];
      if (!files || files.length === 0) {
        throw new BadRequestError('No image files provided in "images" field');
      }

      const results = await Promise.all(
        files.map((file) => saveImageBuffer(req, file, 'returns'))
      );
      sendSuccess(
        res,
        results.map((r) => r.url),
        'Damage photos uploaded successfully'
      );
    } catch (error) {
      next(error);
    }
  }
);
