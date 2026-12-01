import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api/client.js';
import { useAdminAuthStore } from '../../store/authStore.js';
import { Pagination, PaginationMeta, getSerialNumber } from '../../components/common/Pagination.js';
import { ErrorBanner } from '../../components/common/ErrorBanner.js';
import { SearchInput } from '../../components/common/SearchInput.js';
import { useEscapeKey } from '../../hooks/useEscapeKey.js';
import {
  Phone,
  Eye,
  ShoppingBag,
  MapPin,
  Calendar,
  CheckCircle2,
  Mail,
  X,
  ExternalLink,
  Trash2,
  AlertTriangle,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';

interface CustomerSummary {
  id: string;
  name: string;
  email: string | null;
  phone: string;
  status: string;
  createdAt: string;
  _count: { orders: number; reviews?: number };
}

interface Customer360Data extends CustomerSummary {
  addresses: any[];
  orders: any[];
}

export const CustomersPage: React.FC = () => {
  const { user } = useAdminAuthStore();
  const isAdmin = user?.role === 'ADMIN';

  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [pagination, setPagination] = useState<PaginationMeta>({
    total: 0,
    page: 1,
    limit: 20,
    totalPages: 1,
  });
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    name: string;
    phone?: string;
    email?: string | null;
    orderCount?: number;
  } | null>(null);

  // 360 Modal State
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [customerDetail, setCustomerDetail] = useState<Customer360Data | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  useEscapeKey(Boolean(selectedCustomerId), () => closeCustomer360());
  useEscapeKey(Boolean(deleteTarget) && !deletingId, () => setDeleteTarget(null));

  useEffect(() => {
    fetchCustomers(search, 1);
  }, []);

  async function fetchCustomers(searchQuery = '', page = 1, limit = pagination.limit) {
    setIsLoading(true);
    setLoadError(null);
    try {
      const params: Record<string, any> = { page, limit };
      if (searchQuery) params.search = searchQuery;

      const response = await api.get('/customers', { params });
      setCustomers(response.data?.data || []);
      if (response.data?.pagination) {
        setPagination(response.data.pagination);
      } else {
        setPagination((prev) => ({ ...prev, page, limit }));
      }
    } catch (err: any) {
      console.error('Failed to load customers:', err);
      setLoadError(err.response?.data?.error?.message || 'Failed to load customer accounts');
    } finally {
      setIsLoading(false);
    }
  }

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchCustomers(search, 1);
  };

  const openCustomer360 = async (id: string) => {
    setSelectedCustomerId(id);
    setLoadingDetail(true);
    setDetailError(null);
    try {
      const response = await api.get(`/customers/${id}`);
      setCustomerDetail(response.data?.data);
    } catch (err: any) {
      console.error('Failed to load customer 360 profile:', err);
      setDetailError(err.response?.data?.error?.message || 'Could not load customer profile details');
    } finally {
      setLoadingDetail(false);
    }
  };

  const closeCustomer360 = () => {
    setSelectedCustomerId(null);
    setCustomerDetail(null);
    setDetailError(null);
  };

  const confirmDeleteCustomer = async () => {
    if (!deleteTarget) return;
    const { id } = deleteTarget;

    setDeletingId(id);
    try {
      await api.delete(`/customers/${id}`);
      setCustomers((prev) => prev.filter((item) => item.id !== id));
      if (selectedCustomerId === id) {
        closeCustomer360();
      }
      setDeleteTarget(null);
      toast.success('Customer deleted successfully');
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Failed to delete customer');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-zinc-950 tracking-tight">
            Customer CRM &amp; 360° Profiles
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Browse registered customer accounts, address books, and order histories
          </p>
        </div>
      </div>

      {loadError && (
        <ErrorBanner
          title="Could not load customers"
          message={loadError}
          onRetry={() => fetchCustomers(search, pagination.page)}
          isRetrying={isLoading}
        />
      )}

      {/* Unified Customers Card */}
      <div className="bg-white rounded-xl border border-zinc-200 overflow-hidden">
        <div className="p-4 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <form onSubmit={handleSearch} className="flex-1 max-w-md">
            <SearchInput
              value={search}
              onChange={(val) => {
                setSearch(val);
                if (val === '') fetchCustomers('', 1);
              }}
              placeholder="Search by customer name, phone number, or email..."
            />
          </form>

          <div className="flex items-center gap-2.5 text-xs text-zinc-500 tabular-nums">
            <span>
              <strong className="text-zinc-900">{customers.length}</strong> accounts listed
            </span>
            {search && (
              <span className="text-amber-800 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200 font-medium">
                "{search}"
              </span>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-zinc-700">
            <thead className="bg-zinc-50/90 border-b border-zinc-200 uppercase font-semibold text-[10px] tracking-wider text-zinc-500">
              <tr>
                <th className="py-3 px-4 w-12">#</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Phone</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Orders</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Joined</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 font-medium">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-zinc-400">
                    <div className="inline-block w-6 h-6 border-2 border-zinc-900 border-t-amber-500 rounded-full animate-spin mb-2" />
                    <p className="text-xs font-medium text-zinc-500">Loading customer accounts...</p>
                  </td>
                </tr>
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-zinc-400">
                    <p className="text-sm font-semibold text-zinc-700 mb-1">No customers found</p>
                    <p className="text-xs text-zinc-400">Try searching with a different name or phone number.</p>
                  </td>
                </tr>
              ) : (
                customers.map((c, idx) => {
                  const initials = c.name
                    ? c.name
                        .split(' ')
                        .map((n) => n[0])
                        .slice(0, 2)
                        .join('')
                        .toUpperCase()
                    : 'U';
                  return (
                    <tr key={c.id} className="hover:bg-zinc-50/80 transition-colors group">
                      <td className="py-3.5 px-4 font-mono tabular-nums text-zinc-400">
                        {getSerialNumber(pagination.page, pagination.limit, idx)}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-zinc-900 text-amber-400 font-semibold text-[11px] flex items-center justify-center shrink-0">
                            {initials}
                          </div>
                          <div>
                            <p className="font-semibold text-zinc-950">{c.name}</p>
                            <span className="text-[10px] text-zinc-400 font-mono">
                              {c.id.slice(0, 8)}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <a
                          href={`tel:${c.phone}`}
                          className="text-zinc-700 hover:text-amber-700 font-mono font-medium inline-flex items-center gap-1.5"
                        >
                          <Phone className="w-3 h-3 text-amber-600" />
                          <span>{c.phone}</span>
                        </a>
                      </td>

                      <td className="py-3.5 px-4">
                        {c.email ? (
                          <div className="flex items-center gap-1.5 text-zinc-600">
                            <Mail className="w-3.5 h-3.5 text-zinc-400" />
                            <span>{c.email}</span>
                          </div>
                        ) : (
                          <span className="text-zinc-300 font-normal italic">Not set</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-zinc-100 text-zinc-800 rounded-md font-semibold text-xs border border-zinc-200 tabular-nums">
                          <ShoppingBag className="w-3 h-3 text-zinc-500" />
                          <span>{c._count?.orders || 0}</span>
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                            c.status === 'ACTIVE'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : c.status === 'SUSPENDED' || c.status === 'BLOCKED'
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-zinc-100 text-zinc-600 border-zinc-200'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              c.status === 'ACTIVE'
                                ? 'bg-emerald-500'
                                : c.status === 'SUSPENDED' || c.status === 'BLOCKED'
                                  ? 'bg-rose-500'
                                  : 'bg-zinc-400'
                            }`}
                          />
                          <span className="capitalize">{c.status.toLowerCase()}</span>
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-zinc-500 tabular-nums">
                        {new Date(c.createdAt).toLocaleDateString('en-IN', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openCustomer360(c.id)}
                            className="px-3 py-1.5 bg-white hover:bg-zinc-900 text-zinc-700 hover:text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border border-zinc-200 hover:border-zinc-900 transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>360°</span>
                          </button>
                          {isAdmin && (
                            <button
                              type="button"
                              disabled={deletingId === c.id}
                              onClick={() =>
                                setDeleteTarget({
                                  id: c.id,
                                  name: c.name,
                                  phone: c.phone,
                                  email: c.email,
                                  orderCount: c._count?.orders || 0,
                                })
                              }
                              className="p-1.5 bg-white hover:bg-rose-50 text-zinc-400 hover:text-rose-600 rounded-lg border border-zinc-200 hover:border-rose-200 transition-colors disabled:opacity-50 cursor-pointer"
                              title="Delete customer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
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
          onPageChange={(nextPage) => fetchCustomers(search, nextPage)}
          onPageSizeChange={(nextSize) => fetchCustomers(search, 1, nextSize)}
          itemLabel="customers"
        />
      </div>

      {/* Customer 360° Modal */}
      {selectedCustomerId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
          onClick={closeCustomer360}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Customer 360 profile"
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-3xl w-full p-6 sm:p-8 space-y-6 border border-slate-200 shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            {loadingDetail ? (
              <div className="py-16 text-center text-slate-400 space-y-2 animate-pulse">
                <div className="w-12 h-12 bg-slate-200 rounded-full mx-auto" />
                <p className="text-xs font-semibold">Loading Customer 360° Overview...</p>
              </div>
            ) : detailError || !customerDetail ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-base text-slate-900">Customer 360° Profile</h3>
                  <button
                    type="button"
                    onClick={closeCustomer360}
                    aria-label="Close modal"
                    className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <ErrorBanner
                  title="Profile load failed"
                  message={detailError || 'Customer profile could not be loaded.'}
                  onRetry={() => openCustomer360(selectedCustomerId)}
                />
              </div>
            ) : (
              <>
                {/* Modal Header */}
                <div className="flex items-start justify-between pb-4 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-900 font-bold text-lg flex items-center justify-center font-serif border border-amber-200">
                      {customerDetail.name ? customerDetail.name[0].toUpperCase() : 'C'}
                    </div>
                    <div>
                      <h3 className="font-bold text-lg text-slate-900">{customerDetail.name}</h3>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-0.5">
                        <span className="flex items-center gap-1">
                          <Phone className="w-3.5 h-3.5 text-amber-600" />
                          {customerDetail.phone}
                        </span>
                        {customerDetail.email && (
                          <span className="flex items-center gap-1">
                            <Mail className="w-3.5 h-3.5 text-slate-400" />
                            {customerDetail.email}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {isAdmin && (
                      <button
                        type="button"
                        disabled={deletingId === customerDetail.id}
                        onClick={() =>
                          setDeleteTarget({
                            id: customerDetail.id,
                            name: customerDetail.name,
                            phone: customerDetail.phone,
                            email: customerDetail.email,
                            orderCount: customerDetail.orders?.length || 0,
                          })
                        }
                        className="px-3 py-1.5 bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete Customer</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={closeCustomer360}
                      className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                {/* Lifetime Metrics */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/70 space-y-1">
                    <span className="text-[10px] font-bold uppercase text-slate-500">Total Orders</span>
                    <p className="text-xl font-bold text-slate-900 font-serif">
                      {customerDetail.orders?.length || 0}
                    </p>
                  </div>
                  <div className="p-4 bg-amber-50/60 rounded-2xl border border-amber-200/60 space-y-1">
                    <span className="text-[10px] font-bold uppercase text-amber-800">Lifetime Spent</span>
                    <p className="text-xl font-bold text-amber-900 font-serif">
                      ₹
                      {customerDetail.orders
                        ?.filter((o: any) => o.status !== 'CANCELLED' && o.status !== 'RETURNED')
                        .reduce((acc: number, o: any) => acc + Number(o.totalAmount || 0), 0)
                        .toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/70 space-y-1">
                    <span className="text-[10px] font-bold uppercase text-slate-500">Saved Addresses</span>
                    <p className="text-xl font-bold text-slate-900 font-serif">
                      {customerDetail.addresses?.length || 0}
                    </p>
                  </div>
                </div>

                {/* Saved Delivery Destinations */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase text-slate-700 tracking-wider flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-amber-600" />
                    <span>Saved Delivery Destinations</span>
                  </h4>
                  {customerDetail.addresses && customerDetail.addresses.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      {customerDetail.addresses.map((addr: any) => (
                        <div
                          key={addr.id}
                          className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-900">{addr.fullName}</span>
                            {addr.isDefault && (
                              <span className="px-1.5 py-0.5 bg-amber-100 text-amber-900 text-[9px] font-bold rounded">
                                Default
                              </span>
                            )}
                          </div>
                          <p className="text-slate-600 text-[11px] font-mono">{addr.phone}</p>
                          <p className="text-slate-700 text-[11px]">
                            {addr.addressLine1}
                            {addr.addressLine2 ? `, ${addr.addressLine2}` : ''}
                            <br />
                            {addr.city}, {addr.state} - <strong>{addr.pincode}</strong>
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 italic">No saved addresses on record.</p>
                  )}
                </div>

                {/* Order History */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase text-slate-700 tracking-wider flex items-center gap-1.5">
                    <ShoppingBag className="w-3.5 h-3.5 text-amber-600" />
                    <span>Recent Order History</span>
                  </h4>
                  {customerDetail.orders && customerDetail.orders.length > 0 ? (
                    <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100 text-xs">
                      {customerDetail.orders.map((o: any) => (
                        <div key={o.id} className="p-3.5 flex items-center justify-between hover:bg-slate-50/70 transition-colors">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                              <span className="font-bold font-mono text-slate-900">#{o.orderNumber}</span>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-100 text-slate-700">
                                {o.status}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500">
                              {new Date(o.createdAt).toLocaleDateString('en-IN', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                              })}{' '}
                              • {o.items?.length || 0} items
                            </p>
                          </div>

                          <div className="flex items-center gap-4">
                            <span className="font-bold text-slate-900">
                              ₹{Number(o.totalAmount).toLocaleString('en-IN')}
                            </span>
                            <Link
                              to={`/orders/${o.orderNumber}`}
                              className="p-1.5 text-amber-700 hover:text-amber-900 hover:bg-amber-50 rounded-lg transition-colors"
                              title="Inspect Order Details"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </Link>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 italic">No orders placed yet.</p>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Styled Delete Customer Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs"
          onClick={() => {
            if (!deletingId) setDeleteTarget(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-customer-title"
            className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 border border-slate-200 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 id="delete-customer-title" className="text-base font-bold text-slate-900">
                  Delete Customer Account?
                </h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  This action cannot be undone. You are about to permanently remove this customer account.
                </p>
              </div>
              <button
                type="button"
                disabled={Boolean(deletingId)}
                onClick={() => setDeleteTarget(null)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg disabled:opacity-40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1 text-xs">
              <div className="font-bold text-slate-900 truncate">{deleteTarget.name}</div>
              <div className="text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px]">
                {deleteTarget.phone && <span>{deleteTarget.phone}</span>}
                {deleteTarget.email && <span>{deleteTarget.email}</span>}
                {typeof deleteTarget.orderCount === 'number' && (
                  <span className="font-semibold text-amber-700">
                    {deleteTarget.orderCount} {deleteTarget.orderCount === 1 ? 'order' : 'orders'}
                  </span>
                )}
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-rose-50/70 border border-rose-200/70 text-[11px] text-rose-900 leading-relaxed space-y-1">
              <p className="font-semibold">What will happen:</p>
              <p>
                • Account login, saved addresses, active cart, sessions, and product reviews will be permanently deleted.
              </p>
              <p>
                • Historical order records will remain in the system without a linked customer account.
              </p>
            </div>

            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                disabled={Boolean(deletingId)}
                onClick={() => setDeleteTarget(null)}
                className="flex-1 py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={Boolean(deletingId)}
                onClick={confirmDeleteCustomer}
                className="flex-1 py-2.5 px-4 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 shadow-xs transition-colors disabled:opacity-60"
              >
                {deletingId ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Customer</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
