import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api/client.js';
import { Order } from '../../types/index.js';
import { Pagination, paginateItems } from '../../components/common/Pagination.js';
import { ErrorBanner } from '../../components/common/ErrorBanner.js';
import { SearchInput } from '../../components/common/SearchInput.js';
import { useEscapeKey } from '../../hooks/useEscapeKey.js';
import {
  RotateCcw,
  PackageCheck,
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  Package,
  Phone,
  MapPin,
  Loader2,
  RefreshCw,
  XCircle,
  FileText,
  Warehouse,
  IndianRupee,
  Clock,
  Truck,
  Wrench,
  Camera,
  Maximize2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { downloadOrderInvoicePdf } from '../../utils/invoicePdf.js';
import { parseOrderNotes } from '../../utils/orderNotes.js';

export const ReturnsPage: React.FC = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'RETURN_REQUESTED' | 'RETURNED'>('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [isProcessing, setIsProcessing] = useState<string | null>(null);

  // Modal states for action dialogs
  const [approveModalOrder, setApproveModalOrder] = useState<Order | null>(null);
  const [declineModalOrder, setDeclineModalOrder] = useState<Order | null>(null);
  const [actionNote, setActionNote] = useState('');
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  useEscapeKey(Boolean(lightboxImage), () => setLightboxImage(null));
  useEscapeKey(Boolean(approveModalOrder) && isProcessing !== approveModalOrder?.id, () =>
    setApproveModalOrder(null)
  );
  useEscapeKey(Boolean(declineModalOrder) && isProcessing !== declineModalOrder?.id, () =>
    setDeclineModalOrder(null)
  );

  const fetchReturns = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      // Fetch both RETURN_REQUESTED and RETURNED
      const [reqRes, retRes] = await Promise.all([
        api.get('/orders/all', { params: { status: 'RETURN_REQUESTED', limit: 100 } }),
        api.get('/orders/all', { params: { status: 'RETURNED', limit: 100 } }),
      ]);

      const requestedList: Order[] = reqRes.data?.data || [];
      const returnedList: Order[] = retRes.data?.data || [];
      const combined = [...requestedList, ...returnedList].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );

      setOrders(combined);
    } catch (err: any) {
      console.error('Failed to load return orders:', err);
      setLoadError(err.response?.data?.error?.message || 'Failed to load return orders');
      toast.error('Failed to load return orders');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchReturns();
  }, []);

  useEffect(() => {
    setPage(1);
  }, [activeTab, search]);

  // Filtered orders
  const filteredOrders = orders.filter((o) => {
    const matchesTab =
      activeTab === 'all' ? true : o.status === activeTab;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      o.orderNumber.toLowerCase().includes(q) ||
      (o.deliveryAddress?.fullName || '').toLowerCase().includes(q) ||
      (o.customerPhone || '').includes(q) ||
      (o.deliveryAddress?.city || '').toLowerCase().includes(q) ||
      (o.customerNote || '').toLowerCase().includes(q) ||
      (o.cancelReason || '').toLowerCase().includes(q) ||
      o.items.some(
        (it) =>
          it.productName.toLowerCase().includes(q) ||
          it.sku.toLowerCase().includes(q)
      );

    return matchesTab && matchesSearch;
  });

  // KPI Metrics
  const pendingCount = orders.filter((o) => o.status === 'RETURN_REQUESTED').length;
  const returnedCount = orders.filter((o) => o.status === 'RETURNED').length;
  const totalRestockedUnits = orders
    .filter((o) => o.status === 'RETURNED')
    .reduce((sum, o) => {
      if (o.isPartialReturn && o.returnItems) {
        return sum + o.returnItems.reduce((isum, it) => isum + it.quantity, 0);
      }
      return sum + o.items.reduce((itemSum, item) => itemSum + item.quantity, 0);
    }, 0);
  const totalRefundedAmount = orders
    .filter((o) => o.status === 'RETURNED')
    .reduce((sum, o) => sum + Number(o.refundAmount || o.totalAmount || 0), 0);

  // Approve & Restock Handler
  const handleApproveRestock = async () => {
    if (!approveModalOrder) return;
    setIsProcessing(approveModalOrder.id);
    try {
      const note = actionNote.trim() || 'Return approved, items verified and restocked into warehouse inventory';
      await api.patch(`/orders/${approveModalOrder.id}/status`, {
        status: 'RETURNED',
        adminNote: note,
      });

      toast.success(`Order #${approveModalOrder.orderNumber} returned and items restocked!`);
      setApproveModalOrder(null);
      setActionNote('');
      fetchReturns();
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Failed to approve return');
    } finally {
      setIsProcessing(null);
    }
  };

  // Decline Handler
  const handleDeclineTicket = async () => {
    if (!declineModalOrder) return;
    setIsProcessing(declineModalOrder.id);
    try {
      const note = actionNote.trim() || 'Return ticket declined after showroom physical inspection';
      await api.patch(`/orders/${declineModalOrder.id}/status`, {
        status: 'DELIVERED',
        adminNote: note,
      });

      toast.success(`Return ticket declined for Order #${declineModalOrder.orderNumber}`);
      setDeclineModalOrder(null);
      setActionNote('');
      fetchReturns();
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Failed to decline ticket');
    } finally {
      setIsProcessing(null);
    }
  };

  // CSV Export for returns audit
  const handleExportCSV = () => {
    if (orders.length === 0) {
      toast.info('No return records to export');
      return;
    }

    const headers = [
      'Order Number',
      'Date',
      'Customer Name',
      'Customer Phone',
      'City',
      'Return Status',
      'Payment Status',
      'Total Value (INR)',
      'Customer Reason Note',
      'Showroom Staff Note',
    ];

    const rows = orders.map((o) => [
      `"${o.orderNumber}"`,
      `"${new Date(o.createdAt).toLocaleDateString('en-IN')}"`,
      `"${o.deliveryAddress?.fullName || ''}"`,
      `"${o.customerPhone || ''}"`,
      `"${o.deliveryAddress?.city || ''}"`,
      `"${o.status}"`,
      `"${o.paymentStatus}"`,
      `"${o.totalAmount}"`,
      `"${(o.customerNote || o.cancelReason || '').replace(/"/g, '""')}"`,
      `"${(o.adminNote || '').replace(/"/g, '""')}"`,
    ]);

    const csvRows = [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csvRows);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Showroom-Returns-Audit-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Returns audit CSV exported successfully');
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-950">
            Returns &amp; Warehouse Restocks
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Audit damage claims, verify showroom pickups, authorize stock restock, and settle refunds
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={fetchReturns}
            disabled={isLoading}
            className="px-3.5 py-2 bg-white hover:bg-zinc-50 text-zinc-700 border border-zinc-200 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-amber-400" />
            <span>Export Audit CSV</span>
          </button>
        </div>
      </div>

      {/* Unified 4 KPI Metric Bar */}
      <div className="bg-white rounded-xl border border-zinc-200 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200 overflow-hidden">
        <div className="p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">
              Under Review
            </span>
            <AlertTriangle className="w-4 h-4 text-amber-600" />
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <p className="text-2xl font-bold tracking-tight text-zinc-950 tabular-nums">{pendingCount}</p>
              {pendingCount > 0 && (
                <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-100 text-amber-800">
                  Needs action
                </span>
              )}
            </div>
            <p className="text-[11px] text-zinc-500 mt-1">Awaiting showroom inspection</p>
          </div>
        </div>

        <div className="p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Completed Restocks
            </span>
            <PackageCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <div>
            <p className="text-2xl font-bold tracking-tight text-zinc-950 tabular-nums">{returnedCount}</p>
            <p className="text-[11px] text-zinc-500 mt-1">Verified &amp; stock incremented</p>
          </div>
        </div>

        <div className="p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Units Restocked
            </span>
            <Warehouse className="w-4 h-4 text-blue-600" />
          </div>
          <div>
            <p className="text-2xl font-bold tracking-tight text-zinc-950 tabular-nums">+{totalRestockedUnits}</p>
            <p className="text-[11px] text-zinc-500 mt-1">Restored to live inventory</p>
          </div>
        </div>

        <div className="p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Refund Settlement
            </span>
            <IndianRupee className="w-4 h-4 text-rose-600" />
          </div>
          <div>
            <p className="text-2xl font-bold tracking-tight text-zinc-950 tabular-nums">
              ₹{Number(totalRefundedAmount).toLocaleString('en-IN')}
            </p>
            <p className="text-[11px] text-zinc-500 mt-1">Marked as refunded</p>
          </div>
        </div>
      </div>

      {/* Filter Tabs & Search Controls */}
      <div className="bg-white p-3.5 rounded-xl border border-zinc-200/90 space-y-3">
        <div className="flex flex-wrap items-center gap-1 bg-zinc-100 p-1 rounded-lg border border-zinc-200/70 w-fit max-w-full">
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'all'
                ? 'bg-white text-zinc-950 font-semibold shadow-2xs'
                : 'text-zinc-600 hover:text-zinc-950'
            }`}
          >
            All Records ({orders.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('RETURN_REQUESTED')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'RETURN_REQUESTED'
                ? 'bg-white text-zinc-950 font-semibold shadow-2xs'
                : 'text-zinc-600 hover:text-zinc-950'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            <span>Pending Review ({pendingCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('RETURNED')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'RETURNED'
                ? 'bg-white text-zinc-950 font-semibold shadow-2xs'
                : 'text-zinc-600 hover:text-zinc-950'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            <span>Completed ({returnedCount})</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between pt-1">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search by order #, customer name, phone, city..."
            className="flex-1 w-full max-w-md"
          />

          <div className="text-xs text-zinc-500 tabular-nums">
            Showing <strong className="text-zinc-900">{filteredOrders.length}</strong> of {orders.length} records
          </div>
        </div>
      </div>

      {loadError && (
        <ErrorBanner
          title="Could not load return requests"
          message={loadError}
          onRetry={fetchReturns}
          isRetrying={isLoading}
        />
      )}

      {/* Main Returns Card Feed */}
      <div>
        {isLoading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center text-slate-400 space-y-3 shadow-xs">
            <Loader2 className="w-8 h-8 animate-spin mx-auto text-amber-600" />
            <p className="text-sm font-semibold text-slate-700">Loading returns and restock records...</p>
            <p className="text-xs text-slate-400">Fetching customer return requests and warehouse audit logs</p>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center space-y-3 shadow-xs">
            <div className="w-14 h-14 bg-slate-100 text-slate-400 rounded-2xl flex items-center justify-center mx-auto">
              <RotateCcw className="w-7 h-7 stroke-[1.5]" />
            </div>
            <h3 className="text-base font-bold text-slate-900">No Return Records Found</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              {search
                ? 'No returns matching your search filter.'
                : activeTab === 'RETURN_REQUESTED'
                ? 'Great! There are currently no pending customer return tickets.'
                : 'No returned orders recorded in the warehouse log.'}
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {paginateItems(filteredOrders, page, pageSize).pagedItems.map((order) => {
              const isPending = order.status === 'RETURN_REQUESTED';
              const isRestocked = order.status === 'RETURNED';
              const parsedNotes = parseOrderNotes(order.customerNote, order.cancelReason);
              const totalUnits = order.items.reduce((sum, item) => sum + item.quantity, 0);

              return (
                <div
                  key={order.id}
                  className={`bg-white rounded-2xl border transition-all shadow-xs overflow-hidden ${
                    isPending
                      ? 'border-amber-300 ring-1 ring-amber-500/20'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {/* Card Header Bar */}
                  <div
                    className={`px-6 py-4 border-b flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                      isPending ? 'bg-amber-50/50 border-amber-200/80' : 'bg-slate-50/70 border-slate-200/80'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-mono font-bold text-xs bg-slate-900 text-white px-3 py-1 rounded-lg">
                        #{order.orderNumber}
                      </span>

                      {/* Status Badge */}
                      {isPending ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300">
                          <span className="w-2 h-2 rounded-full bg-amber-600" />
                          <span>Action Required: Return Ticket Filed</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                          <PackageCheck className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Returned & Warehouse Restocked</span>
                        </span>
                      )}

                      {/* Partial Return Badge */}
                      {order.isPartialReturn && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-purple-100 text-purple-900 border border-purple-200">
                          Partial Return ({order.returnItems?.length || 1} item)
                        </span>
                      )}

                      <span className="text-xs text-slate-500">
                        Ordered:{' '}
                        {new Date(order.createdAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </div>

                    {/* Top Action Buttons */}
                    <div className="flex items-center gap-2">
                      {isPending && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              const retCount =
                                order.isPartialReturn && order.returnItems
                                  ? order.returnItems.reduce((s, it) => s + it.quantity, 0)
                                  : totalUnits;
                              setApproveModalOrder(order);
                              setActionNote(
                                `Return verified at showroom; ${retCount} unit(s) restocked to warehouse inventory`
                              );
                            }}
                            className="px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
                          >
                            <PackageCheck className="w-3.5 h-3.5" />
                            <span>Approve & Restock</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setDeclineModalOrder(order);
                              setActionNote('Return request inspected and declined by showroom technicians');
                            }}
                            className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-xl text-xs font-semibold transition-all cursor-pointer"
                          >
                            <span>Decline</span>
                          </button>
                        </>
                      )}

                      {isRestocked && (
                        <button
                          type="button"
                          onClick={() => downloadOrderInvoicePdf(order)}
                          className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer"
                          title="Download Credit Note"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Credit Note PDF</span>
                        </button>
                      )}

                      <Link
                        to={`/orders/${order.orderNumber}`}
                        className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl text-xs font-semibold transition-all flex items-center gap-1 shadow-2xs"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Order Details</span>
                      </Link>
                    </div>
                  </div>

                  {/* Card Body: 2-Column Split */}
                  <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Left Column (5 of 12 cols): Return Claim & Customer Info */}
                    <div className="lg:col-span-5 space-y-4">
                      {/* Defect Claim Box */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500">
                          <span className="flex items-center gap-1.5 text-amber-900">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                            Client Reported Issue / Reason:
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm font-semibold text-slate-900 bg-amber-50/60 p-3.5 rounded-xl border border-amber-200/80 leading-relaxed">
                          {parsedNotes.returnReason ||
                            order.cancelReason ||
                            'Client requested return and replacement inspection.'}
                        </p>
                      </div>

                      {/* Customer Uploaded Damage Evidence Photos */}
                      {order.returnImages && order.returnImages.length > 0 && (
                        <div className="space-y-1.5 p-3 rounded-xl bg-slate-50 border border-slate-200">
                          <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                            <span className="flex items-center gap-1.5">
                              <Camera className="w-3.5 h-3.5 text-amber-700" />
                              Damage Photo Evidence ({order.returnImages.length})
                            </span>
                            <span className="text-[10px] text-slate-400 font-normal">
                              Click photo to inspect
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-2 pt-1">
                            {order.returnImages.map((imgUrl, imgIdx) => (
                              <div
                                key={imgIdx}
                                onClick={() => setLightboxImage(imgUrl)}
                                className="relative w-16 h-16 rounded-xl overflow-hidden border border-slate-200 cursor-pointer group hover:ring-2 hover:ring-amber-500 transition-all bg-white shadow-2xs"
                              >
                                <img
                                  src={imgUrl}
                                  alt={`Damage photo ${imgIdx + 1}`}
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                />
                                <div className="absolute inset-0 bg-slate-950/20 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white">
                                  <Maximize2 className="w-3.5 h-3.5" />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Delivery & Service Details */}
                      <div className="space-y-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Fulfillment & Service Schedule
                        </span>
                        <div className="flex flex-wrap gap-2 text-xs">
                          {/* Fulfillment */}
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 font-medium">
                            <Truck className="w-3 h-3 text-amber-700" />
                            <span>
                              {parsedNotes.fulfillment ||
                                (order.fulfillmentType === 'STORE_PICKUP'
                                  ? 'Showroom Pickup'
                                  : 'Truck Delivery')}
                            </span>
                          </span>

                          {/* Preferred Slot */}
                          {parsedNotes.preferredSlot && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 font-medium">
                              <Clock className="w-3 h-3 text-amber-700" />
                              <span>Slot: {parsedNotes.preferredSlot}</span>
                            </span>
                          )}

                          {/* Free Assembly */}
                          {parsedNotes.freeAssembly && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
                              <Wrench className="w-3 h-3 text-emerald-600" />
                              <span>Free Technician Assembly</span>
                            </span>
                          )}

                          {/* Client Instructions */}
                          {parsedNotes.instructions && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 font-medium">
                              <FileText className="w-3 h-3 text-slate-400" />
                              <span>Note: "{parsedNotes.instructions}"</span>
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Customer & Address Details */}
                      <div className="pt-3 border-t border-slate-100 text-xs space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-900 text-sm">
                            {order.deliveryAddress?.fullName || order.customerName}
                          </span>
                          <a
                            href={`tel:${order.customerPhone}`}
                            className="font-mono text-amber-700 hover:underline flex items-center gap-1 font-semibold"
                          >
                            <Phone className="w-3 h-3 text-amber-600" />
                            <span>{order.customerPhone}</span>
                          </a>
                        </div>
                        <p className="text-slate-500 flex items-start gap-1">
                          <MapPin className="w-3 h-3 text-slate-400 shrink-0 mt-0.5" />
                          <span>
                            {order.deliveryAddress?.addressLine1 && `${order.deliveryAddress.addressLine1}, `}
                            {order.deliveryAddress?.city}, {order.deliveryAddress?.state} -{' '}
                            <strong>{order.deliveryAddress?.pincode}</strong>
                          </span>
                        </p>
                      </div>

                      {/* Staff Inspection Audit Note */}
                      {order.adminNote && (
                        <div className="p-3 bg-indigo-50/60 rounded-xl border border-indigo-100 text-xs text-indigo-950 flex items-start gap-2">
                          <Warehouse className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                          <div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 block">
                              Showroom Inspection Audit Log
                            </span>
                            <span className="font-medium">{order.adminNote}</span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Right Column (7 of 12 cols): Claimed Items & Stock Restock Table */}
                    <div className="lg:col-span-7 flex flex-col justify-between space-y-4">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500">
                          <span>Claimed Items ({order.items.length})</span>
                          <span>Restock Status</span>
                        </div>

                        {/* Items Table Container */}
                        <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100 bg-white">
                          {order.items.map((item) => {
                            const returnInfo =
                              order.isPartialReturn && order.returnItems
                                ? order.returnItems.find((r) => r.orderItemId === item.id)
                                : null;
                            const isItemReturned = !order.isPartialReturn || !!returnInfo;
                            const returnedQty = returnInfo ? returnInfo.quantity : item.quantity;
                            const itemRefund = returnInfo
                              ? Number(returnInfo.totalRefund)
                              : Number(item.totalPrice);

                            return (
                              <div
                                key={item.id}
                                className={`p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                                  !isItemReturned ? 'bg-slate-50/50 opacity-60' : 'hover:bg-slate-50/50'
                                }`}
                              >
                                <div className="flex items-start gap-3">
                                  <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500 shrink-0 mt-0.5">
                                    <Package className="w-4 h-4" />
                                  </div>
                                  <div>
                                    <p className="font-bold text-slate-900 text-xs sm:text-sm">
                                      {item.productName}
                                    </p>
                                    <div className="flex flex-wrap items-center gap-2 mt-0.5 text-xs text-slate-500">
                                      <span>Variant: {item.variantName}</span>
                                      <span>•</span>
                                      <span className="font-mono text-slate-600 text-[11px]">
                                        SKU: {item.sku}
                                      </span>
                                      <span>•</span>
                                      <span className="font-semibold text-slate-700">
                                        {order.isPartialReturn
                                          ? isItemReturned
                                            ? `Returning: ${returnedQty} of ${item.quantity}`
                                            : `Kept (0 of ${item.quantity})`
                                          : `Qty: ${item.quantity}`}
                                      </span>
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center sm:flex-col sm:items-end justify-between gap-1 shrink-0">
                                  <span className="font-bold text-slate-900 text-xs font-mono">
                                    ₹{itemRefund.toLocaleString('en-IN')}
                                  </span>
                                  {!isItemReturned ? (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                                      <span>Kept by Customer</span>
                                    </span>
                                  ) : isRestocked ? (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                      <PackageCheck className="w-3 h-3 text-emerald-700" />
                                      <span>Restocked (+{returnedQty})</span>
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-200">
                                      <Clock className="w-3 h-3 text-amber-700" />
                                      <span>Pending Restock (+{returnedQty})</span>
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Financial Settlement Bar */}
                      <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2 text-slate-600">
                          <span>Payment Method:</span>
                          <span className="font-bold text-slate-800 uppercase px-2 py-0.5 bg-white rounded border border-slate-200">
                            {order.paymentMethod || 'COD'}
                          </span>
                        </div>

                        <div className="flex items-center gap-3">
                          <span className="text-slate-500 font-medium">Refund Settlement:</span>
                          <span className="text-base font-bold text-slate-900 font-mono">
                            ₹{Number(order.refundAmount || order.totalAmount).toLocaleString('en-IN')}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                              isRestocked
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {order.isPartialReturn
                              ? isRestocked
                                ? 'PARTIAL REFUNDED'
                                : 'PARTIAL CLAIM'
                              : isRestocked
                              ? 'REFUNDED'
                              : 'PENDING'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

            {(() => {
              const { totalItems, totalPages, safePage } = paginateItems(filteredOrders, page, pageSize);
              return (
                <Pagination
                  variant="card"
                  page={safePage}
                  totalPages={totalPages}
                  totalItems={totalItems}
                  pageSize={pageSize}
                  isLoading={isLoading}
                  onPageChange={setPage}
                  onPageSizeChange={(nextSize) => {
                    setPageSize(nextSize);
                    setPage(1);
                  }}
                  itemLabel="return records"
                />
              );
            })()}
          </div>
        )}
      </div>

      {/* Approve & Restock Confirmation Modal */}
      {approveModalOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-xs"
          onClick={() => isProcessing !== approveModalOrder.id && setApproveModalOrder(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="approve-return-title"
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl border border-slate-200 max-w-lg w-full p-6 sm:p-7 shadow-xl space-y-5"
          >
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center">
                <PackageCheck className="w-5 h-5 stroke-[2]" />
              </div>
              <div>
                <h3 id="approve-return-title" className="text-base font-bold text-slate-900">
                  Authorize Return & Restock
                </h3>
                <p className="text-xs text-slate-500">Order #{approveModalOrder.orderNumber}</p>
              </div>
            </div>

            <div className="bg-emerald-50/80 p-4 rounded-2xl border border-emerald-200 text-xs text-emerald-950 space-y-2">
              <p className="font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                Automatic Warehouse Restock Confirmation:
              </p>
              <ul className="list-disc list-inside space-y-1 text-emerald-900 pl-1">
                {approveModalOrder.items.map((it) => (
                  <li key={it.id}>
                    <strong>+{it.quantity} units</strong> restored to live stock for <em>{it.productName} ({it.variantName})</em>
                  </li>
                ))}
              </ul>
              <p className="pt-1 text-[11px] text-emerald-800">
                Payment status will be updated to <strong>REFUNDED</strong> (₹{Number(approveModalOrder.totalAmount).toLocaleString('en-IN')}).
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Showroom Staff Audit Note (Logged in System)
              </label>
              <textarea
                rows={3}
                value={actionNote}
                onChange={(e) => setActionNote(e.target.value)}
                placeholder="Item inspected by showroom staff, verified transit damage and restocked into warehouse inventory..."
                className="w-full text-xs p-3 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:border-emerald-600 focus:bg-white text-slate-900"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setApproveModalOrder(null)}
                className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:text-slate-900"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isProcessing === approveModalOrder.id}
                onClick={handleApproveRestock}
                className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition-all shadow-xs disabled:opacity-50 flex items-center gap-1.5"
              >
                {isProcessing === approveModalOrder.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Confirm & Restock Warehouse</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Decline Confirmation Modal */}
      {declineModalOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-xs"
          onClick={() => isProcessing !== declineModalOrder.id && setDeclineModalOrder(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="decline-return-title"
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl border border-slate-200 max-w-lg w-full p-6 sm:p-7 shadow-xl space-y-5"
          >
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <div className="w-10 h-10 rounded-2xl bg-slate-100 text-slate-800 flex items-center justify-center">
                <XCircle className="w-5 h-5 stroke-[2]" />
              </div>
              <div>
                <h3 id="decline-return-title" className="text-base font-bold text-slate-900">
                  Decline Return Request
                </h3>
                <p className="text-xs text-slate-500">Order #{declineModalOrder.orderNumber}</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Declining this ticket will retain the order status as <strong>DELIVERED</strong>. Warehouse inventory will NOT be changed.
            </p>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Decline Reason / Inspection Findings:
              </label>
              <textarea
                rows={3}
                value={actionNote}
                onChange={(e) => setActionNote(e.target.value)}
                placeholder="Inspected by showroom technician; no manufacturing defect or structural damage found..."
                className="w-full text-xs p-3 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:border-slate-600 focus:bg-white text-slate-900"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeclineModalOrder(null)}
                className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:text-slate-900"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isProcessing === declineModalOrder.id}
                onClick={handleDeclineTicket}
                className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs disabled:opacity-50 flex items-center gap-1.5"
              >
                {isProcessing === declineModalOrder.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Confirm Decline Ticket</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Preview Modal for Staff Inspection */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm cursor-pointer"
          onClick={() => setLightboxImage(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Damage evidence inspection"
            className="relative max-w-4xl max-h-[90vh] bg-slate-900 rounded-3xl overflow-hidden p-2 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              className="absolute top-4 right-4 p-2 bg-slate-950/70 hover:bg-slate-950 text-white rounded-full transition-all shadow-md cursor-pointer z-10"
              title="Close inspection"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={lightboxImage}
              alt="Damage evidence full size inspection"
              className="max-h-[82vh] w-auto max-w-full rounded-2xl object-contain mx-auto"
            />
          </div>
        </div>
      )}
    </div>
  );
};
