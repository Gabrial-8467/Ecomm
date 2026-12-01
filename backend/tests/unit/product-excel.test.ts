import { describe, it, expect } from 'vitest';
import ExcelJS from 'exceljs';
import {
  buildBulkTemplateWorkbook,
  parseProductsExcelBuffer,
} from '../../src/modules/products/product-excel.js';

describe('Product Excel Bulk Import Helpers', () => {
  it('generates a valid .xlsx template that round-trips through parseProductsExcelBuffer', async () => {
    const buffer = await buildBulkTemplateWorkbook(
      [
        {
          name: 'Solid Sheesham Dining Table',
          sku: 'DT-SHM-001',
          variantName: '6 Seater Walnut',
          price: 34999,
          compareAtPrice: 42999,
          categorySlug: 'dining',
          brandSlug: 'grand-living',
          stock: 6,
          description: 'Six seater solid wood dining table',
          material: 'Solid Sheesham',
          finish: 'Natural Walnut',
          dimensions: '180cm x 90cm x 76cm',
          imageUrl: 'https://example.com/table.jpg',
        },
      ],
      [{ name: 'Dining', slug: 'dining' }],
      [{ name: 'Grand Living', slug: 'grand-living' }]
    );

    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.length).toBeGreaterThan(1000);

    const parsed = await parseProductsExcelBuffer(buffer);
    expect(parsed).toHaveLength(1);
    expect(parsed[0]).toMatchObject({
      rowNumber: 2,
      name: 'Solid Sheesham Dining Table',
      sku: 'DT-SHM-001',
      variantName: '6 Seater Walnut',
      price: '34999',
      compareAtPrice: '42999',
      categorySlug: 'dining',
      brandSlug: 'grand-living',
      stock: '6',
      material: 'Solid Sheesham',
    });
  });

  it('rejects non-xlsx buffers cleanly', async () => {
    const csvBuffer = Buffer.from('name,sku,price\nTable,SKU-1,1000\n', 'utf-8');
    await expect(parseProductsExcelBuffer(csvBuffer)).rejects.toThrow(/valid \.xlsx/i);
  });

  it('handles flexible column aliases and skips blank rows', async () => {
    const wb = new ExcelJS.Workbook();
    const sheet = wb.addWorksheet('Sheet1');
    sheet.addRow(['Product Name', 'SKU', 'Selling Price', 'MRP', 'Quantity', 'Category']);
    sheet.addRow(['Accent Lounge Chair', 'ALC-09', 12999, 15999, '', 'chairs']);
    sheet.addRow(['', '', '', '', '', '']);
    const buf = Buffer.from(await wb.xlsx.writeBuffer());

    const rows = await parseProductsExcelBuffer(buf);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      rowNumber: 2,
      name: 'Accent Lounge Chair',
      sku: 'ALC-09',
      price: '12999',
      compareAtPrice: '15999',
      stock: undefined,
      categorySlug: 'chairs',
    });
  });
});
