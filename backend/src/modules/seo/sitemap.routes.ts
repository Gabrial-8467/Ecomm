import { Router, Request, Response, NextFunction } from 'express';
import { prisma } from '../../config/database.js';
import { env } from '../../config/env.js';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export const sitemapRoutes = Router();

sitemapRoutes.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const baseUrl = env.STOREFRONT_URL.replace(/\/$/, '');

    const [categories, products] = await Promise.all([
      prisma.category.findMany({
        where: { isActive: true },
        select: { slug: true, updatedAt: true },
        orderBy: { sortOrder: 'asc' },
      }),
      prisma.product.findMany({
        where: {
          deletedAt: null,
          status: { in: ['ACTIVE', 'OUT_OF_STOCK'] },
        },
        select: { slug: true, updatedAt: true },
        orderBy: { updatedAt: 'desc' },
      }),
    ]);

    const staticPaths = [
      { path: '/', changefreq: 'daily', priority: '1.0' },
      { path: '/products', changefreq: 'daily', priority: '0.9' },
      { path: '/compare', changefreq: 'weekly', priority: '0.5' },
      { path: '/privacy', changefreq: 'monthly', priority: '0.3' },
      { path: '/terms', changefreq: 'monthly', priority: '0.3' },
      { path: '/shipping-returns', changefreq: 'monthly', priority: '0.4' },
      { path: '/warranty', changefreq: 'monthly', priority: '0.4' },
    ];

    const urls: string[] = [
      ...staticPaths.map(
        (entry) =>
          `  <url>\n    <loc>${escapeXml(`${baseUrl}${entry.path}`)}</loc>\n    <changefreq>${entry.changefreq}</changefreq>\n    <priority>${entry.priority}</priority>\n  </url>`
      ),
      ...categories.map(
        (cat) =>
          `  <url>\n    <loc>${escapeXml(`${baseUrl}/products?category=${encodeURIComponent(cat.slug)}`)}</loc>\n    <lastmod>${cat.updatedAt.toISOString()}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.7</priority>\n  </url>`
      ),
      ...products.map(
        (prod) =>
          `  <url>\n    <loc>${escapeXml(`${baseUrl}/products/${prod.slug}`)}</loc>\n    <lastmod>${prod.updatedAt.toISOString()}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>`
      ),
    ];

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;

    res.header('Content-Type', 'application/xml; charset=utf-8');
    res.header('Cache-Control', 'public, max-age=3600');
    res.status(200).send(xml);
  } catch (error) {
    next(error);
  }
});
