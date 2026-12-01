import React, { useEffect, useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../services/api/client.js';
import { InventoryItem, InventoryMovement, WaitlistSummaryItem } from '../../types/index.js';
import { Pagination, paginateItems, getSerialNumber } from '../../components/common/Pagination.js';
import { ErrorBanner } from '../../components/common/ErrorBanner.js';
import { SearchInput } from '../../components/common/SearchInput.js';
import { useEscapeKey } from '../../hooks/useEscapeKey.js';
import {
  AlertTriangle,
  ArrowUpDown,
  History,
  Download,
  Package,
  IndianRupee,
  Layers,
  CheckCircle2,
  AlertCircle,
  X,
  SlidersHorizontal,
  Copy,
  Check,
  Hash,
  Bell,
  Users,
  Sparkles,
  Mail,
  Smartphone,
  ExternalLink,
} from 'lucide-react';
import { toast } from 'sonner';

export const InventoryPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [waitlist, setWaitlist] = useState<WaitlistSummaryItem[]>([]);
  const [selectedWaitlist, setSelectedWaitlist] = useState<WaitlistSummaryItem | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [filterMode, setFilterMode] = useState<'all' | 'lowStock' | 'outOfStock'>(
    searchParams.get('lowStock') === 'true' ? 'lowStock' : 'all'
  );
  const [activeTab, setActiveTab] = useState<'stock' | 'history' | 'waitlist'>('stock');
  const [stockPage, setStockPage] = useState(1);
  const [stockPageSize, setStockPageSize] = useState(15);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyPageSize, setHistoryPageSize] = useState(15);
  const [waitlistPage, setWaitlistPage] = useState(1);
  const [waitlistPageSize, setWaitlistPageSize] = useState(15);

  // Adjustment Modal
  const [adjustModalOpen, setAdjustModalOpen] = useState(false);
  const [selectedVariant, setSelectedVariant] = useState<InventoryItem | null>(null);
  const [adjustType, setAdjustType] = useState<'RESTOCK' | 'DAMAGE' | 'ADJUSTMENT'>('RESTOCK');
  const [quantityDelta, setQuantityDelta] = useState<number>(5);
  const [adjustReason, setAdjustReason] = useState('');
  const [thresholdValue, setThresholdValue] = useState<number>(5);
  const [isAdjusting, setIsAdjusting] = useState(false);
  const [copiedSku, setCopiedSku] = useState<string | null>(null);

  const handleCopySku = (sku?: string) => {
    if (!sku) return;
    navigator.clipboard.writeText(sku);
    setCopiedSku(sku);
    toast.success(`Copied SKU: ${sku}`);
    setTimeout(() => setCopiedSku(null), 1800);
  };

  useEscapeKey(adjustModalOpen && !isAdjusting, () => setAdjustModalOpen(false));
  useEscapeKey(Boolean(selectedWaitlist), () => setSelectedWaitlist(null));

  useEffect(() => {
    fetchInventory();
  }, []);

  async function fetchInventory() {
    setIsLoading(true);
    setLoadError(null);
    try {
      const firstInvRes = await api.get('/inventory', { params: { page: 1, limit: 100 } });
      const firstItems = firstInvRes.data?.data || [];
      const totalPages = firstInvRes.data?.pagination?.totalPages || 1;

      const remainingRequests =
        totalPages > 1
          ? Array.from({ length: totalPages - 1 }, (_, i) =>
              api.get('/inventory', { params: { page: i + 2, limit: 100 } })
            )
          : [];

      const [movRes, waitlistRes, ...remainingInvRes] = await Promise.all([
        api.get('/inventory/movements'),
        api.get('/back-in-stock/waitlist').catch(() => ({ data: { data: [] } })),
        ...remainingRequests,
      ]);

      const allItems = [
        ...firstItems,
        ...remainingInvRes.flatMap((res) => res.data?.data || []),
      ];

      setItems(allItems);
      setMovements(movRes.data?.data || []);
      setWaitlist(waitlistRes.data?.data || []);
    } catch (err: any) {
      console.error('Failed to load inventory:', err);
      setLoadError(err.response?.data?.error?.message || 'Failed to load inventory data');
      toast.error('Failed to load inventory data');
    } finally {
      setIsLoading(false);
    }
  }

  // Inventory KPI calculations
  const stats = useMemo(() => {
    let totalAvailable = 0;
    let totalReserved = 0;
    let totalValuation = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;

    items.forEach((item) => {
      totalAvailable += item.availableQuantity;
      totalReserved += item.reservedQuantity;
      totalValuation += item.availableQuantity * Number(item.variant?.price || 0);

      if (item.availableQuantity <= 0) {
        outOfStockCount++;
      } else if (item.availableQuantity <= item.lowStockThreshold) {
        lowStockCount++;
      }
    });

    const totalPendingWaitlist = waitlist.reduce((sum, w) => sum + w.pendingCount, 0);

    return {
      totalAvailable,
      totalReserved,
      totalValuation,
      lowStockCount,
      outOfStockCount,
      totalSKUs: items.length,
      totalPendingWaitlist,
    };
  }, [items, waitlist]);

  // Filtered items based on search and quick filter pills
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      // Search text match
      const q = search.toLowerCase().trim();
      const matchSearch =
        !q ||
        item.variant.sku.toLowerCase().includes(q) ||
        item.variant.name.toLowerCase().includes(q) ||
        item.variant.product.name.toLowerCase().includes(q);

      if (!matchSearch) return false;

      // Filter Mode
      if (filterMode === 'lowStock') {
        return item.availableQuantity <= item.lowStockThreshold;
      }
      if (filterMode === 'outOfStock') {
        return item.availableQuantity <= 0;
      }
      return true;
    });
  }, [items, search, filterMode]);

  useEffect(() => {
    setStockPage(1);
  }, [search, filterMode]);

  const stockPagination = useMemo(
    () => paginateItems(filteredItems, stockPage, stockPageSize),
    [filteredItems, stockPage, stockPageSize]
  );
  const historyPagination = useMemo(
    () => paginateItems(movements, historyPage, historyPageSize),
    [movements, historyPage, historyPageSize]
  );
  const waitlistPagination = useMemo(
    () => paginateItems(waitlist, waitlistPage, waitlistPageSize),
    [waitlist, waitlistPage, waitlistPageSize]
  );

  const handleOpenAdjustModal = (item: InventoryItem) => {
    setSelectedVariant(item);
    setThresholdValue(item.lowStockThreshold || 5);
    setAdjustType('RESTOCK');
    setQuantityDelta(5);
    setAdjustReason('');
    setAdjustModalOpen(true);
  };

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVariant) return;

    // For DAMAGE, delta is always negative; for ADJUSTMENT, allow signed +/-; others positive
    const finalDelta =
      adjustType === 'DAMAGE'
        ? -Math.abs(quantityDelta)
        : adjustType === 'ADJUSTMENT'
          ? quantityDelta
          : Math.abs(quantityDelta);

    if (finalDelta !== 0 && !adjustReason.trim()) {
      toast.error('Please provide an audit reason for the stock movement');
      return;
    }

    if (finalDelta === 0 && thresholdValue === selectedVariant.lowStockThreshold) {
      toast.info('No stock or threshold changes to save');
      return;
    }

    setIsAdjusting(true);
    try {
      let notifiedCount = 0;
      // 1. Adjust physical stock if quantityDelta is non-zero
      if (finalDelta !== 0) {
        const res = await api.put(`/inventory/${selectedVariant.variantId}`, {
          type: adjustType,
          quantityDelta: finalDelta,
          reason: adjustReason.trim(),
        });
        notifiedCount = res.data?.data?.notifiedSubscribersCount || 0;
      }

      // 2. If threshold changed, update low stock limit
      if (thresholdValue !== selectedVariant.lowStockThreshold) {
        await api.patch(`/inventory/${selectedVariant.variantId}/threshold`, {
          lowStockThreshold: thresholdValue,
        });
      }

      if (notifiedCount > 0) {
        toast.success(
          `Stock replenished! Automatically alerted ${notifiedCount} customer(s) on the priority waitlist.`
        );
      } else {
        toast.success('Inventory & alert limit updated successfully');
      }
      setAdjustModalOpen(false);
      setAdjustReason('');
      fetchInventory();
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Failed to update inventory');
    } finally {
      setIsAdjusting(false);
    }
  };

  const exportStockCSV = () => {
    if (items.length === 0) {
      toast.info('No inventory items to export');
      return;
    }

    const headers = [
      'Product Name',
      'Variant Name',
      'SKU',
      'Unit Price (INR)',
      'Available Stock',
      'Reserved Stock',
      'Low Stock Limit',
      'Stock Status',
    ];

    const rows = items.map((item) => {
      const isLow = item.availableQuantity <= item.lowStockThreshold;
      const isOut = item.availableQuantity <= 0;
      const status = isOut ? 'OUT OF STOCK' : isLow ? 'LOW STOCK ALERT' : 'HEALTHY';

      return [
        `"${item.variant?.product?.name || ''}"`,
        `"${item.variant?.name || ''}"`,
        `"${item.variant?.sku || ''}"`,
        Number(item.variant?.price || 0),
        item.availableQuantity,
        item.reservedQuantity,
        item.lowStockThreshold,
        `"${status}"`,
      ];
    });

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      encodeURIComponent([headers.join(','), ...rows.map((e) => e.join(','))].join('\n'));
    const link = document.createElement('a');
    link.setAttribute('href', csvContent);
    link.setAttribute('download', `inventory-stock-${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(`Exported ${items.length} inventory records to CSV`);
  };

  return (
    <div className="space-y-6">
      {/* 1. Header & Primary Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-zinc-950 tracking-tight">
            Warehouse &amp; Live Stock
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Physical inventory, reorder thresholds, waitlist requests, and audit movements
          </p>
        </div>

        {/* Tab & Export Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={exportStockCSV}
            className="px-3.5 py-2 bg-white hover:bg-zinc-50 text-zinc-700 border border-zinc-200 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-zinc-500" />
            <span>Export CSV</span>
          </button>

          <div className="flex bg-zinc-100 p-1 rounded-lg border border-zinc-200/80">
            <button
              type="button"
              onClick={() => setActiveTab('stock')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                activeTab === 'stock'
                  ? 'bg-white text-zinc-950 font-semibold shadow-2xs'
                  : 'text-zinc-600 hover:text-zinc-950'
              }`}
            >
              Live Stock ({items.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('waitlist')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'waitlist'
                  ? 'bg-white text-zinc-950 font-semibold shadow-2xs'
                  : 'text-zinc-600 hover:text-zinc-950'
              }`}
            >
              <Bell className="w-3.5 h-3.5 text-amber-600" />
              <span>Waitlist</span>
              {stats.totalPendingWaitlist > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-amber-500 text-white tabular-nums">
                  {stats.totalPendingWaitlist}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'history'
                  ? 'bg-white text-zinc-950 font-semibold shadow-2xs'
                  : 'text-zinc-600 hover:text-zinc-950'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>Audit Log ({movements.length})</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Unified KPI Metric Strip */}
      <div className="bg-white rounded-xl border border-zinc-200 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200 overflow-hidden">
        <div className="p-4 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Available
            </span>
            <Package className="w-4 h-4 text-emerald-600" />
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-bold text-zinc-950 tabular-nums">
              {stats.totalAvailable.toLocaleString('en-IN')}{' '}
              <span className="text-xs font-normal text-zinc-400">units</span>
            </div>
            <div className="text-[11px] text-zinc-500 mt-0.5">Across {stats.totalSKUs} SKUs</div>
          </div>
        </div>

        <div className="p-4 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Valuation
            </span>
            <IndianRupee className="w-4 h-4 text-amber-600" />
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-bold text-zinc-950 tabular-nums">
              ₹{stats.totalValuation.toLocaleString('en-IN')}
            </div>
            <div className="text-[11px] text-zinc-500 mt-0.5">Retail warehouse value</div>
          </div>
        </div>

        <div className="p-4 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Reserved
            </span>
            <Layers className="w-4 h-4 text-blue-600" />
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-bold text-amber-700 tabular-nums">
              {stats.totalReserved.toLocaleString('en-IN')}{' '}
              <span className="text-xs font-normal text-zinc-400">units</span>
            </div>
            <div className="text-[11px] text-zinc-500 mt-0.5">Allocated to dispatches</div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setFilterMode(filterMode === 'lowStock' ? 'all' : 'lowStock')}
          className={`p-4 text-left transition-colors flex flex-col justify-between gap-2.5 cursor-pointer ${
            filterMode === 'lowStock' ? 'bg-rose-50/70' : 'hover:bg-zinc-50/80'
          }`}
        >
          <div className="flex items-center justify-between w-full">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-rose-700">
              Reorder Alerts
            </span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-bold text-rose-600 tabular-nums">
              {stats.lowStockCount + stats.outOfStockCount}{' '}
              <span className="text-xs font-normal text-zinc-500">SKUs</span>
            </div>
            <div className="text-[11px] text-amber-700 font-semibold mt-0.5">
              {filterMode === 'lowStock' ? '✓ Filtered low stock' : 'Filter low stock →'}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('waitlist')}
          className={`p-4 text-left transition-colors flex flex-col justify-between gap-2.5 cursor-pointer ${
            activeTab === 'waitlist' ? 'bg-amber-50/60' : 'hover:bg-zinc-50/80'
          }`}
        >
          <div className="flex items-center justify-between w-full">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">
              Waitlist
            </span>
            <Bell className="w-4 h-4 text-amber-600" />
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-bold text-zinc-950 tabular-nums">
              {stats.totalPendingWaitlist}{' '}
              <span className="text-xs font-normal text-zinc-500">waiting</span>
            </div>
            <div className="text-[11px] text-amber-700 font-semibold mt-0.5">
              {activeTab === 'waitlist' ? '✓ Viewing waitlist' : 'Inspect requests →'}
            </div>
          </div>
        </button>
      </div>

      {loadError && (
        <ErrorBanner
          title="Could not load warehouse inventory"
          message={loadError}
          onRetry={fetchInventory}
          isRetrying={isLoading}
        />
      )}

      {activeTab === 'stock' ? (
        <div className="bg-white rounded-xl border border-zinc-200 overflow-hidden">
          {/* Integrated Command Toolbar */}
          <div className="p-4 border-b border-zinc-200 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search by SKU, product name, or variant..."
              className="flex-1 max-w-md"
            />

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 bg-zinc-100 p-1 rounded-lg border border-zinc-200/70">
                <button
                  type="button"
                  onClick={() => setFilterMode('all')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    filterMode === 'all'
                      ? 'bg-white text-zinc-950 font-semibold shadow-2xs'
                      : 'text-zinc-600 hover:text-zinc-950'
                  }`}
                >
                  All SKUs ({items.length})
                </button>

                <button
                  type="button"
                  onClick={() => setFilterMode('lowStock')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer ${
                    filterMode === 'lowStock'
                      ? 'bg-rose-600 text-white font-semibold'
                      : 'text-rose-700 hover:bg-rose-50'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Low Stock ({stats.lowStockCount})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setFilterMode('outOfStock')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    filterMode === 'outOfStock'
                      ? 'bg-zinc-900 text-white font-semibold'
                      : 'text-zinc-600 hover:text-zinc-950'
                  }`}
                >
                  Out of Stock ({stats.outOfStockCount})
                </button>
              </div>
              <span className="text-xs text-zinc-500 font-medium tabular-nums">
                {filteredItems.length} listed
              </span>
            </div>
          </div>

          {/* 4. Live Stock Table */}
          <div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-zinc-700">
                <thead className="bg-zinc-50/90 border-b border-zinc-200 uppercase font-semibold text-[10px] tracking-wider text-zinc-500">
                  <tr>
                    <th className="py-3 px-4 w-12">#</th>
                    <th className="py-3 px-4">Product &amp; Variant</th>
                    <th className="py-3 px-4">SKU</th>
                    <th className="py-3 px-4">Price</th>
                    <th className="py-3 px-4">Available</th>
                    <th className="py-3 px-4">Reserved</th>
                    <th className="py-3 px-4">Alert Limit</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 font-medium">
                  {isLoading ? (
                    <tr>
                      <td colSpan={8} className="py-16 text-center text-zinc-400">
                        <div className="flex flex-col items-center justify-center gap-2">
                          <div className="w-6 h-6 border-2 border-zinc-900 border-t-amber-500 rounded-full animate-spin" />
                          <span className="text-xs font-medium text-zinc-500">Loading warehouse stock...</span>
                        </div>
                      </td>
                    </tr>
                  ) : filteredItems.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-16 text-center text-zinc-400">
                        <p className="font-semibold text-zinc-700 text-sm">No inventory records found</p>
                        <p className="text-xs text-slate-400 mt-1">Try clearing your search query or switching to 'All SKUs'.</p>
                      </td>
                    </tr>
                  ) : (
                    stockPagination.pagedItems.map((item, idx) => {
                      const isOutOfStock = item.availableQuantity <= 0;
                      const isLowStock = item.availableQuantity <= item.lowStockThreshold;
                      const primaryImg =
                        item.variant?.product?.images?.[0]?.url ||
                        'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=120&q=80';

                      return (
                        <tr key={item.id} className="hover:bg-slate-50/80 transition-colors group">
                          <td className="py-4 px-4 font-mono text-slate-500 font-semibold">
                            {getSerialNumber(stockPagination.safePage, stockPageSize, idx)}
                          </td>
                          {/* Product Thumbnail & Name */}
                          <td className="py-4 px-6">
                            <div className="flex items-center gap-3.5">
                              <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0 shadow-2xs group-hover:scale-105 transition-transform">
                                <img
                                  src={primaryImg}
                                  alt={item.variant?.product?.name || 'Product'}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div className="space-y-1">
                                <p className="font-bold text-slate-900 text-sm line-clamp-1 group-hover:text-amber-800 transition-colors">
                                  {item.variant?.product?.name || 'Unnamed Product'}
                                </p>
                                <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                                  <span className="font-semibold text-amber-900 bg-amber-50 px-2 py-0.5 rounded border border-amber-200/80">
                                    {item.variant?.name || 'Default Variant'}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* SKU */}
                          <td className="py-4 px-6">
                            <button
                              type="button"
                              onClick={() => handleCopySku(item.variant?.sku)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-amber-50/70 text-slate-700 hover:text-amber-900 border border-slate-200 hover:border-amber-300 transition-all group/sku shadow-2xs cursor-pointer"
                              title="Click to copy SKU code"
                            >
                              <Hash className="w-3 h-3 text-slate-400 group-hover/sku:text-amber-700 transition-colors" />
                              <span className="font-mono text-xs font-bold tracking-wide">
                                {item.variant?.sku}
                              </span>
                              {copiedSku === item.variant?.sku ? (
                                <Check className="w-3 h-3 text-emerald-600 ml-0.5" />
                              ) : (
                                <Copy className="w-3 h-3 text-slate-300 group-hover/sku:text-amber-700 transition-colors ml-0.5" />
                              )}
                            </button>
                          </td>

                          {/* Price */}
                          <td className="py-4 px-6">
                            <p className="font-bold text-slate-900 text-sm">
                              ₹{Number(item.variant?.price || 0).toLocaleString('en-IN')}
                            </p>
                          </td>

                          {/* Available Stock */}
                          <td className="py-4 px-6">
                            <div className="flex flex-col gap-1.5 items-start">
                              <span
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${
                                  isOutOfStock
                                    ? 'bg-rose-50 text-rose-800 border border-rose-200'
                                    : isLowStock
                                    ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                    : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                }`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    isOutOfStock
                                      ? 'bg-rose-500'
                                      : isLowStock
                                      ? 'bg-amber-500'
                                      : 'bg-emerald-500'
                                  }`}
                                />
                                <span>{item.availableQuantity} units</span>
                              </span>

                              {(() => {
                                const itemWaitlist = waitlist.find(
                                  (w) =>
                                    w.variantId === item.variantId ||
                                    (!w.variantId && w.productId === item.variant.product.id)
                                );
                                if (itemWaitlist && itemWaitlist.pendingCount > 0) {
                                  return (
                                    <button
                                      type="button"
                                      onClick={() => setSelectedWaitlist(itemWaitlist)}
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100/80 hover:bg-amber-200 text-amber-900 border border-amber-300/80 transition-colors cursor-pointer shadow-2xs"
                                      title="Click to view waiting customer details"
                                    >
                                      <Bell className="w-2.5 h-2.5 text-amber-700 animate-pulse" />
                                      <span>{itemWaitlist.pendingCount} waiting</span>
                                    </button>
                                  );
                                }
                                return null;
                              })()}
                            </div>
                          </td>

                          {/* Reserved Stock */}
                          <td className="py-4 px-6">
                            {item.reservedQuantity > 0 ? (
                              <span className="inline-flex items-center gap-1.5 font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full text-xs">
                                <Layers className="w-3.5 h-3.5 text-amber-600" />
                                <span>{item.reservedQuantity} reserved</span>
                              </span>
                            ) : (
                              <span className="text-slate-400 text-xs font-medium">0 reserved</span>
                            )}
                          </td>

                          {/* Low Stock Threshold Limit Pill */}
                          <td className="py-4 px-6">
                            <button
                              type="button"
                              onClick={() => handleOpenAdjustModal(item)}
                              className="group/btn inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 shadow-2xs hover:border-slate-300 transition-all cursor-pointer"
                              title="Click to adjust alert limit threshold"
                            >
                              <span className="text-slate-400 text-[10px] uppercase font-bold tracking-wider">Alert:</span>
                              <span className="font-mono font-bold text-slate-900">≤ {item.lowStockThreshold}</span>
                              <SlidersHorizontal className="w-3 h-3 text-slate-400 group-hover/btn:text-amber-700 transition-colors ml-0.5" />
                            </button>
                          </td>

                          {/* Action Button */}
                          <td className="py-4 px-6 text-right">
                            <button
                              type="button"
                              onClick={() => handleOpenAdjustModal(item)}
                              className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border border-slate-200 shadow-2xs hover:border-slate-300 transition-all"
                            >
                              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-amber-600" />
                              <span>Adjust Stock</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <Pagination
              page={stockPagination.safePage}
              totalPages={stockPagination.totalPages}
              totalItems={stockPagination.totalItems}
              pageSize={stockPageSize}
              isLoading={isLoading}
              onPageChange={setStockPage}
              onPageSizeChange={(nextSize) => {
                setStockPageSize(nextSize);
                setStockPage(1);
              }}
              itemLabel="items"
            />
          </div>
        </div>
      ) : activeTab === 'history' ? (
        /* 5. Movement History Audit Trail Tab */
        <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-2xs space-y-4">
          <div className="p-5 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
            <div>
              <h2 className="font-bold text-slate-900 text-sm">Inventory Movement History (Audit Trail)</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Every warehouse intake, damage scrap, sales deduction, and physical stock count reconciliation
              </p>
            </div>
            <span className="text-xs font-semibold text-slate-500">
              Total Log Entries: {movements.length}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 border-b border-slate-200 uppercase font-semibold text-[11px] tracking-wider text-slate-500">
                <tr>
                  <th className="py-3.5 px-4 w-16">Sr. No.</th>
                  <th className="py-3.5 px-6">Timestamp</th>
                  <th className="py-3.5 px-6">Movement Type</th>
                  <th className="py-3.5 px-6">Units Changed</th>
                  <th className="py-3.5 px-6">Audit Reason & Reference</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {movements.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-400">
                      No stock movements recorded yet.
                    </td>
                  </tr>
                ) : (
                  historyPagination.pagedItems.map((m, idx) => {
                    const isPositive = m.type === 'RESTOCK' || m.type === 'PURCHASE' || m.type === 'RETURN';
                    const isDamage = m.type === 'DAMAGE';

                    return (
                      <tr key={m.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 px-4 font-mono text-slate-500 font-semibold">
                          {getSerialNumber(historyPagination.safePage, historyPageSize, idx)}
                        </td>
                        <td className="py-3.5 px-6 text-slate-500 text-[11px] font-mono">
                          {new Date(m.createdAt).toLocaleString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                        <td className="py-3.5 px-6">
                          <span
                            className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                              isDamage
                                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                : isPositive
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-slate-100 text-slate-800 border border-slate-200'
                            }`}
                          >
                            {m.type}
                          </span>
                        </td>
                        <td className="py-3.5 px-6 font-bold text-sm">
                          <span className={isPositive ? 'text-emerald-700' : 'text-rose-600'}>
                            {isPositive ? `+${m.quantity}` : `-${m.quantity}`} units
                          </span>
                        </td>
                        <td className="py-3.5 px-6">
                          <p className="text-slate-800 font-medium">{m.reason}</p>
                          {m.reference && (
                            <p className="text-[10px] text-slate-400 font-mono mt-0.5">Ref: {m.reference}</p>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <Pagination
            page={historyPagination.safePage}
            totalPages={historyPagination.totalPages}
            totalItems={historyPagination.totalItems}
            pageSize={historyPageSize}
            isLoading={isLoading}
            onPageChange={setHistoryPage}
            onPageSizeChange={(nextSize) => {
              setHistoryPageSize(nextSize);
              setHistoryPage(1);
            }}
            itemLabel="movements"
          />
        </div>
      ) : null}

      {/* 5. Customer Restock Waitlist Tab */}
      {activeTab === 'waitlist' && (
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-amber-700" />
                <h2 className="font-bold text-slate-900 text-sm">Customer Back-In-Stock Waitlist Queue</h2>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Customers signed up on the storefront for out-of-stock items. Restocking inventory automatically alerts all waiting customers.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200 flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5 text-amber-700" />
                <span>{stats.totalPendingWaitlist} Total Waiting</span>
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 border-b border-slate-200 uppercase font-semibold text-[11px] tracking-wider text-slate-500">
                <tr>
                  <th className="py-3.5 px-4 w-16">Sr. No.</th>
                  <th className="py-3.5 px-6">Product & Variant</th>
                  <th className="py-3.5 px-6">SKU Code</th>
                  <th className="py-3.5 px-6">Warehouse Stock</th>
                  <th className="py-3.5 px-6">Pending Customers</th>
                  <th className="py-3.5 px-6">Notified Count</th>
                  <th className="py-3.5 px-6">Latest Request</th>
                  <th className="py-3.5 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {waitlist.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-16 text-center text-slate-400">
                      <Bell className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                      <p className="font-bold text-slate-700 text-sm">No active customer waitlists</p>
                      <p className="text-xs text-slate-400 mt-1">
                        When customers request restock alerts on out-of-stock storefront PDPs, their requests will appear here.
                      </p>
                    </td>
                  </tr>
                ) : (
                  waitlistPagination.pagedItems.map((w, idx) => {
                    const isOut = w.availableStock <= 0;
                    const matchingItem = items.find(
                      (item) =>
                        item.variantId === w.variantId ||
                        (!w.variantId && item.variant.product.id === w.productId)
                    );

                    return (
                      <tr
                        key={`${w.productId}_${w.variantId || 'all'}`}
                        className="hover:bg-slate-50/80 transition-colors"
                      >
                        <td className="py-4 px-4 font-mono text-slate-500 font-semibold">
                          {getSerialNumber(waitlistPagination.safePage, waitlistPageSize, idx)}
                        </td>
                        <td className="py-4 px-6">
                          <div className="flex items-center gap-3">
                            {w.primaryImage ? (
                              <img
                                src={w.primaryImage}
                                alt={w.productName}
                                className="w-11 h-11 rounded-xl object-cover border border-slate-200 bg-white shrink-0"
                              />
                            ) : (
                              <div className="w-11 h-11 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400 shrink-0">
                                <Package className="w-5 h-5" />
                              </div>
                            )}
                            <div>
                              <p className="font-bold text-slate-900 text-sm">{w.productName}</p>
                              {w.variantName && (
                                <p className="text-[11px] text-slate-500 font-medium">{w.variantName}</p>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="py-4 px-6 font-mono text-xs font-bold text-slate-700">
                          {w.sku || 'All Variants'}
                        </td>

                        <td className="py-4 px-6">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${
                              isOut
                                ? 'bg-rose-50 text-rose-800 border border-rose-200'
                                : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isOut ? 'bg-rose-500' : 'bg-emerald-500'
                              }`}
                            />
                            {w.availableStock} in stock
                          </span>
                        </td>

                        <td className="py-4 px-6">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-extrabold bg-amber-100 text-amber-900 border border-amber-300">
                            <Bell className="w-3 h-3 text-amber-700" />
                            {w.pendingCount} Waiting
                          </span>
                        </td>

                        <td className="py-4 px-6 text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1 text-slate-500">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            {w.notifiedCount} Notified
                          </span>
                        </td>

                        <td className="py-4 px-6 text-xs text-slate-500 font-mono">
                          {new Date(w.latestSubscribedAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>

                        <td className="py-4 px-6 text-right space-x-2">
                          <button
                            type="button"
                            onClick={() => setSelectedWaitlist(w)}
                            className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold transition-all shadow-2xs cursor-pointer"
                          >
                            View Subscribers ({w.subscribers.length})
                          </button>
                          {matchingItem && (
                            <button
                              type="button"
                              onClick={() => handleOpenAdjustModal(matchingItem)}
                              className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-all shadow-2xs cursor-pointer"
                            >
                              Intake Restock
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <Pagination
            page={waitlistPagination.safePage}
            totalPages={waitlistPagination.totalPages}
            totalItems={waitlistPagination.totalItems}
            pageSize={waitlistPageSize}
            isLoading={isLoading}
            onPageChange={setWaitlistPage}
            onPageSizeChange={(nextSize) => {
              setWaitlistPageSize(nextSize);
              setWaitlistPage(1);
            }}
            itemLabel="products"
          />
        </div>
      )}

      {/* 6. Comprehensive Stock Adjustment & Threshold Modal */}
      {adjustModalOpen && selectedVariant && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          onClick={() => !isAdjusting && setAdjustModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="stock-adjust-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-slate-200 rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-6 shadow-2xl"
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between pb-4 border-b border-slate-200">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-800 border border-amber-200/80 flex items-center justify-center font-bold">
                  <Package className="w-6 h-6" />
                </div>
                <div>
                  <h3 id="stock-adjust-modal-title" className="text-base font-bold text-slate-900">
                    Stock & Alert Configuration
                  </h3>
                  <p className="text-xs text-slate-500 font-mono mt-0.5">
                    SKU: <span className="font-bold text-amber-800">{selectedVariant.variant.sku}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAdjustModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Product Overview Card in Modal */}
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 space-y-2">
              <p className="font-bold text-slate-900 text-sm">
                {selectedVariant.variant.product.name}
              </p>
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <span className="text-slate-600">
                  Option: <span className="font-bold text-slate-900">{selectedVariant.variant.name}</span>
                </span>
                <span className="text-slate-600">
                  Current Stock:{' '}
                  <span className="font-extrabold text-emerald-700">
                    {selectedVariant.availableQuantity} units
                  </span>
                </span>
                <span className="text-slate-600">
                  Reserved:{' '}
                  <span className="font-bold text-amber-700">
                    {selectedVariant.reservedQuantity} units
                  </span>
                </span>
              </div>
            </div>

            {/* Waitlist Demand Alert in Restock Modal */}
            {(() => {
              const itemWaitlist = waitlist.find(
                (w) =>
                  w.variantId === selectedVariant.variantId ||
                  (!w.variantId && w.productId === selectedVariant.variant.product.id)
              );
              const pendingCount = itemWaitlist?.pendingCount || 0;
              if (pendingCount > 0) {
                return (
                  <div className="p-3.5 bg-amber-50 border border-amber-200/90 rounded-2xl flex items-start gap-3">
                    <Bell className="w-5 h-5 text-amber-700 shrink-0 mt-0.5 animate-bounce" />
                    <div className="space-y-0.5">
                      <p className="text-xs font-bold text-amber-900">
                        {pendingCount} Customer{pendingCount > 1 ? 's' : ''} on Restock Waitlist
                      </p>
                      <p className="text-[11px] text-amber-800 leading-relaxed">
                        Intaking positive stock for this item will automatically fire restock alerts to all registered customers.
                      </p>
                    </div>
                  </div>
                );
              }
              return null;
            })()}

            <form onSubmit={handleAdjustSubmit} className="space-y-5">
              {/* Movement Type */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  1. Movement Action
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setAdjustType('RESTOCK')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                      adjustType === 'RESTOCK'
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    + Restock Intake
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdjustType('DAMAGE')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                      adjustType === 'DAMAGE'
                        ? 'bg-rose-600 text-white border-rose-600 shadow-2xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    - Scrap Damage
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdjustType('ADJUSTMENT')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                      adjustType === 'ADJUSTMENT'
                        ? 'bg-amber-700 text-white border-amber-700 shadow-2xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    Count Audit
                  </button>
                </div>
              </div>

              {/* Quantity Input with Quick Addition Chips */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                    Quantity Change
                  </label>
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <span>Quick Add:</span>
                    {[5, 10, 25, 50].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setQuantityDelta(num)}
                        className="px-2 py-0.5 bg-slate-100 hover:bg-amber-100 hover:text-amber-900 rounded font-bold text-[10px] text-slate-700 transition-colors"
                      >
                        +{num}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    min={adjustType === 'ADJUSTMENT' ? undefined : 0}
                    value={quantityDelta}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setQuantityDelta(adjustType === 'ADJUSTMENT' ? val : Math.abs(val));
                    }}
                    className="flex-1 text-sm font-bold px-3.5 py-2.5 bg-slate-50 border border-slate-300 text-slate-900 rounded-xl focus:outline-none focus:border-amber-600 focus:bg-white"
                  />
                  <div className="text-right text-xs bg-slate-50 px-3 py-2 rounded-xl border border-slate-200">
                    <span className="text-slate-400 block text-[10px]">Projected Available</span>
                    <span className="font-extrabold text-slate-900 text-sm">
                      {adjustType === 'DAMAGE'
                        ? Math.max(0, selectedVariant.availableQuantity - Math.abs(quantityDelta))
                        : Math.max(0, selectedVariant.availableQuantity + quantityDelta)}{' '}
                      units
                    </span>
                  </div>
                </div>
              </div>

              {/* Mandatory Reason */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Movement Reason & Audit Reference
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Received new container shipment from Jodhpur factory / physically verified warehouse rack"
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  className="w-full text-xs p-3 bg-slate-50 border border-slate-300 text-slate-900 rounded-xl focus:outline-none focus:border-amber-600 focus:bg-white"
                />
              </div>

              {/* Threshold Configuration Section */}
              <div className="pt-3 border-t border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                    Low Stock Alert Limit (Threshold)
                  </label>
                  <span className="text-[10px] text-amber-800 font-semibold bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                    Alert triggers when stock ≤ this limit
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    value={thresholdValue}
                    onChange={(e) => setThresholdValue(Math.max(1, Number(e.target.value)))}
                    className="w-full text-sm font-black px-3.5 py-2 bg-slate-50 border border-slate-300 text-slate-900 rounded-xl focus:outline-none focus:border-amber-600 focus:bg-white"
                  />
                  <span className="text-xs text-slate-500 font-semibold shrink-0">units</span>
                </div>
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setAdjustModalOpen(false)}
                  className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isAdjusting}
                  className="px-6 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold shadow-2xs transition-all disabled:opacity-50"
                >
                  {isAdjusting ? 'Saving Updates...' : 'Apply Stock & Alert Updates'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 7. Waitlist Subscribers Detail Modal */}
      {selectedWaitlist && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          onClick={() => setSelectedWaitlist(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="waitlist-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-slate-200 rounded-3xl max-w-2xl w-full p-6 sm:p-8 space-y-6 shadow-2xl"
          >
            <div className="flex items-start justify-between pb-4 border-b border-slate-200">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-800 border border-amber-200/80 flex items-center justify-center font-bold">
                  <Bell className="w-6 h-6" />
                </div>
                <div>
                  <h3 id="waitlist-modal-title" className="text-base font-bold text-slate-900">
                    Restock Waitlist Subscribers
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {selectedWaitlist.productName}{' '}
                    {selectedWaitlist.variantName && `(${selectedWaitlist.variantName})`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedWaitlist(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-2xl border border-slate-200 text-xs">
              <div>
                <span className="text-slate-500">Warehouse Stock:</span>{' '}
                <strong
                  className={
                    selectedWaitlist.availableStock > 0 ? 'text-emerald-700' : 'text-rose-600'
                  }
                >
                  {selectedWaitlist.availableStock} units available
                </strong>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-full text-2xs font-extrabold bg-amber-100 text-amber-900 border border-amber-200">
                  {selectedWaitlist.pendingCount} Waiting
                </span>
                <span className="px-2.5 py-1 rounded-full text-2xs font-bold bg-slate-200 text-slate-700">
                  {selectedWaitlist.notifiedCount} Already Alerted
                </span>
              </div>
            </div>

            <div className="max-h-72 overflow-y-auto border border-slate-200 rounded-2xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-500 sticky top-0">
                  <tr>
                    <th className="py-2.5 px-4">Customer Contact</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4">Requested Date</th>
                    <th className="py-2.5 px-4">Notified Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {selectedWaitlist.subscribers.map((sub) => (
                    <tr key={sub.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 flex items-center gap-1.5">
                          <Mail className="w-3.5 h-3.5 text-slate-400" />
                          <span>{sub.email}</span>
                        </div>
                        {sub.phone && (
                          <div className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                            <Smartphone className="w-3.5 h-3.5 text-slate-400" />
                            <span>{sub.phone}</span>
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {sub.status === 'PENDING' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                            Waiting
                          </span>
                        ) : sub.status === 'NOTIFIED' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            Alerted
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
                            Cancelled
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-500 font-mono text-[11px]">
                        {new Date(sub.createdAt).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="py-3 px-4 text-slate-500 font-mono text-[11px]">
                        {sub.notifiedAt
                          ? new Date(sub.notifiedAt).toLocaleString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setSelectedWaitlist(null)}
                className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
              >
                Close List
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
