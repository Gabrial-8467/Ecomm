import React, { useEffect, useState } from 'react';
import { api } from '../../services/api/client.js';
import { Coupon } from '../../types/index.js';
import { useAdminAuthStore } from '../../store/authStore.js';
import { Pagination, paginateItems } from '../../components/common/Pagination.js';
import { ConfirmDialog } from '../../components/common/ConfirmDialog.js';
import { ErrorBanner } from '../../components/common/ErrorBanner.js';
import { TicketPercent, Plus, Trash2, Edit2 } from 'lucide-react';
import { toast } from 'sonner';

export const CouponsPage: React.FC = () => {
  const { user } = useAdminAuthStore();
  const isAdmin = user?.role === 'ADMIN';
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(9);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; code: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Form State
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState<'PERCENTAGE' | 'FIXED'>('PERCENTAGE');
  const [discountValue, setDiscountValue] = useState(10);
  const [minimumOrder, setMinimumOrder] = useState(1000);
  const [maximumDiscount, setMaximumDiscount] = useState<number | undefined>(1500);
  const [usageLimit, setUsageLimit] = useState<number | undefined>(100);
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    fetchCoupons();
  }, []);

  async function fetchCoupons() {
    setIsLoading(true);
    setLoadError(null);
    try {
      const response = await api.get('/coupons');
      setCoupons(response.data?.data || []);
    } catch (err: any) {
      console.error('Failed to load coupons:', err);
      setLoadError(err.response?.data?.error?.message || 'Failed to load promo coupons');
    } finally {
      setIsLoading(false);
    }
  }

  const resetForm = () => {
    setIsFormOpen(false);
    setEditingId(null);
    setCode('');
    setDescription('');
    setDiscountType('PERCENTAGE');
    setDiscountValue(10);
    setMinimumOrder(1000);
    setMaximumDiscount(1500);
    setUsageLimit(100);
    setIsActive(true);
  };

  const openCreateForm = () => {
    setEditingId(null);
    setCode('');
    setDescription('');
    setDiscountType('PERCENTAGE');
    setDiscountValue(10);
    setMinimumOrder(1000);
    setMaximumDiscount(1500);
    setUsageLimit(100);
    setIsActive(true);
    setIsFormOpen(true);
  };

  const openEditForm = (coupon: Coupon) => {
    setEditingId(coupon.id);
    setCode(coupon.code);
    setDescription(coupon.description || '');
    setDiscountType(coupon.discountType);
    setDiscountValue(Number(coupon.discountValue));
    setMinimumOrder(Number(coupon.minimumOrder));
    setMaximumDiscount(coupon.maximumDiscount != null ? Number(coupon.maximumDiscount) : undefined);
    setUsageLimit(coupon.usageLimit != null ? Number(coupon.usageLimit) : undefined);
    setIsActive(coupon.isActive);
    setIsFormOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) {
        await api.put(`/coupons/${editingId}`, {
          code: code.trim().toUpperCase(),
          description: description.trim() || null,
          discountType,
          discountValue: Number(discountValue),
          minimumOrder: Number(minimumOrder),
          maximumDiscount: maximumDiscount !== undefined ? Number(maximumDiscount) : null,
          usageLimit: usageLimit !== undefined ? Number(usageLimit) : null,
          isActive,
        });
        toast.success('Coupon updated successfully');
      } else {
        await api.post('/coupons', {
          code: code.trim().toUpperCase(),
          description: description.trim(),
          discountType,
          discountValue: Number(discountValue),
          minimumOrder: Number(minimumOrder),
          maximumDiscount: maximumDiscount ? Number(maximumDiscount) : undefined,
          usageLimit: usageLimit ? Number(usageLimit) : undefined,
          isActive,
        });
        toast.success('Coupon created successfully');
      }

      resetForm();
      fetchCoupons();
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || `Failed to ${editingId ? 'update' : 'create'} coupon`);
    }
  };

  const handleDelete = (id: string, couponCode: string) => {
    setDeleteTarget({ id, code: couponCode });
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await api.delete(`/coupons/${deleteTarget.id}`);
      toast.success('Coupon removed');
      setDeleteTarget(null);
      fetchCoupons();
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Failed to delete coupon');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-zinc-950 tracking-tight">
            Coupons &amp; Promos
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Create percentage or flat discount promo codes for showroom campaigns
          </p>
        </div>

        {isAdmin && !isFormOpen && (
          <button
            type="button"
            onClick={openCreateForm}
            className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 w-fit cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-amber-400" />
            <span>Create Promo Coupon</span>
          </button>
        )}
      </div>

      {loadError && (
        <ErrorBanner
          title="Could not load coupons"
          message={loadError}
          onRetry={fetchCoupons}
          isRetrying={isLoading}
        />
      )}

      {isFormOpen && (
        <form onSubmit={handleSubmit} className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">
              {editingId ? `Edit Promo Code (${code})` : 'New Promo Code'}
            </h2>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
              />
              <span>Active</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Coupon Code
              </label>
              <input
                type="text"
                required
                placeholder="e.g. FESTIVAL15"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                className="w-full text-xs px-3.5 py-2.5 bg-slate-50 border border-slate-300 text-slate-900 rounded-xl focus:outline-none focus:border-amber-600 focus:bg-white font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Discount Type
              </label>
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as any)}
                className="w-full text-xs px-3.5 py-2.5 bg-slate-50 border border-slate-300 text-slate-900 rounded-xl focus:outline-none focus:border-amber-600 focus:bg-white"
              >
                <option value="PERCENTAGE">Percentage (%)</option>
                <option value="FIXED">Flat Discount (₹)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Discount Value
              </label>
              <input
                type="number"
                required
                min={1}
                value={discountValue}
                onChange={(e) => setDiscountValue(Number(e.target.value))}
                className="w-full text-xs px-3.5 py-2.5 bg-slate-50 border border-slate-300 text-slate-900 rounded-xl focus:outline-none focus:border-amber-600 focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
              Description (Customer Facing)
            </label>
            <input
              type="text"
              placeholder="e.g. 15% off on your living room furniture order"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full text-xs px-3.5 py-2.5 bg-slate-50 border border-slate-300 text-slate-900 rounded-xl focus:outline-none focus:border-amber-600 focus:bg-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Min Cart Value (₹)
              </label>
              <input
                type="number"
                min={0}
                value={minimumOrder}
                onChange={(e) => setMinimumOrder(Number(e.target.value))}
                className="w-full text-xs px-3.5 py-2.5 bg-slate-50 border border-slate-300 text-slate-900 rounded-xl focus:outline-none focus:border-amber-600 focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Max Cap Discount (₹)
              </label>
              <input
                type="number"
                placeholder="Optional"
                value={maximumDiscount || ''}
                onChange={(e) => setMaximumDiscount(e.target.value ? Number(e.target.value) : undefined)}
                className="w-full text-xs px-3.5 py-2.5 bg-slate-50 border border-slate-300 text-slate-900 rounded-xl focus:outline-none focus:border-amber-600 focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Usage Limit
              </label>
              <input
                type="number"
                min={1}
                placeholder="Unlimited"
                value={usageLimit ?? ''}
                onChange={(e) => setUsageLimit(e.target.value ? Number(e.target.value) : undefined)}
                className="w-full text-xs px-3.5 py-2.5 bg-slate-50 border border-slate-300 text-slate-900 rounded-xl focus:outline-none focus:border-amber-600 focus:bg-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-colors shadow-xs"
            >
              {editingId ? 'Update Coupon' : 'Save Coupon'}
            </button>
          </div>
        </form>
      )}

      {/* Coupons Subheader */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <h2 className="text-sm font-bold text-slate-800">Active Promotional Coupons</h2>
          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
            {coupons.length} {coupons.length === 1 ? 'coupon' : 'coupons'}
          </span>
        </div>
      </div>

      {/* Coupons Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {coupons.length === 0 ? (
          <div className="col-span-full bg-white border border-zinc-200 rounded-xl p-12 text-center text-zinc-400">
            <TicketPercent className="w-8 h-8 text-zinc-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-zinc-700">No active coupons</p>
            <p className="text-xs text-zinc-400 mt-1">
              Create a promotional code to attract showroom customers.
            </p>
          </div>
        ) : (
          paginateItems(coupons, page, pageSize).pagedItems.map((coupon) => (
            <div
              key={coupon.id}
              className="bg-white border border-zinc-200 rounded-xl overflow-hidden hover:border-zinc-300 transition-colors group flex flex-col justify-between"
            >
              <div className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-lg bg-zinc-900 text-amber-400 flex items-center justify-center shrink-0">
                      <TicketPercent className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-slate-900 text-base tracking-wide group-hover:text-amber-800 transition-colors">
                          {coupon.code}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            coupon.isActive
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-slate-100 text-slate-500 border border-slate-200'
                          }`}
                        >
                          {coupon.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                        {coupon.description || 'Promotional coupon code'}
                      </p>
                    </div>
                  </div>
                  {isAdmin && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditForm(coupon)}
                        className="p-1.5 text-slate-400 hover:text-amber-700 hover:bg-amber-50 rounded-lg transition-colors border border-transparent hover:border-amber-200 shadow-2xs"
                        title="Edit Coupon"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(coupon.id, coupon.code)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors border border-transparent hover:border-rose-200 shadow-2xs"
                        title="Delete Coupon"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-dashed border-slate-200 flex items-center justify-between">
                  <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-50 text-amber-900 border border-amber-200">
                    {coupon.discountType === 'PERCENTAGE'
                      ? `${Number(coupon.discountValue)}% OFF`
                      : `₹${Number(coupon.discountValue)} OFF`}
                    {coupon.maximumDiscount && ` (up to ₹${Number(coupon.maximumDiscount)})`}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-600">
                    Min ₹{Number(coupon.minimumOrder).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-zinc-100 flex items-center justify-between text-[11px] font-medium text-zinc-500 bg-zinc-50/80 px-5 py-3 tabular-nums">
                <span>Usage Redemptions:</span>
                <span className="font-semibold text-zinc-900 font-mono">
                  {coupon.usedCount} / {coupon.usageLimit ? coupon.usageLimit : '∞ Unlimited'}
                </span>
              </div>
            </div>
          ))
        )}
      </div>

      {(() => {
        const { totalItems, totalPages, safePage } = paginateItems(coupons, page, pageSize);
        return (
          <Pagination
            variant="card"
            page={safePage}
            totalPages={totalPages}
            totalItems={totalItems}
            pageSize={pageSize}
            pageSizeOptions={[9, 18, 36, 72]}
            isLoading={isLoading}
            onPageChange={setPage}
            onPageSizeChange={(nextSize) => {
              setPageSize(nextSize);
              setPage(1);
            }}
            itemLabel="coupons"
          />
        );
      })()}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Promo Coupon?"
        description="Customers will no longer be able to apply this coupon code at checkout."
        targetLabel={deleteTarget?.code}
        confirmLabel="Delete Coupon"
        isConfirming={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
