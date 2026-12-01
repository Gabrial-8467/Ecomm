import React, { useEffect, useState } from 'react';
import { api } from '../../services/api/client.js';
import { Pagination, PaginationMeta } from '../../components/common/Pagination.js';
import { ConfirmDialog } from '../../components/common/ConfirmDialog.js';
import { ErrorBanner } from '../../components/common/ErrorBanner.js';
import { SearchInput } from '../../components/common/SearchInput.js';
import { Star, CheckCircle2, EyeOff, Trash2, Loader2, MessageSquare } from 'lucide-react';
import { toast } from 'sonner';

interface AdminReview {
  id: string;
  rating: number;
  comment: string | null;
  isApproved: boolean;
  createdAt: string;
  user: {
    id: string;
    name: string;
    email: string | null;
  };
  product: {
    id: string;
    name: string;
    slug: string;
  };
}

export const ReviewsPage: React.FC = () => {
  const [reviews, setReviews] = useState<AdminReview[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({ total: 0, page: 1, limit: 20, totalPages: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved'>('all');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminReview | null>(null);

  const loadReviews = async (page = 1, limit = pagination.limit) => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const res = await api.get('/reviews', { params: { page, limit } });
      setReviews(res.data?.data || []);
      if (res.data?.pagination) {
        setPagination(res.data.pagination);
      } else {
        setPagination((prev) => ({ ...prev, page, limit }));
      }
    } catch (err: any) {
      console.error('Failed to load reviews:', err);
      setLoadError(err.response?.data?.error?.message || 'Failed to load customer reviews');
      toast.error('Failed to load customer reviews');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadReviews(1);
  }, []);

  const handleToggleApproval = async (review: AdminReview) => {
    setBusyId(review.id);
    try {
      const nextState = !review.isApproved;
      await api.patch(`/reviews/${review.id}/approval`, { isApproved: nextState });
      setReviews((prev) =>
        prev.map((item) => (item.id === review.id ? { ...item, isApproved: nextState } : item))
      );
      toast.success(nextState ? 'Review approved and visible on storefront' : 'Review hidden from storefront');
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Failed to update review status');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = (review: AdminReview) => {
    setDeleteTarget(review);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;

    setBusyId(deleteTarget.id);
    try {
      await api.delete(`/reviews/${deleteTarget.id}`);
      setReviews((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setPagination((prev) => ({ ...prev, total: Math.max(0, prev.total - 1) }));
      setDeleteTarget(null);
      toast.success('Review deleted');
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Failed to delete review');
    } finally {
      setBusyId(null);
    }
  };

  const filteredReviews = reviews.filter((review) => {
    if (statusFilter === 'pending' && review.isApproved) return false;
    if (statusFilter === 'approved' && !review.isApproved) return false;
    if (!search.trim()) return true;

    const q = search.trim().toLowerCase();
    return (
      review.product.name.toLowerCase().includes(q) ||
      review.user.name.toLowerCase().includes(q) ||
      (review.user.email || '').toLowerCase().includes(q) ||
      (review.comment || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-zinc-950 tracking-tight">
            Customer Reviews Moderation
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Approve, hide, or remove verified customer product reviews ({pagination.total} total)
          </p>
        </div>
      </div>

      {loadError && (
        <ErrorBanner
          title="Could not load customer reviews"
          message={loadError}
          onRetry={() => loadReviews(pagination.page)}
          isRetrying={isLoading}
        />
      )}

      {/* Unified Moderation Card */}
      <div className="bg-white rounded-xl border border-zinc-200 overflow-hidden">
        <div className="p-4 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1 bg-zinc-100 p-1 rounded-lg border border-zinc-200/70 w-fit">
            {(['all', 'pending', 'approved'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize transition-colors cursor-pointer ${
                  statusFilter === tab
                    ? 'bg-white text-zinc-950 font-semibold shadow-2xs'
                    : 'text-zinc-600 hover:text-zinc-950'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Filter by product, customer, or text..."
            className="w-full sm:w-72"
          />
        </div>

        {isLoading ? (
          <div className="py-16 flex items-center justify-center text-zinc-500 text-xs gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-zinc-900" />
            <span>Loading reviews...</span>
          </div>
        ) : filteredReviews.length === 0 ? (
          <div className="py-16 text-center text-zinc-500 space-y-2">
            <MessageSquare className="w-8 h-8 text-zinc-300 mx-auto" />
            <p className="text-sm font-semibold text-zinc-700">No reviews match this view</p>
            <p className="text-xs text-zinc-400">Try switching status tabs or clearing your filter.</p>
          </div>
        ) : (
          <div className="divide-y divide-zinc-100">
            {filteredReviews.map((review) => {
              const isBusy = busyId === review.id;
              return (
                <div
                  key={review.id}
                  className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-zinc-50/70 transition-colors"
                >
                  <div className="space-y-1.5 max-w-3xl">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-sm font-semibold text-zinc-950">{review.product.name}</span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          review.isApproved
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {review.isApproved ? 'Approved' : 'Pending'}
                      </span>
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`w-3.5 h-3.5 ${
                              star <= review.rating ? 'fill-amber-500 text-amber-500' : 'text-zinc-200'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    <p className="text-xs text-zinc-700 leading-relaxed">
                      {review.comment || <span className="italic text-zinc-400">No written comment</span>}
                    </p>

                    <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-zinc-500">
                      <span className="font-semibold text-zinc-700">{review.user.name}</span>
                      {review.user.email && <span>{review.user.email}</span>}
                      <span>•</span>
                      <span className="tabular-nums">{new Date(review.createdAt).toLocaleString()}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleToggleApproval(review)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors disabled:opacity-50 cursor-pointer ${
                        review.isApproved
                          ? 'bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-100'
                          : 'bg-zinc-900 border-zinc-900 text-white hover:bg-zinc-800'
                      }`}
                    >
                      {review.isApproved ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>Hide</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Approve</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDelete(review)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-zinc-200 text-rose-600 hover:bg-rose-50 hover:border-rose-200 transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <Pagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          totalItems={pagination.total}
          pageSize={pagination.limit}
          isLoading={isLoading}
          onPageChange={(nextPage) => loadReviews(nextPage)}
          onPageSizeChange={(nextSize) => loadReviews(1, nextSize)}
          itemLabel="reviews"
        />
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Customer Review?"
        description="This review will be permanently removed from the product page and moderation queue."
        targetLabel={
          deleteTarget ? `${deleteTarget.user.name} — "${deleteTarget.product.name}"` : undefined
        }
        confirmLabel="Delete Review"
        isConfirming={Boolean(deleteTarget && busyId === deleteTarget.id)}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
