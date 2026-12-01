import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api/client.js';
import { Product } from '../../types/index.js';
import { Pagination, PaginationMeta, getSerialNumber } from '../../components/common/Pagination.js';
import { ConfirmDialog } from '../../components/common/ConfirmDialog.js';
import {
  Plus,
  Search,
  Trash2,
  Eye,
  UploadCloud,
  Download,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  X,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';

interface BulkPreviewRow {
  rowNumber: number;
  name: string;
  sku: string;
  category: string;
  price: number;
  stock: number | null;
  action: 'create' | 'update';
  valid: boolean;
  error: string | null;
}

interface BulkPreviewResult {
  rows: BulkPreviewRow[];
  totalRows: number;
  validCount: number;
  invalidCount: number;
}

interface BulkImportError {
  row: number;
  sku?: string;
  error: string;
}

export const ProductsListPage: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [pagination, setPagination] = useState<PaginationMeta>({
    total: 0,
    page: 1,
    limit: 20,
    totalPages: 1,
  });

  // Bulk Excel Import state
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedFileName, setSelectedFileName] = useState('');
  const [previewData, setPreviewData] = useState<BulkPreviewResult | null>(null);
  const [importErrors, setImportErrors] = useState<BulkImportError[]>([]);
  const [isParsingPreview, setIsParsingPreview] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [deactivateTarget, setDeactivateTarget] = useState<{ id: string; name: string } | null>(null);
  const [isDeactivating, setIsDeactivating] = useState(false);

  useEffect(() => {
    fetchProducts(1);
  }, [statusFilter]);

  async function fetchProducts(page = 1, searchOverride?: string, limit = pagination.limit) {
    setIsLoading(true);
    try {
      const effectiveSearch = searchOverride !== undefined ? searchOverride : search;
      const params: Record<string, any> = { page, limit };
      if (statusFilter) params.status = statusFilter;
      if (effectiveSearch) params.search = effectiveSearch;

      const response = await api.get('/products', { params });
      setProducts(response.data?.data || []);
      if (response.data?.pagination) {
        setPagination(response.data.pagination);
      } else {
        setPagination((prev) => ({ ...prev, page, limit }));
      }
    } catch (err) {
      console.error('Failed to load products:', err);
    } finally {
      setIsLoading(false);
    }
  }

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchProducts(1);
  };

  const handleDeactivate = (id: string, name: string) => {
    setDeactivateTarget({ id, name });
  };

  const confirmDeactivate = async () => {
    if (!deactivateTarget) return;
    setIsDeactivating(true);
    try {
      await api.delete(`/products/${deactivateTarget.id}`);
      toast.success('Product deactivated');
      setDeactivateTarget(null);
      fetchProducts(pagination.page);
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Failed to deactivate product');
    } finally {
      setIsDeactivating(false);
    }
  };

  const resetBulkModal = () => {
    setBulkModalOpen(false);
    setSelectedFile(null);
    setSelectedFileName('');
    setPreviewData(null);
    setImportErrors([]);
  };

  const handleDownloadTemplate = async () => {
    try {
      const res = await api.get('/products/bulk-template', { responseType: 'blob' });
      const blob = new Blob([res.data], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'products_bulk_import_template.xlsx';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      toast.success('Downloaded bulk import Excel template (.xlsx)');
    } catch (err) {
      toast.error('Failed to download Excel template');
    }
  };

  const processSelectedExcelFile = async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.xlsx')) {
      toast.error('Please upload an Excel workbook (.xlsx)');
      return;
    }

    setIsParsingPreview(true);
    setImportErrors([]);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await api.post('/products/bulk-preview', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const preview: BulkPreviewResult = res.data?.data;
      setSelectedFile(file);
      setSelectedFileName(file.name);
      setPreviewData(preview);
      toast.success(`Loaded ${preview.totalRows} row(s) from ${file.name}`);
    } catch (err: any) {
      setSelectedFile(null);
      setSelectedFileName('');
      setPreviewData(null);
      toast.error(err.response?.data?.error?.message || 'Could not read Excel workbook');
    } finally {
      setIsParsingPreview(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    processSelectedExcelFile(file);
  };

  const handleDropExcel = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    processSelectedExcelFile(file);
  };

  const handleSubmitBulkImport = async () => {
    if (!selectedFile) {
      toast.error('Please select an Excel (.xlsx) file first');
      return;
    }

    setIsImporting(true);
    setImportErrors([]);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      const res = await api.post('/products/bulk-import', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const data = res.data?.data;
      const summary = `${data.createdCount ?? 0} created, ${data.updatedCount ?? 0} updated (${data.total ?? 0} total)`;

      if (data.failedCount > 0) {
        setImportErrors(data.errors || []);
        toast.warning(`Import finished with ${data.failedCount} error(s): ${summary}`);
        fetchProducts();
        return;
      }

      toast.success(`Excel import complete: ${summary}`);
      resetBulkModal();
      fetchProducts();
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Failed to import Excel file');
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Products & Variants</h1>
          <p className="text-xs text-slate-500 mt-1">
            Manage showroom furniture, electronics, specifications, and SKU prices
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setBulkModalOpen(true)}
            className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
          >
            <UploadCloud className="w-4 h-4 text-slate-600" />
            <span>Bulk Excel Import</span>
          </button>

          <Link
            to="/products/create"
            className="px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 w-fit"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Product</span>
          </Link>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row gap-4 justify-between">
        <form onSubmit={handleSearch} className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
          <input
            type="text"
            placeholder="Search by product name, SKU or keyword..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 text-sm text-slate-900 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600 focus:bg-white transition-all"
          />
        </form>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700 px-3.5 py-2 rounded-xl focus:outline-none focus:border-amber-600 focus:bg-white"
        >
          <option value="">All Statuses</option>
          <option value="ACTIVE">Active (In Store)</option>
          <option value="DRAFT">Draft</option>
          <option value="INACTIVE">Deactivated</option>
        </select>
      </div>

      {/* Table Card */}
      <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-2xs">
        {/* Table Subheader Summary */}
        <div className="px-6 py-3.5 border-b border-slate-100 bg-slate-50/60 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 text-slate-500 font-semibold">
            <span>Catalog Items:</span>
            <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 font-bold text-slate-800 text-[11px]">
              {products.length} products listed
            </span>
          </div>
          {search && (
            <button
              onClick={() => {
                setSearch('');
                fetchProducts(1, '');
              }}
              className="text-amber-800 hover:underline text-[11px] font-semibold"
            >
              Clear search filter
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50/80 border-b border-slate-200 uppercase font-semibold text-[11px] tracking-wider text-slate-500">
              <tr>
                <th className="py-3.5 px-4 w-16">Sr. No.</th>
                <th className="py-3.5 px-6">Product Details</th>
                <th className="py-3.5 px-6">Variants & SKUs</th>
                <th className="py-3.5 px-6">Selling Price</th>
                <th className="py-3.5 px-6">Warehouse Stock</th>
                <th className="py-3.5 px-6">Status</th>
                <th className="py-3.5 px-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <div className="w-6 h-6 border-2 border-amber-600 border-t-transparent rounded-full animate-spin" />
                      <span>Loading showroom catalog...</span>
                    </div>
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-slate-400">
                    <p className="font-bold text-slate-700 text-sm">No products found</p>
                    <p className="text-xs text-slate-400 mt-1">Try resetting search filters or add a new showroom item.</p>
                  </td>
                </tr>
              ) : (
                products.map((product, idx) => {
                  const primaryImage =
                    product.images?.find((i) => i.isPrimary)?.url ||
                    product.images?.[0]?.url ||
                    'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=150&q=80';

                  const totalAvailable = product.variants?.reduce(
                    (acc, v) => acc + (v.inventory?.availableQuantity || 0),
                    0
                  );

                  // Calculate price or price range across variants
                  const prices = product.variants?.map((v) => Number(v.price)).filter((p) => !isNaN(p) && p > 0) || [];
                  const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
                  const maxPrice = prices.length > 0 ? Math.max(...prices) : 0;

                  return (
                    <tr key={product.id} className="hover:bg-amber-50/20 transition-colors group">
                      <td className="py-4 px-4 font-mono text-slate-500 font-semibold">
                        {getSerialNumber(pagination.page, pagination.limit, idx)}
                      </td>
                      {/* Product Details (Image, Name, Category & Brand) */}
                      <td className="py-4 px-6">
                        <Link to={`/products/${product.id}`} className="flex items-center gap-3.5">
                          <img
                            src={primaryImage}
                            alt={product.name}
                            className="w-12 h-12 object-cover rounded-xl bg-slate-100 border border-slate-200 shrink-0 shadow-2xs group-hover:border-amber-500 transition-colors"
                          />
                          <div className="space-y-1">
                            <p className="font-bold text-slate-900 text-sm line-clamp-1 group-hover:text-amber-800 transition-colors">
                              {product.name}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                              <span className="font-medium text-slate-600">
                                {product.category?.name || 'General'}
                              </span>
                              <span className="text-slate-300">•</span>
                              <span className="text-slate-500">{product.brand?.name || 'Grand Living'}</span>
                              {product.isFeatured && (
                                <span className="ml-1 px-1.5 py-0.2 bg-amber-50 text-amber-800 border border-amber-200/70 rounded text-[9px] font-bold uppercase tracking-wider">
                                  Featured
                                </span>
                              )}
                            </div>
                          </div>
                        </Link>
                      </td>

                      {/* Variants & SKUs (SKU chips & variant names, no prices) */}
                      <td className="py-4 px-6">
                        <div className="space-y-1">
                          {product.variants?.slice(0, 2).map((v) => (
                            <div key={v.id} className="text-[11px] flex items-center gap-1.5">
                              <span className="font-mono text-slate-700 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded text-[10px] font-semibold">
                                {v.sku}
                              </span>
                              <span className="text-slate-600 font-medium truncate max-w-[140px]">
                                {v.name}
                              </span>
                            </div>
                          ))}
                          {(product.variants?.length || 0) > 2 && (
                            <span className="text-[10px] text-amber-800 font-bold block mt-0.5">
                              +{(product.variants?.length || 0) - 2} more variants
                            </span>
                          )}
                          {(!product.variants || product.variants.length === 0) && (
                            <span className="text-slate-400 text-xs italic">No variants</span>
                          )}
                        </div>
                      </td>

                      {/* Dedicated Selling Price Column */}
                      <td className="py-4 px-6">
                        {minPrice > 0 ? (
                          <div>
                            <p className="font-bold text-slate-900 text-sm">
                              {minPrice === maxPrice
                                ? `₹${minPrice.toLocaleString('en-IN')}`
                                : `₹${minPrice.toLocaleString('en-IN')} – ₹${maxPrice.toLocaleString('en-IN')}`}
                            </p>
                            {minPrice !== maxPrice && (
                              <p className="text-[10px] text-slate-400 mt-0.5">
                                Across {product.variants?.length} variants
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400 text-xs">Unpriced</span>
                        )}
                      </td>

                      {/* Warehouse Stock */}
                      <td className="py-4 px-6">
                        <span
                          className={`inline-flex items-center gap-1.5 font-bold px-2.5 py-1 rounded-full text-xs ${
                            totalAvailable > 5
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : totalAvailable > 0
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : 'bg-rose-50 text-rose-800 border border-rose-200'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              totalAvailable > 5
                                ? 'bg-emerald-500'
                                : totalAvailable > 0
                                ? 'bg-amber-500'
                                : 'bg-rose-500'
                            }`}
                          />
                          <span>{totalAvailable} units</span>
                        </span>
                      </td>

                      {/* Status */}
                      <td className="py-4 px-6">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold tracking-wider ${
                            product.status === 'ACTIVE'
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              product.status === 'ACTIVE' ? 'bg-emerald-500' : 'bg-slate-400'
                            }`}
                          />
                          <span>{product.status}</span>
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-4 px-6 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            to={`/products/${product.id}`}
                            className="px-3 py-1.5 bg-slate-100 hover:bg-amber-50 text-slate-700 hover:text-amber-900 border border-slate-200 hover:border-amber-300 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all shadow-2xs"
                            title="Inspect & Edit Product"
                          >
                            <Eye className="w-3.5 h-3.5 text-slate-500 group-hover:text-amber-800" />
                            <span>Overview</span>
                          </Link>
                          <button
                            onClick={() => handleDeactivate(product.id, product.name)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
                            title="Deactivate product"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          totalItems={pagination.total}
          pageSize={pagination.limit}
          isLoading={isLoading}
          onPageChange={(nextPage) => fetchProducts(nextPage)}
          onPageSizeChange={(nextSize) => fetchProducts(1, undefined, nextSize)}
          itemLabel="products"
        />
      </div>

      {/* Bulk Excel Import Modal */}
      {bulkModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-3xl w-full border border-slate-200 shadow-2xl p-6 sm:p-7 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Bulk Excel Product &amp; Inventory Import</h3>
                  <p className="text-xs text-slate-500">
                    Create or update products, prices, and stock quantities using an Excel (.xlsx) workbook
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isImporting}
                onClick={resetBulkModal}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-40"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Step 1: Download Excel Template */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-bold text-slate-900">Step 1: Download Excel Template</p>
                <p className="text-slate-500 text-[11px] mt-0.5">
                  Includes formatted columns (Name, SKU, Variant, Price, MRP, Category, Brand, Stock, Specs) plus a store categories/brands reference tab
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 rounded-xl font-bold flex items-center gap-1.5 shrink-0 shadow-2xs transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-emerald-700" />
                <span>Download Template (.xlsx)</span>
              </button>
            </div>

            {/* Step 2: Upload Excel Workbook */}
            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                Step 2: Upload Completed Excel Workbook (.xlsx)
              </label>

              <label
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDropExcel}
                className="border-2 border-dashed border-slate-300 hover:border-amber-500 rounded-2xl p-6 flex flex-col items-center justify-center gap-2 cursor-pointer bg-slate-50/60 hover:bg-amber-50/20 transition-all text-center"
              >
                <input
                  type="file"
                  accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  onChange={handleFileChange}
                  disabled={isParsingPreview || isImporting}
                  className="hidden"
                />
                <div className="w-10 h-10 rounded-full bg-white shadow-xs flex items-center justify-center text-slate-600">
                  {isParsingPreview ? (
                    <Loader2 className="w-5 h-5 text-amber-600 animate-spin" />
                  ) : (
                    <UploadCloud className="w-5 h-5 text-amber-600" />
                  )}
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900">
                    {isParsingPreview
                      ? 'Reading Excel workbook...'
                      : selectedFileName
                        ? selectedFileName
                        : 'Click or drag .xlsx Excel file here to upload'}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Excel (.xlsx) workbooks up to 5 MB • Supports 100+ rows of products &amp; SKUs
                  </p>
                </div>
              </label>
            </div>

            {/* Step 3: Preview */}
            {previewData && previewData.rows.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-800">
                    Preview Data ({previewData.totalRows} row{previewData.totalRows === 1 ? '' : 's'})
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> {previewData.validCount} Valid
                    </span>
                    {previewData.invalidCount > 0 && (
                      <span className="text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" /> {previewData.invalidCount} Invalid
                      </span>
                    )}
                  </div>
                </div>

                <div className="border border-slate-200 rounded-xl overflow-x-auto max-h-56 text-[11px]">
                  <table className="w-full text-left">
                    <thead className="bg-slate-100 text-slate-700 uppercase font-bold text-[9px] tracking-wider border-b border-slate-200 sticky top-0">
                      <tr>
                        <th className="p-2">Row</th>
                        <th className="p-2">Action</th>
                        <th className="p-2">Name</th>
                        <th className="p-2">Category</th>
                        <th className="p-2">SKU</th>
                        <th className="p-2 text-right">Price</th>
                        <th className="p-2 text-right">Stock</th>
                        <th className="p-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {previewData.rows.slice(0, 10).map((row) => (
                        <tr key={row.rowNumber} className="hover:bg-slate-50">
                          <td className="p-2 font-mono text-slate-500">#{row.rowNumber}</td>
                          <td className="p-2">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                                row.action === 'update'
                                  ? 'bg-blue-50 text-blue-700'
                                  : 'bg-emerald-50 text-emerald-700'
                              }`}
                            >
                              {row.action}
                            </span>
                          </td>
                          <td className="p-2 font-medium text-slate-900 max-w-[160px] truncate">
                            {row.name || 'Untitled'}
                          </td>
                          <td className="p-2 text-slate-600">{row.category || 'N/A'}</td>
                          <td className="p-2 font-mono text-slate-700">{row.sku || 'Missing'}</td>
                          <td className="p-2 text-right font-mono font-bold text-slate-900">
                            ₹{Number(row.price || 0).toLocaleString('en-IN')}
                          </td>
                          <td className="p-2 text-right font-mono text-slate-700">
                            {row.stock ?? (row.action === 'update' ? 'Keep' : 5)}
                          </td>
                          <td className="p-2">
                            {row.valid ? (
                              <span className="text-emerald-700 font-semibold">Ready</span>
                            ) : (
                              <span className="text-rose-600 font-semibold">{row.error}</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {previewData.rows.length > 10 && (
                    <div className="p-2 text-center text-[10px] text-slate-400 bg-slate-50 border-t border-slate-100">
                      ...and {previewData.rows.length - 10} more rows
                    </div>
                  )}
                </div>
              </div>
            )}

            {importErrors.length > 0 && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 space-y-1.5 text-xs">
                <p className="font-bold text-rose-800 flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{importErrors.length} row(s) could not be imported:</span>
                </p>
                <ul className="space-y-1 max-h-28 overflow-y-auto text-[11px] text-rose-700 list-disc pl-5">
                  {importErrors.map((err, i) => (
                    <li key={i}>
                      Row #{err.row}
                      {err.sku ? ` (${err.sku})` : ''}: {err.error}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                disabled={isImporting}
                onClick={resetBulkModal}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer disabled:opacity-40"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isImporting || isParsingPreview || !selectedFile || (previewData?.validCount ?? 0) === 0}
                onClick={handleSubmitBulkImport}
                className="px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors disabled:opacity-40 flex items-center gap-1.5 cursor-pointer"
              >
                {isImporting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>
                  {isImporting
                    ? 'Importing Products...'
                    : `Import ${previewData?.validCount ?? 0} Valid Row${(previewData?.validCount ?? 0) === 1 ? '' : 's'}`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deactivateTarget)}
        title="Deactivate Product?"
        description="This will hide the product from the active storefront catalog."
        targetLabel={deactivateTarget?.name}
        confirmLabel="Deactivate"
        tone="warning"
        isConfirming={isDeactivating}
        onConfirm={confirmDeactivate}
        onCancel={() => setDeactivateTarget(null)}
      />
    </div>
  );
};
