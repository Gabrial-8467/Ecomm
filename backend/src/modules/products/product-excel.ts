import ExcelJS from 'exceljs';
import { BadRequestError } from '../../utils/errors.js';

export interface BulkProductRow {
  rowNumber?: number;
  name: string;
  sku: string;
  variantName?: string;
  price: number | string;
  compareAtPrice?: number | string | null;
  categorySlug?: string;
  categoryName?: string;
  brandSlug?: string;
  brandName?: string;
  stock?: number | string | null;
  description?: string;
  material?: string;
  finish?: string;
  dimensions?: string;
  imageUrl?: string;
}

export interface TemplateReferenceItem {
  name: string;
  slug: string;
}

const BULK_COLUMNS: Array<{
  header: string;
  key: keyof BulkProductRow;
  width: number;
  numFmt?: string;
}> = [
  { header: 'Name', key: 'name', width: 34 },
  { header: 'SKU', key: 'sku', width: 20 },
  { header: 'Variant Name', key: 'variantName', width: 22 },
  { header: 'Price', key: 'price', width: 14, numFmt: '#,##0' },
  { header: 'Compare At Price', key: 'compareAtPrice', width: 18, numFmt: '#,##0' },
  { header: 'Category', key: 'categorySlug', width: 20 },
  { header: 'Brand', key: 'brandSlug', width: 18 },
  { header: 'Stock', key: 'stock', width: 12, numFmt: '#,##0' },
  { header: 'Description', key: 'description', width: 42 },
  { header: 'Material', key: 'material', width: 26 },
  { header: 'Finish', key: 'finish', width: 20 },
  { header: 'Dimensions', key: 'dimensions', width: 26 },
  { header: 'Image URL', key: 'imageUrl', width: 40 },
];

const HEADER_ALIASES: Record<string, keyof BulkProductRow> = {
  name: 'name',
  productname: 'name',
  title: 'name',
  sku: 'sku',
  variantname: 'variantName',
  variant: 'variantName',
  price: 'price',
  sellingprice: 'price',
  compareatprice: 'compareAtPrice',
  compareatpricemrp: 'compareAtPrice',
  mrp: 'compareAtPrice',
  category: 'categorySlug',
  categoryslug: 'categorySlug',
  categoryname: 'categoryName',
  brand: 'brandSlug',
  brandslug: 'brandSlug',
  brandname: 'brandName',
  stock: 'stock',
  quantity: 'stock',
  availablequantity: 'stock',
  qty: 'stock',
  description: 'description',
  material: 'material',
  finish: 'finish',
  dimensions: 'dimensions',
  imageurl: 'imageUrl',
  image: 'imageUrl',
};

function normalizeHeader(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function cellValueToString(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' || typeof value === 'boolean') return String(value).trim();
  if (value instanceof Date) return value.toISOString();

  if (typeof value === 'object') {
    if ('richText' in value && Array.isArray(value.richText)) {
      return value.richText.map((part) => part.text).join('').trim();
    }
    if ('text' in value && typeof value.text === 'string') {
      return value.text.trim();
    }
    if ('hyperlink' in value && typeof value.hyperlink === 'string') {
      return value.hyperlink.trim();
    }
    if ('result' in value && value.result !== undefined && value.result !== null) {
      if (typeof value.result === 'object' && 'error' in value.result) {
        return String((value.result as { error: unknown }).error).trim();
      }
      return String(value.result).trim();
    }
    if ('error' in value && value.error !== undefined) {
      return String(value.error).trim();
    }
  }

  return String(value).trim();
}

/**
 * Generates an .xlsx workbook template with sample furniture rows and store category/brand references.
 */
export async function buildBulkTemplateWorkbook(
  sampleRows: BulkProductRow[],
  categories: TemplateReferenceItem[],
  brands: TemplateReferenceItem[]
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Grand Living Admin';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Products', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  sheet.columns = BULK_COLUMNS.map((col) => ({
    header: col.header,
    key: col.key,
    width: col.width,
    style: col.numFmt ? { numFmt: col.numFmt } : undefined,
  }));

  const headerRow = sheet.getRow(1);
  headerRow.height = 26;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF0F172A' },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
    cell.border = {
      bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
  });

  for (const row of sampleRows) {
    const added = sheet.addRow(row);
    added.alignment = { vertical: 'middle', wrapText: false };
  }

  const refSheet = workbook.addWorksheet('Guide & References');
  refSheet.columns = [
    { header: 'Field / Guide', key: 'col1', width: 26 },
    { header: 'Requirement / Value', key: 'col2', width: 58 },
    { header: 'Notes', key: 'col3', width: 40 },
  ];

  const refHeader = refSheet.getRow(1);
  refHeader.height = 24;
  refHeader.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFB45309' },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
  });

  refSheet.addRow({
    col1: 'Required Columns',
    col2: 'Name, SKU, Price',
    col3: 'Rows missing these values will fail validation.',
  });
  refSheet.addRow({
    col1: 'Update vs Create',
    col2: 'Matched by SKU (case-insensitive)',
    col3: 'Existing SKUs update price, MRP, variant name, and stock; new SKUs create a product.',
  });
  refSheet.addRow({
    col1: 'Blank Stock on Update',
    col2: 'Leave Stock blank to keep existing quantity unchanged',
    col3: 'For new products, blank Stock defaults to 5.',
  });
  refSheet.addRow({ col1: '', col2: '', col3: '' });
  refSheet.addRow({ col1: 'Available Categories (Slug)', col2: 'Category Name', col3: 'Or enter a new name to auto-create' });
  for (const cat of categories) {
    refSheet.addRow({ col1: cat.slug, col2: cat.name, col3: 'Existing category' });
  }
  refSheet.addRow({ col1: '', col2: '', col3: '' });
  refSheet.addRow({ col1: 'Available Brands (Slug)', col2: 'Brand Name', col3: 'Or enter a new name to auto-create' });
  for (const brand of brands) {
    refSheet.addRow({ col1: brand.slug, col2: brand.name, col3: 'Existing brand' });
  }

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

/**
 * Parses an uploaded .xlsx workbook buffer into normalized bulk product rows.
 */
export async function parseProductsExcelBuffer(buffer: Buffer): Promise<BulkProductRow[]> {
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(buffer as unknown as Parameters<typeof workbook.xlsx.load>[0]);
  } catch {
    throw new BadRequestError('Invalid Excel workbook. Please upload a valid .xlsx file.');
  }

  const worksheet =
    workbook.getWorksheet('Products') ||
    workbook.worksheets.find((ws) => ws.rowCount > 0);

  if (!worksheet) {
    throw new BadRequestError('The uploaded Excel file contains no worksheets.');
  }

  const headerRow = worksheet.getRow(1);
  const colIndexToField = new Map<number, keyof BulkProductRow>();

  headerRow.eachCell((cell, colNumber) => {
    const rawHeader = cellValueToString(cell.value);
    const mappedField = HEADER_ALIASES[normalizeHeader(rawHeader)];
    if (mappedField) {
      colIndexToField.set(colNumber, mappedField);
    }
  });

  if (colIndexToField.size === 0) {
    throw new BadRequestError(
      'No recognized column headers found in row 1. Please use the Excel template headers (Name, SKU, Price, etc.).'
    );
  }

  const rows: BulkProductRow[] = [];

  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;

    const record: Record<string, string> = {};
    let hasAnyValue = false;

    for (const [colNumber, field] of colIndexToField.entries()) {
      const value = cellValueToString(row.getCell(colNumber).value);
      if (value !== '') {
        hasAnyValue = true;
      }
      record[field] = value;
    }

    if (!hasAnyValue) return;

    rows.push({
      rowNumber,
      name: record.name || '',
      sku: record.sku || '',
      variantName: record.variantName || undefined,
      price: record.price || '',
      compareAtPrice: record.compareAtPrice || undefined,
      categorySlug: record.categorySlug || undefined,
      categoryName: record.categoryName || undefined,
      brandSlug: record.brandSlug || undefined,
      brandName: record.brandName || undefined,
      stock: record.stock !== undefined && record.stock !== '' ? record.stock : undefined,
      description: record.description || undefined,
      material: record.material || undefined,
      finish: record.finish || undefined,
      dimensions: record.dimensions || undefined,
      imageUrl: record.imageUrl || undefined,
    });
  });

  if (rows.length === 0) {
    throw new BadRequestError('The uploaded Excel sheet has no product rows.');
  }

  return rows;
}
