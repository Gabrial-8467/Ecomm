import React, { useEffect, useState, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../../services/api/client.js';
import { Order } from '../../types/index.js';
import {
  ArrowLeft,
  CheckCircle2,
  Printer,
  Package,
  Truck,
  Phone,
  AlertTriangle,
  History,
  Wrench,
  Download,
  Loader2,
  Store,
  MapPin,
  UserCheck,
  X,
  RotateCcw,
  PackageCheck,
  Warehouse,
  ShieldAlert,
  Clock,
  FileText,
  Camera,
  Maximize2,
  KeyRound,
} from 'lucide-react';
import { toast } from 'sonner';
import { downloadOrderInvoicePdf } from '../../utils/invoicePdf.js';
import { parseOrderNotes } from '../../utils/orderNotes.js';
import { OrderStatusBadge } from '../../components/common/OrderStatusBadge.js';
import { ErrorBanner } from '../../components/common/ErrorBanner.js';
import { useEscapeKey } from '../../hooks/useEscapeKey.js';

export const OrderDetailPage: React.FC = () => {
  const { orderNumber } = useParams<{ orderNumber: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [invoiceModal, setInvoiceModal] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [driverModalOpen, setDriverModalOpen] = useState(false);
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [isSavingDriver, setIsSavingDriver] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  // Delivery OTP & Proof of Delivery (POD) state
  const [deliveryModalOpen, setDeliveryModalOpen] = useState(false);
  const [deliveryOtpInput, setDeliveryOtpInput] = useState('');
  const [bypassOtp, setBypassOtp] = useState(false);
  const [bypassReason, setBypassReason] = useState('');
  const [podImage, setPodImage] = useState<string | null>(null);
  const [isUploadingPod, setIsUploadingPod] = useState(false);

  const invoiceRef = useRef<HTMLDivElement>(null);

  useEscapeKey(invoiceModal, () => setInvoiceModal(false));
  useEscapeKey(driverModalOpen && !isSavingDriver, () => setDriverModalOpen(false));
  useEscapeKey(deliveryModalOpen && !isUpdating, () => setDeliveryModalOpen(false));
  useEscapeKey(Boolean(lightboxImage), () => setLightboxImage(null));

  const handleDownloadPDF = () => {
    if (!order) return;
    setIsGeneratingPdf(true);
    try {
      downloadOrderInvoicePdf(order);
      toast.success(`Downloaded Invoice-${order.orderNumber}.pdf`);
    } catch (err) {
      console.error('Failed to generate PDF:', err);
      toast.error('Failed to generate PDF automatically. Opening print dialog...');
      window.print();
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  useEffect(() => {
    fetchOrder();
  }, [orderNumber]);

  useEffect(() => {
    if (order) {
      setDriverName(order.deliveryAgentName || '');
      setDriverPhone(order.deliveryAgentPhone || '');
    }
  }, [order]);

  async function fetchOrder() {
    setIsLoading(true);
    setLoadError(null);
    try {
      const response = await api.get(`/orders/${orderNumber}`);
      setOrder(response.data?.data);
    } catch (err: any) {
      console.error('Failed to load order:', err);
      setLoadError(err.response?.data?.error?.message || 'Could not load order details.');
    } finally {
      setIsLoading(false);
    }
  }

  const handleAssignDriver = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;
    setIsSavingDriver(true);
    try {
      const response = await api.patch(`/orders/${order.id}/assign-agent`, {
        deliveryAgentName: driverName.trim(),
        deliveryAgentPhone: driverPhone.trim(),
      });
      setOrder(response.data?.data);
      toast.success('Fleet driver assigned successfully');
      setDriverModalOpen(false);
      fetchOrder();
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Failed to assign driver');
    } finally {
      setIsSavingDriver(false);
    }
  };

  const handleUpdateStatus = async (newStatus: Order['status'], reason?: string) => {
    if (!order) return;
    setIsUpdating(true);
    try {
      const response = await api.patch(`/orders/${order.id}/status`, {
        status: newStatus,
        reason: reason || `Updated to ${newStatus} by store staff`,
      });
      setOrder(response.data?.data);
      toast.success(`Order moved to ${newStatus}`);
      fetchOrder();
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Status transition rejected');
    } finally {
      setIsUpdating(false);
    }
  };

  const handlePodUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('image', file);

    setIsUploadingPod(true);
    try {
      const res = await api.post('/upload/image', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const url = res.data?.data?.url;
      setPodImage(url);
      toast.success('Room proof-of-delivery photo uploaded');
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Failed to upload photo');
    } finally {
      setIsUploadingPod(false);
      e.target.value = '';
    }
  };

  const handleConfirmDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;

    if (!bypassOtp && !deliveryOtpInput.trim()) {
      toast.error('Please enter the 4-digit Delivery OTP or select staff bypass');
      return;
    }

    if (bypassOtp && !bypassReason.trim()) {
      toast.error('Please provide a reason for bypassing customer OTP');
      return;
    }

    setIsUpdating(true);
    try {
      const response = await api.patch(`/orders/${order.id}/status`, {
        status: 'DELIVERED',
        reason: bypassOtp
          ? `Delivered & COD collected (OTP Bypassed: ${bypassReason.trim()})`
          : 'Delivered and COD collected with customer OTP verification',
        deliveryOtp: bypassOtp ? undefined : deliveryOtpInput.trim(),
        bypassOtp,
        bypassReason: bypassOtp ? bypassReason.trim() : undefined,
        proofOfDeliveryImage: podImage || undefined,
      });
      setOrder(response.data?.data);
      toast.success('Order marked as DELIVERED & COD Collected!');
      setDeliveryModalOpen(false);
      fetchOrder();
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Failed to confirm delivery');
    } finally {
      setIsUpdating(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 bg-zinc-200 rounded-lg w-48" />
        <div className="h-64 bg-white rounded-xl border border-zinc-200" />
      </div>
    );
  }

  if (loadError || !order) {
    return (
      <div className="space-y-5">
        <Link
          to="/orders"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 hover:text-zinc-950"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Orders</span>
        </Link>
        <ErrorBanner
          title="Order details unavailable"
          message={loadError || 'Order record was not found.'}
          onRetry={fetchOrder}
          isRetrying={isLoading}
        />
      </div>
    );
  }

  const status = order.status;

  return (
    <div className="w-full space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-200">
        <div className="flex items-center gap-3.5">
          <Link
            to="/orders"
            className="p-2 text-zinc-500 hover:text-zinc-950 bg-white border border-zinc-200 rounded-lg hover:bg-zinc-50 transition-colors"
            aria-label="Back to orders"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl font-bold font-mono text-zinc-950 tracking-tight">
                #{order.orderNumber}
              </h1>
              <OrderStatusBadge status={order.status} />
            </div>
            <p className="text-xs text-zinc-500 mt-0.5 tabular-nums">
              Placed on {new Date(order.createdAt).toLocaleString('en-IN')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setInvoiceModal(true)}
            className="px-3.5 py-2 bg-white hover:bg-zinc-50 text-zinc-800 rounded-lg text-xs font-semibold flex items-center gap-1.5 border border-zinc-200 transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-zinc-500" />
            <span>Print Invoice</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadPDF}
            disabled={isGeneratingPdf}
            className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {isGeneratingPdf ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5 text-amber-400" />
            )}
            <span>{isGeneratingPdf ? 'Generating PDF...' : 'Download GST PDF'}</span>
          </button>
        </div>
      </div>

      {/* State Machine Status Actions Bar */}
      <div className="bg-white border border-zinc-200 rounded-xl p-5 space-y-3.5">
        <h2 className="text-[11px] uppercase font-semibold tracking-wider text-zinc-500">
          Operational Next Actions
        </h2>

        <div className="flex flex-wrap gap-3">
          {status === 'PLACED' && (
            <>
              <button
                disabled={isUpdating}
                onClick={() => handleUpdateStatus('CONFIRMED', 'Customer phone verified for delivery')}
                className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Confirm Order (Phone Verified)</span>
              </button>
              <button
                disabled={isUpdating}
                onClick={() => handleUpdateStatus('CANCELLED', 'Cancelled by store staff')}
                className="px-4 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold transition-colors"
              >
                Cancel Order
              </button>
            </>
          )}

          {status === 'CONFIRMED' && (
            <>
              <button
                disabled={isUpdating}
                onClick={() => handleUpdateStatus('PROCESSING', 'Item taken from warehouse rack and assembled')}
                className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors"
              >
                <Package className="w-4 h-4" />
                <span>Move to Processing / Assembly</span>
              </button>
              <button
                disabled={isUpdating}
                onClick={() => handleUpdateStatus('CANCELLED', 'Customer requested cancellation')}
                className="px-4 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold transition-colors"
              >
                Cancel Order
              </button>
            </>
          )}

          {status === 'PROCESSING' && (
            <button
              disabled={isUpdating}
              onClick={() => handleUpdateStatus('READY_FOR_DISPATCH', 'Assembled & quality inspected')}
              className="px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors"
            >
              <Package className="w-4 h-4" />
              <span>Mark Ready for Dispatch</span>
            </button>
          )}

          {status === 'READY_FOR_DISPATCH' && (
            <div className="flex items-center gap-2">
              <button
                disabled={isUpdating}
                onClick={() => {
                  if (!order.deliveryAgentName) {
                    setDriverModalOpen(true);
                  } else {
                    handleUpdateStatus('OUT_FOR_DELIVERY', `Dispatched with driver ${order.deliveryAgentName}`);
                  }
                }}
                className="px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
              >
                <Truck className="w-4 h-4" />
                <span>Dispatch with Local Fleet Driver</span>
              </button>
              {!order.deliveryAgentName && (
                <button
                  type="button"
                  onClick={() => setDriverModalOpen(true)}
                  className="px-3 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                >
                  + Set Driver First
                </button>
              )}
            </div>
          )}

          {status === 'OUT_FOR_DELIVERY' && (
            <>
              <button
                disabled={isUpdating}
                onClick={() => {
                  setDeliveryOtpInput('');
                  setBypassOtp(false);
                  setBypassReason('');
                  setPodImage(order.proofOfDeliveryImage || null);
                  setDeliveryModalOpen(true);
                }}
                className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Mark Delivered (Verify OTP & POD)</span>
              </button>
              <button
                disabled={isUpdating}
                onClick={() => handleUpdateStatus('CANCELLED', 'Customer unavailable / refused')}
                className="px-4 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                Mark Failed / Returned
              </button>
            </>
          )}

          {status === 'DELIVERED' && (
            <div className="flex items-center gap-2 text-emerald-700 bg-emerald-50 border border-emerald-200 px-4 py-2 rounded-xl text-xs font-bold">
              <CheckCircle2 className="w-4 h-4" />
              <span>Delivered successfully. Cash on Delivery payment collected and marked as PAID.</span>
            </div>
          )}

          {status === 'RETURN_REQUESTED' && (
            <div className="w-full bg-amber-50/90 border border-amber-300 rounded-2xl p-5 space-y-4 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-amber-200/80">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-amber-600 text-white flex items-center justify-center shadow-xs">
                    <AlertTriangle className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-amber-950 uppercase tracking-wide">
                      Customer Return / Damage Ticket Filed
                    </h3>
                    <p className="text-[11px] text-amber-800">
                      Client reported transit damage or defect. Review notes before approving warehouse restock or declining.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    disabled={isUpdating}
                    onClick={() => handleUpdateStatus('RETURNED', 'Return accepted, item received at showroom and restocked')}
                    className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition-colors shadow-xs flex items-center gap-1.5"
                  >
                    <PackageCheck className="w-3.5 h-3.5" />
                    <span>Approve Return & Restock</span>
                  </button>
                  <button
                    disabled={isUpdating}
                    onClick={() => handleUpdateStatus('DELIVERED', 'Return ticket declined by showroom after inspection')}
                    className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold transition-colors"
                  >
                    Decline Ticket
                  </button>
                </div>
              </div>

              {/* Customer Reported Defect / Return Reason (Structured) */}
              {(() => {
                const parsed = parseOrderNotes(order.customerNote, order.cancelReason);
                return (
                  <div className="bg-white/95 p-4 rounded-xl border border-amber-200 text-xs space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                        Customer Reported Defect / Return Reason:
                      </span>
                      {order.isPartialReturn && (
                        <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 bg-amber-200 text-amber-950 rounded-full">
                          Partial Return Request
                        </span>
                      )}
                    </div>
                    <p className="text-slate-900 font-bold text-sm bg-amber-50/70 p-3 rounded-lg border border-amber-200/60 leading-relaxed">
                      {parsed.returnReason || order.cancelReason || 'No detailed note provided with return ticket.'}
                    </p>

                    {/* Partial Return Items Breakdown */}
                    {order.isPartialReturn && order.returnItems && order.returnItems.length > 0 && (
                      <div className="p-3.5 rounded-xl bg-amber-100/60 border border-amber-300 space-y-2">
                        <div className="flex items-center justify-between text-xs font-bold text-amber-950">
                          <span className="flex items-center gap-1.5">
                            <PackageCheck className="w-3.5 h-3.5 text-amber-700" />
                            Items Selected for Return ({order.returnItems.length})
                          </span>
                          <span className="text-[11px] font-mono px-2.5 py-0.5 bg-amber-200 text-amber-950 rounded-md font-bold">
                            Claim Refund: ₹{Number(order.refundAmount).toLocaleString('en-IN')}
                          </span>
                        </div>
                        <div className="divide-y divide-amber-200/60">
                          {order.returnItems.map((rit, idx) => (
                            <div key={idx} className="py-1.5 flex items-center justify-between text-xs">
                              <div>
                                <p className="font-semibold text-slate-900">{rit.productName}</p>
                                <p className="text-[10px] text-slate-500">
                                  {rit.variantName} {rit.sku ? `• ${rit.sku}` : ''}
                                </p>
                              </div>
                              <div className="text-right">
                                <span className="font-bold text-slate-900">{rit.quantity} unit(s)</span>
                                <p className="text-[10px] font-mono font-semibold text-amber-900">
                                  ₹{Number(rit.totalRefund).toLocaleString('en-IN')}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Customer Attached Damage Photos */}
                    {order.returnImages && order.returnImages.length > 0 && (
                      <div className="p-3 rounded-xl bg-amber-50/40 border border-amber-200/60 space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-bold text-amber-950">
                          <span className="flex items-center gap-1.5">
                            <Camera className="w-3.5 h-3.5 text-amber-700" />
                            Client Uploaded Damage Photos ({order.returnImages.length})
                          </span>
                          <span className="text-[10px] text-slate-500 font-normal">
                            Click to inspect high-res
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
                                alt={`Damage evidence ${imgIdx + 1}`}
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

                    {(parsed.preferredSlot || parsed.freeAssembly || parsed.instructions) && (
                      <div className="pt-2 border-t border-amber-100 flex flex-wrap items-center gap-2 text-[11px]">
                        {parsed.preferredSlot && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-slate-700">
                            <Clock className="w-3 h-3 text-amber-700" /> Slot: {parsed.preferredSlot}
                          </span>
                        )}
                        {parsed.freeAssembly && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
                            <Wrench className="w-3 h-3 text-emerald-600" /> Technician Assembly
                          </span>
                        )}
                        {parsed.instructions && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-slate-700">
                            <FileText className="w-3 h-3 text-slate-400" /> Note: "{parsed.instructions}"
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}

          {status === 'RETURNED' && (
            <div className="w-full bg-gradient-to-r from-rose-50 via-white to-amber-50/50 border border-rose-200 rounded-2xl p-6 space-y-4 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-rose-100">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shadow-xs">
                    <RotateCcw className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900 tracking-tight">
                        Order Returned & Warehouse Restock Completed
                      </h3>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                        {order.isPartialReturn ? 'PARTIAL RETURN' : 'FULL AUDITED'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {order.isPartialReturn
                        ? 'Selected line items have been received at Mohali warehouse, verified by staff, and restored to live stock.'
                        : 'All line items have been received at Mohali warehouse, verified by staff, and restored to live stock.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Inventory Restocked</span>
                  </span>
                  <span className="px-3 py-1 bg-slate-100 text-slate-800 border border-slate-200 rounded-xl text-xs font-bold font-mono">
                    Payment: REFUNDED
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3.5 bg-white rounded-xl border border-slate-200/80 space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Restock Movement</span>
                  <p className="font-bold text-slate-900 flex items-center gap-1">
                    <PackageCheck className="w-3.5 h-3.5 text-emerald-700" />
                    <span>
                      +
                      {order.isPartialReturn && order.returnItems
                        ? order.returnItems.reduce((s, i) => s + i.quantity, 0)
                        : order.items.reduce((s, i) => s + i.quantity, 0)}{' '}
                      Units Returned
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-500 font-mono">Type: RETURN in stock audit</p>
                </div>

                <div className="p-3.5 bg-white rounded-xl border border-slate-200/80 space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Refund Settlement</span>
                  <p className="font-bold text-slate-900 font-mono">
                    ₹{Number(order.refundAmount || order.totalAmount).toLocaleString('en-IN')}
                  </p>
                  <p className="text-[11px] text-slate-500">Payment status updated to REFUNDED</p>
                </div>

                <div className="p-3.5 bg-white rounded-xl border border-slate-200/80 space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Staff Audit Note</span>
                  <p className="text-slate-800 font-medium text-[11px] line-clamp-2">
                    {order.adminNote || 'Return accepted, item received at showroom and restocked'}
                  </p>
                </div>
              </div>

              {/* Specific Items Restocked List */}
              {order.isPartialReturn && order.returnItems && order.returnItems.length > 0 && (
                <div className="p-3.5 bg-white rounded-xl border border-slate-200/80 space-y-2 text-xs">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Specific Items Returned & Restocked to Warehouse:
                  </span>
                  <div className="divide-y divide-slate-100">
                    {order.returnItems.map((rit, idx) => (
                      <div key={idx} className="py-1.5 flex items-center justify-between">
                        <div>
                          <p className="font-semibold text-slate-900">{rit.productName}</p>
                          <p className="text-[10px] text-slate-500">
                            {rit.variantName} {rit.sku ? `• ${rit.sku}` : ''}
                          </p>
                        </div>
                        <div className="text-right">
                          <span className="font-bold text-slate-800">{rit.quantity} unit(s) restocked</span>
                          <p className="text-[10px] font-mono text-emerald-700">
                            Refund: ₹{Number(rit.totalRefund).toLocaleString('en-IN')}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(order.customerNote || order.cancelReason) && (() => {
                const parsed = parseOrderNotes(order.customerNote, order.cancelReason);
                return (
                  <div className="p-3.5 bg-white rounded-xl border border-slate-200/80 text-xs space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Customer Reported Return Reason:
                    </span>
                    <p className="text-slate-900 font-semibold text-xs leading-relaxed">
                      {parsed.returnReason || order.cancelReason || 'Item returned by customer'}
                    </p>
                  </div>
                );
              })()}
            </div>
          )}

          {status === 'CANCELLED' && (
            <div className="flex items-center gap-2 text-rose-700 bg-rose-50 border border-rose-200 px-4 py-2 rounded-xl text-xs font-bold">
              <AlertTriangle className="w-4 h-4" />
              <span>Order cancelled. Reserved inventory was restored to available stock.</span>
            </div>
          )}
        </div>
      </div>

      {/* Details Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* Left: Items breakdown */}
        <div className="md:col-span-2 bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-4">
          <h2 className="text-base font-bold text-slate-900 pb-3 border-b border-slate-100">
            Order Items ({order.items.length})
          </h2>

          <div className="divide-y divide-slate-100">
            {order.items.map((item) => (
              <div key={item.id} className="py-3 flex justify-between items-center">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-bold text-slate-900 text-sm">{item.productName}</p>
                    {status === 'RETURNED' && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        Restocked (+{item.quantity})
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    Option: {item.variantName} • SKU: <span className="font-mono text-amber-800 font-semibold">{item.sku}</span>
                  </p>
                  <p className="text-xs text-slate-400">
                    Quantity: {item.quantity} × ₹{Number(item.unitPrice).toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-slate-900 text-sm">
                    ₹{Number(item.totalPrice).toLocaleString('en-IN')}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-2 text-xs text-slate-600">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span className="font-medium text-slate-900">₹{Number(order.subtotal).toLocaleString('en-IN')}</span>
            </div>
            {Number(order.discountAmount) > 0 && (
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span>Coupon Discount</span>
                <span>- ₹{Number(order.discountAmount).toLocaleString('en-IN')}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Delivery Fee</span>
              <span className="font-medium text-slate-900">₹{Number(order.deliveryCharge).toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between">
              <span>GST (18% Included)</span>
              <span className="font-medium text-slate-900">₹{Number(order.taxAmount).toLocaleString('en-IN')}</span>
            </div>
            <div className="pt-3 border-t border-slate-200 flex justify-between text-base font-bold text-slate-900">
              <span>Total COD Collection</span>
              <span className="text-amber-700">₹{Number(order.totalAmount).toLocaleString('en-IN')}</span>
            </div>
          </div>
        </div>

        {/* Right: Customer & Delivery Snapshot */}
        <div className="space-y-6">
          {/* Fleet Driver Assignment Card */}
          <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Truck className="w-4 h-4 text-amber-600" />
                <span>Fleet Driver & Logistics</span>
              </h3>
              <button
                type="button"
                onClick={() => setDriverModalOpen(true)}
                className="text-xs text-amber-700 hover:text-amber-800 font-semibold cursor-pointer"
              >
                {order.deliveryAgentName ? 'Change Driver' : '+ Assign Driver'}
              </button>
            </div>

            {order.deliveryAgentName ? (
              <div className="p-3.5 bg-emerald-50/80 border border-emerald-200/80 rounded-xl space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                    <UserCheck className="w-3.5 h-3.5 text-emerald-700" />
                    {order.deliveryAgentName}
                  </span>
                  <span className="text-[10px] uppercase font-bold text-emerald-700 tracking-wider">
                    Assigned
                  </span>
                </div>
                {order.deliveryAgentPhone && (
                  <a
                    href={`tel:${order.deliveryAgentPhone}`}
                    className="text-xs text-emerald-800 font-mono font-medium hover:underline flex items-center gap-1 pt-1"
                  >
                    <Phone className="w-3 h-3 text-emerald-600" />
                    {order.deliveryAgentPhone}
                  </a>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-500 italic bg-slate-50 p-3 rounded-xl border border-slate-100">
                No delivery driver assigned yet. Assign a local staff driver before final dispatch.
              </p>
            )}
          </div>

          {/* Delivery OTP & Proof of Delivery (POD) Snapshot Card */}
          {(order.deliveryOtp || order.proofOfDeliveryImage || order.deliveryOtpVerifiedAt) && (
            <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4 text-emerald-600" />
                  <span>Delivery OTP & Proof (POD)</span>
                </h3>
                {order.deliveryOtpVerifiedAt ? (
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    OTP Verified
                  </span>
                ) : (
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                    Active Code
                  </span>
                )}
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    Customer Delivery PIN:
                  </span>
                  <span className="font-mono text-base font-black tracking-widest text-slate-900">
                    {order.deliveryOtp || '----'}
                  </span>
                </div>
                {order.deliveryOtpVerifiedAt && (
                  <p className="text-[10px] text-emerald-700 font-medium">
                    Verified at{' '}
                    {new Date(order.deliveryOtpVerifiedAt).toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                )}
              </div>

              {order.proofOfDeliveryImage && (
                <div className="space-y-1.5 pt-1">
                  <span className="text-[11px] font-bold text-slate-600 block uppercase tracking-wider">
                    Room Proof of Delivery Photo:
                  </span>
                  <div
                    onClick={() => setLightboxImage(order.proofOfDeliveryImage || null)}
                    className="relative rounded-xl overflow-hidden border border-slate-200 aspect-video max-h-36 bg-slate-100 cursor-pointer group hover:ring-2 hover:ring-emerald-500 transition-all shadow-2xs"
                  >
                    <img
                      src={order.proofOfDeliveryImage}
                      alt="Room Proof of Delivery"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                    <div className="absolute inset-0 bg-slate-950/20 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white">
                      <Maximize2 className="w-4 h-4" />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">
                Customer Information
              </h3>
              {order.fulfillmentType === 'STORE_PICKUP' ? (
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                  <Store className="w-3 h-3" /> Store Pickup
                </span>
              ) : (
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 flex items-center gap-1">
                  <Truck className="w-3 h-3" /> Local Delivery
                </span>
              )}
            </div>
            <div className="text-xs text-slate-700 space-y-1">
              <p className="font-bold text-slate-900 text-sm">{order.customerName}</p>
              <a
                href={`tel:${order.customerPhone}`}
                className="text-amber-700 font-semibold flex items-center gap-1.5 hover:underline py-1"
              >
                <Phone className="w-3.5 h-3.5 text-amber-600" />
                <span>{order.customerPhone}</span>
              </a>
              {order.customerEmail && <p className="text-slate-500">{order.customerEmail}</p>}
            </div>

            <div className="pt-3 border-t border-slate-100">
              <h4 className="text-[11px] font-bold text-slate-500 uppercase mb-1">Snapshot Address</h4>
              <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-200/60">
                <span className="font-semibold text-slate-900">{order.deliveryAddress.fullName}</span>
                <br />
                {order.deliveryAddress.addressLine1}
                {order.deliveryAddress.addressLine2 ? `, ${order.deliveryAddress.addressLine2}` : ''}
                <br />
                {order.deliveryAddress.landmark ? `Near: ${order.deliveryAddress.landmark}, ` : ''}
                {order.deliveryAddress.city}, {order.deliveryAddress.state} -{' '}
                <strong className="text-slate-900">{order.deliveryAddress.pincode}</strong>
              </p>
            </div>

            {(order.customerNote || order.cancelReason) && (() => {
              const parsed = parseOrderNotes(order.customerNote, order.cancelReason);
              return (
                <div className="pt-3 border-t border-slate-100 space-y-2.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Delivery Preferences & Service Details:
                  </span>
                  <div className="space-y-2 text-xs">
                    {parsed.preferredSlot && (
                      <div className="flex items-center gap-2 p-2.5 bg-amber-50/70 border border-amber-200/60 rounded-xl text-amber-900 font-medium">
                        <Clock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                        <span>Slot: {parsed.preferredSlot}</span>
                      </div>
                    )}
                    {parsed.freeAssembly && (
                      <div className="flex items-center gap-2 p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 font-bold">
                        <Wrench className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>Free Room Assembly Requested</span>
                      </div>
                    )}
                    {parsed.instructions && (
                      <div className="flex items-start gap-2 p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-700 font-medium">
                        <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-semibold text-slate-900">Client Instructions: </span>
                          <span>"{parsed.instructions}"</span>
                        </div>
                      </div>
                    )}
                    {parsed.returnReason && (
                      <div className="flex items-start gap-2 p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-900 font-medium">
                        <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold text-rose-950">Return Reason: </span>
                          <span>{parsed.returnReason}</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Audit History Timeline */}
          <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-3">
            <h3 className="text-sm font-bold text-slate-900 pb-2 border-b border-slate-100 flex items-center gap-1.5">
              <History className="w-4 h-4 text-amber-600" />
              <span>Status History</span>
            </h3>
            <div className="space-y-3 text-xs">
              {order.statusHistory?.map((h) => (
                <div key={h.id} className="border-l-2 border-amber-500 pl-3 space-y-0.5">
                  <p className="font-bold text-slate-900">
                    {h.previousStatus ? `${h.previousStatus} → ` : ''}
                    {h.newStatus}
                  </p>
                  <p className="text-[11px] text-slate-600">{h.reason || 'Status changed'}</p>
                  <p className="text-[10px] text-slate-400">
                    {new Date(h.createdAt).toLocaleString('en-IN')} by {h.changedBy || 'System'}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Printable Invoice Modal */}
      {invoiceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white text-slate-900 rounded-3xl max-w-2xl w-full p-8 space-y-6 shadow-2xl max-h-[90vh] overflow-y-auto border border-slate-200">
            <div ref={invoiceRef} className="p-4 bg-white space-y-6">
              {/* Invoice Header */}
              <div className="flex justify-between items-start pb-6 border-b border-slate-200">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-slate-900">GRAND LIVING</h2>
                  <p className="text-xs text-slate-500">Physical Furniture & Electronics Showroom</p>
                  <p className="text-xs text-slate-500">SCO 45-48, Sector 70, Mohali, Punjab - 160071</p>
                  <p className="text-xs text-slate-500">GSTIN: 03ABCDE1234F1Z5 • Phone: +91 98765 43210</p>
                </div>
                <div className="text-right">
                  <span className="px-3 py-1 bg-amber-100 text-amber-900 text-xs font-bold rounded-lg uppercase">
                    Tax Invoice
                  </span>
                  <p className="text-sm font-bold text-slate-900 mt-2">#{order.orderNumber}</p>
                  <p className="text-xs text-slate-500">Date: {new Date(order.createdAt).toLocaleDateString()}</p>
                </div>
              </div>

              {/* Bill To */}
              <div className="grid grid-cols-2 gap-6 text-xs">
                <div>
                  <p className="font-bold text-slate-500 uppercase mb-1">Delivered To:</p>
                  <p className="font-bold text-slate-900 text-sm">{order.deliveryAddress.fullName}</p>
                  <p className="text-slate-600">{order.deliveryAddress.phone}</p>
                  <p className="text-slate-600">{order.deliveryAddress.addressLine1}</p>
                  <p className="text-slate-600">
                    {order.deliveryAddress.city}, {order.deliveryAddress.state} -{' '}
                    {order.deliveryAddress.pincode}
                  </p>
                </div>
                <div>
                  <p className="font-bold text-slate-500 uppercase mb-1">Payment Details:</p>
                  <p className="text-slate-700">
                    Method:{' '}
                    <strong>
                      {order.paymentMethod === 'COD' ? 'Cash on Delivery (COD)' : order.paymentMethod}
                    </strong>
                  </p>
                  <p className="text-slate-700">
                    Status: <strong>{order.paymentStatus}</strong>
                  </p>
                </div>
              </div>

              {/* Items */}
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 uppercase text-[10px] text-slate-600 border-y border-slate-200">
                  <tr>
                    <th className="p-2.5">Item & SKU</th>
                    <th className="p-2.5 text-center">Qty</th>
                    <th className="p-2.5 text-right">Unit Price</th>
                    <th className="p-2.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {order.items.map((i) => (
                    <tr key={i.id}>
                      <td className="p-2.5">
                        <p className="font-bold text-slate-900">{i.productName}</p>
                        <p className="text-[10px] text-slate-500">
                          {i.variantName} (SKU: {i.sku})
                        </p>
                      </td>
                      <td className="p-2.5 text-center font-bold text-slate-900">{i.quantity}</td>
                      <td className="p-2.5 text-right text-slate-700">₹{Number(i.unitPrice).toLocaleString('en-IN')}</td>
                      <td className="p-2.5 text-right font-bold text-slate-900">
                        ₹{Number(i.totalPrice).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Totals */}
              <div className="pt-4 border-t border-slate-200 text-xs space-y-1.5 text-right">
                <p className="text-slate-600">
                  Subtotal: <strong className="text-slate-900">₹{Number(order.subtotal).toLocaleString('en-IN')}</strong>
                </p>
                {Number(order.discountAmount) > 0 && (
                  <p className="text-emerald-700">
                    Discount: <strong>-₹{Number(order.discountAmount).toLocaleString('en-IN')}</strong>
                  </p>
                )}
                <p className="text-slate-600">
                  Delivery: <strong className="text-slate-900">₹{Number(order.deliveryCharge).toLocaleString('en-IN')}</strong>
                </p>
                <p className="text-slate-600">
                  Tax (GST 18%): <strong className="text-slate-900">₹{Number(order.taxAmount).toLocaleString('en-IN')}</strong>
                </p>
                <p className="text-base font-bold text-slate-900 pt-2 border-t border-slate-200">
                  Total Amount Due: ₹{Number(order.totalAmount).toLocaleString('en-IN')}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
              <button
                onClick={() => setInvoiceModal(false)}
                className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold hover:bg-slate-200 transition-colors"
              >
                Close
              </button>
              <button
                onClick={handleDownloadPDF}
                disabled={isGeneratingPdf}
                className="px-4 py-2 bg-emerald-700 text-white rounded-xl text-xs font-bold hover:bg-emerald-800 transition-colors shadow-xs flex items-center gap-1.5 disabled:opacity-50"
              >
                {isGeneratingPdf ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>{isGeneratingPdf ? 'Downloading...' : 'Download PDF'}</span>
              </button>
              <button
                onClick={() => window.print()}
                className="px-4 py-2 bg-amber-600 text-white rounded-xl text-xs font-bold hover:bg-amber-700 transition-colors shadow-xs flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Dialog</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Driver Assignment Modal */}
      {driverModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !isSavingDriver && setDriverModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Assign fleet driver"
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl p-6 sm:p-7 max-w-md w-full shadow-2xl border border-zinc-200 space-y-5"
          >
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <h3 className="text-base font-semibold text-zinc-950 flex items-center gap-2">
                <Truck className="w-5 h-5 text-amber-600" />
                <span>Assign Fleet Driver</span>
              </h3>
              <button
                onClick={() => setDriverModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAssignDriver} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  Driver / Delivery Agent Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ramesh Singh"
                  value={driverName}
                  onChange={(e) => setDriverName(e.target.value)}
                  className="w-full text-sm px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-amber-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  Driver Phone Number
                </label>
                <input
                  type="tel"
                  required
                  placeholder="e.g. +91 98765 00000"
                  value={driverPhone}
                  onChange={(e) => setDriverPhone(e.target.value)}
                  className="w-full text-sm px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-amber-500 focus:bg-white font-mono"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setDriverModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingDriver}
                  className="px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                >
                  {isSavingDriver && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save Driver & Update</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delivery Confirmation & OTP / POD Modal */}
      {deliveryModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !isUpdating && setDeliveryModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirm order delivery"
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-md w-full border border-zinc-200 shadow-2xl p-6 space-y-5"
          >
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center font-bold">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-zinc-950">Confirm Order Delivery</h3>
                  <p className="text-[11px] text-zinc-500">Collect COD payment &amp; verify customer PIN</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDeliveryModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmDelivery} className="space-y-4">
              {/* COD Notice */}
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs space-y-1">
                <div className="flex items-center justify-between font-bold text-amber-950">
                  <span>Cash on Delivery to Collect:</span>
                  <span className="font-mono text-sm">₹{Number(order.totalAmount).toLocaleString('en-IN')}</span>
                </div>
                <p className="text-[10px] text-amber-800">
                  Ensure driver collected the exact cash amount before confirming completion.
                </p>
              </div>

              {/* 4-digit OTP input */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700">
                    4-Digit Delivery OTP / PIN
                  </label>
                  {order.deliveryOtp && (
                    <span className="text-[10px] font-mono px-2 py-0.5 bg-slate-100 text-slate-600 rounded-md font-semibold">
                      Hint: {order.deliveryOtp}
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  maxLength={4}
                  disabled={bypassOtp}
                  value={deliveryOtpInput}
                  onChange={(e) => setDeliveryOtpInput(e.target.value.replace(/\D/g, ''))}
                  placeholder={bypassOtp ? 'OTP Bypassed' : 'Enter 4-digit customer PIN'}
                  className="w-full text-center tracking-widest text-lg font-mono font-bold p-3 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:border-emerald-600 disabled:opacity-40 disabled:bg-slate-100"
                />
                <p className="text-[10px] text-slate-400">
                  PIN was emailed and displayed on customer's order tracking page.
                </p>
              </div>

              {/* POD Photo Upload */}
              <div className="space-y-2">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700">
                  Proof of Delivery (POD) Photo (Optional)
                </label>
                {podImage ? (
                  <div className="relative rounded-xl overflow-hidden border border-slate-200 aspect-video max-h-36 bg-slate-100">
                    <img src={podImage} alt="POD Room Snapshot" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setPodImage(null)}
                      className="absolute top-2 right-2 p-1 bg-slate-900/80 hover:bg-slate-900 text-white rounded-full transition-opacity cursor-pointer shadow-xs"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <label className="border-2 border-dashed border-slate-300 hover:border-slate-400 rounded-xl p-3.5 flex flex-col items-center justify-center gap-1.5 cursor-pointer bg-slate-50/60 hover:bg-slate-50 transition-colors">
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      disabled={isUploadingPod}
                      onChange={handlePodUpload}
                    />
                    <div className="w-7 h-7 rounded-full bg-white shadow-2xs flex items-center justify-center text-slate-600">
                      {isUploadingPod ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-900" />
                      ) : (
                        <Camera className="w-3.5 h-3.5 text-slate-700" />
                      )}
                    </div>
                    <span className="text-xs font-semibold text-slate-800">
                      {isUploadingPod ? 'Uploading snapshot...' : 'Snap or upload room/furniture photo'}
                    </span>
                  </label>
                )}
              </div>

              {/* Staff Bypass */}
              <div className="pt-2 border-t border-slate-200 space-y-2">
                <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={bypassOtp}
                    onChange={(e) => setBypassOtp(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Customer phone offline / Staff manual bypass</span>
                </label>

                {bypassOtp && (
                  <input
                    type="text"
                    required
                    placeholder="Reason for bypass (e.g. Phone battery drained, ID checked)"
                    value={bypassReason}
                    onChange={(e) => setBypassReason(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-amber-600"
                  />
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setDeliveryModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUpdating || isUploadingPod}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                >
                  {isUpdating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Confirm Delivery & Mark Paid</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Lightbox Preview Modal for Staff Inspection */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/80 backdrop-blur-sm cursor-pointer"
          onClick={() => setLightboxImage(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Proof of delivery photo"
            className="relative max-w-4xl max-h-[90vh] bg-zinc-900 rounded-2xl overflow-hidden p-2 shadow-2xl"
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
