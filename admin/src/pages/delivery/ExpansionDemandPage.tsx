import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api/client.js';
import { DeliveryZone } from '../../types/index.js';
import { useAdminAuthStore } from '../../store/authStore.js';
import {
  Pagination,
  PaginationMeta,
  getSerialNumber,
} from '../../components/common/Pagination.js';
import { ConfirmDialog } from '../../components/common/ConfirmDialog.js';
import { ErrorBanner } from '../../components/common/ErrorBanner.js';
import { SearchInput } from '../../components/common/SearchInput.js';
import { useEscapeKey } from '../../hooks/useEscapeKey.js';
import { ZoneFormDrawer, ZoneFormInitialValues } from './ZoneFormDrawer.js';
import {
  Plus,
  Trash2,
  TrendingUp,
  X,
  Truck,
  RefreshCw,
  Search,
  ShoppingCart,
  ArrowUpRight,
} from 'lucide-react';
import { toast } from 'sonner';

interface UnserviceablePincodeDemand {
  id: string;
  pincode: string;
  city: string | null;
  state: string | null;
  requestCount: number;
  checkCount: number;
  checkoutCount: number;
  lastRequestedAt: string;
}

export const ExpansionDemandPage: React.FC = () => {
  const { user } = useAdminAuthStore();
  const isAdmin = user?.role === 'ADMIN';

  const [zones, setZones] = useState<DeliveryZone[]>([]);
  const [zonesLoading, setZonesLoading] = useState(true);

  const [demands, setDemands] = useState<UnserviceablePincodeDemand[]>([]);
  const [demandsLoading, setDemandsLoading] = useState(true);
  const [demandsError, setDemandsError] = useState<string | null>(null);
  const [demandSearch, setDemandSearch] = useState('');
  const [demandPagination, setDemandPagination] = useState<PaginationMeta>({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
  });

  // Assign / Create Zone State
  const [assignModalDemand, setAssignModalDemand] = useState<UnserviceablePincodeDemand | null>(null);
  const [selectedZoneId, setSelectedZoneId] = useState('');
  const [isAssigning, setIsAssigning] = useState(false);

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [drawerInitialValues, setDrawerInitialValues] = useState<ZoneFormInitialValues | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<{ id: string; pincode: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEscapeKey(Boolean(assignModalDemand) && !isAssigning, () => setAssignModalDemand(null));

  useEffect(() => {
    fetchZones();
    fetchDemands(1);
  }, []);

  async function fetchZones() {
    setZonesLoading(true);
    try {
      const response = await api.get('/delivery/zones?includeInactive=true');
      setZones(response.data?.data || []);
    } catch (err) {
      console.error('Failed to load delivery zones:', err);
    } finally {
      setZonesLoading(false);
    }
  }

  async function fetchDemands(targetPage = 1, limit = demandPagination.limit, searchOverride?: string) {
    setDemandsLoading(true);
    setDemandsError(null);
    try {
      const effectiveSearch = searchOverride !== undefined ? searchOverride : demandSearch;
      const params: Record<string, any> = { page: targetPage, limit };
      if (effectiveSearch.trim()) params.search = effectiveSearch.trim();

      const response = await api.get('/delivery/unserviceable-pincodes', { params });
      setDemands(response.data?.data || []);
      if (response.data?.pagination) {
        setDemandPagination(response.data.pagination);
      } else {
        setDemandPagination((prev) => ({ ...prev, page: targetPage, limit }));
      }
    } catch (err: any) {
      console.error('Failed to load unserviceable pincode demands:', err);
      setDemandsError(err.response?.data?.error?.message || 'Failed to load expansion demand list');
    } finally {
      setDemandsLoading(false);
    }
  }

  const pageMetrics = useMemo(() => {
    const checkSum = demands.reduce((sum, d) => sum + d.checkCount, 0);
    const checkoutSum = demands.reduce((sum, d) => sum + d.checkoutCount, 0);
    const requestSum = demands.reduce((sum, d) => sum + d.requestCount, 0);
    const activeZoneCount = zones.filter((z) => z.isActive).length;
    return {
      checkSum,
      checkoutSum,
      requestSum,
      activeZoneCount,
    };
  }, [demands, zones]);

  const openCreateFromDemand = (demand: UnserviceablePincodeDemand) => {
    setAssignModalDemand(null);
    setDrawerInitialValues({
      pincodesInput: demand.pincode,
      city: demand.city || 'Mohali',
      state: demand.state || 'Punjab',
    });
    setIsDrawerOpen(true);
  };

  const handleOpenAddToZone = (demand: UnserviceablePincodeDemand) => {
    if (zones.length === 0) {
      openCreateFromDemand(demand);
      return;
    }
    setSelectedZoneId(zones[0].id);
    setAssignModalDemand(demand);
  };

  const handleAssignToExistingZone = async () => {
    if (!assignModalDemand || !selectedZoneId) return;
    const targetZone = zones.find((z) => z.id === selectedZoneId);
    if (!targetZone) return;

    setIsAssigning(true);
    try {
      const nextPincodes = Array.from(new Set([...targetZone.pincodes, assignModalDemand.pincode]));
      await api.put(`/delivery/zones/${targetZone.id}`, {
        pincodes: nextPincodes,
        isActive: true,
      });
      toast.success(`Added PIN ${assignModalDemand.pincode} to "${targetZone.name}"`);
      setAssignModalDemand(null);
      fetchZones();
      fetchDemands(demandPagination.page);
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Failed to add PIN code to zone');
    } finally {
      setIsAssigning(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await api.delete(`/delivery/unserviceable-pincodes/${deleteTarget.id}`);
      toast.success(`Removed PIN ${deleteTarget.pincode} from demand list`);
      setDeleteTarget(null);
      fetchDemands(demandPagination.page);
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Failed to dismiss entry');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-zinc-950 tracking-tight">
            Expansion Demand
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Track unserviceable PIN checks and checkout attempts outside active delivery territories
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/delivery-zones"
            className="px-3.5 py-2 bg-white hover:bg-zinc-50 text-zinc-700 border border-zinc-200 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5"
          >
            <Truck className="w-3.5 h-3.5 text-zinc-500" />
            <span>Delivery Zones</span>
          </Link>

          <button
            type="button"
            disabled={demandsLoading || zonesLoading}
            onClick={() => {
              fetchZones();
              fetchDemands(demandPagination.page);
            }}
            className="px-3.5 py-2 bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-amber-400 ${demandsLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Unified 4-Column Divided KPI Bar */}
      <div className="bg-white rounded-xl border border-zinc-200 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200 overflow-hidden">
        <div className="p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">
              Unserviceable PINs
            </span>
            <TrendingUp className="w-4 h-4 text-amber-600" />
          </div>
          <div>
            <div className="text-2xl font-bold text-zinc-950 tracking-tight tabular-nums">
              {demandPagination.total}
            </div>
            <p className="text-[11px] text-zinc-500 mt-0.5">
              Unique areas requesting delivery
            </p>
          </div>
        </div>

        <div className="p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              PIN Checks (Page)
            </span>
            <Search className="w-4 h-4 text-blue-600" />
          </div>
          <div>
            <div className="text-2xl font-bold text-zinc-950 tracking-tight tabular-nums">
              {pageMetrics.checkSum}
            </div>
            <p className="text-[11px] text-zinc-500 mt-0.5 tabular-nums">
              {pageMetrics.requestSum} total requests on page
            </p>
          </div>
        </div>

        <div className="p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Checkout Attempts (Page)
            </span>
            <ShoppingCart className="w-4 h-4 text-amber-600" />
          </div>
          <div>
            <div className="text-2xl font-bold text-amber-700 tracking-tight tabular-nums">
              {pageMetrics.checkoutSum}
            </div>
            <p className="text-[11px] text-zinc-500 mt-0.5">High-intent blocked checkouts</p>
          </div>
        </div>

        <Link
          to="/delivery-zones"
          className="p-5 hover:bg-zinc-50/80 transition-colors flex flex-col justify-between gap-2.5"
        >
          <div className="flex items-center justify-between w-full">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Configured Zones
            </span>
            <ArrowUpRight className="w-4 h-4 text-zinc-400" />
          </div>
          <div>
            <div className="text-2xl font-bold text-zinc-950 tracking-tight tabular-nums">
              {pageMetrics.activeZoneCount}{' '}
              <span className="text-xs font-normal text-zinc-400">/ {zones.length} zones</span>
            </div>
            <p className="text-[11px] text-amber-700 font-semibold mt-0.5">
              Manage serviceable territories →
            </p>
          </div>
        </Link>
      </div>

      {demandsError && (
        <ErrorBanner
          title="Could not load expansion demand"
          message={demandsError}
          onRetry={() => fetchDemands(demandPagination.page)}
          isRetrying={demandsLoading}
        />
      )}

      {/* Unserviceable Pincode Requests Command Card */}
      <div className="bg-white rounded-xl border border-zinc-200 overflow-hidden">
        <div className="p-4 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 className="text-sm font-semibold text-zinc-950">Unserviceable PIN Queue</h2>
            <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-zinc-100 text-zinc-700 border border-zinc-200 tabular-nums">
              {demandPagination.total}
            </span>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchDemands(1);
            }}
            className="w-full sm:w-80"
          >
            <SearchInput
              value={demandSearch}
              onChange={(val) => {
                setDemandSearch(val);
                if (val === '') fetchDemands(1, demandPagination.limit, '');
              }}
              placeholder="Search PIN, city, or state..."
            />
          </form>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-zinc-700">
            <thead className="bg-zinc-50/90 border-b border-zinc-200 uppercase font-semibold text-[10px] tracking-wider text-zinc-500">
              <tr>
                <th className="py-3 px-4 w-12">#</th>
                <th className="py-3 px-4">PIN Code</th>
                <th className="py-3 px-4">Location</th>
                <th className="py-3 px-4">Checks</th>
                <th className="py-3 px-4">Checkout Attempts</th>
                <th className="py-3 px-4">Total Demand</th>
                <th className="py-3 px-4">Last Requested</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 font-medium">
              {demandsLoading ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-zinc-400">
                    <div className="inline-block w-6 h-6 border-2 border-zinc-900 border-t-amber-500 rounded-full animate-spin mb-2" />
                    <p className="text-xs font-medium text-zinc-500">Loading expansion demand...</p>
                  </td>
                </tr>
              ) : demands.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-zinc-400">
                    <TrendingUp className="w-8 h-8 text-zinc-300 mx-auto mb-2" />
                    <p className="text-sm font-semibold text-zinc-700 mb-1">
                      {demandSearch.trim()
                        ? 'No matching unserviceable PIN requests'
                        : 'No outside PIN code demand recorded'}
                    </p>
                    <p className="text-xs text-zinc-400">
                      {demandSearch.trim()
                        ? 'Try clearing your search query to see all pending demand.'
                        : 'Unserviceable PIN checks and checkout attempts will appear here automatically.'}
                    </p>
                  </td>
                </tr>
              ) : (
                demands.map((d, idx) => (
                  <tr key={d.id} className="hover:bg-zinc-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-mono tabular-nums text-zinc-400">
                      {getSerialNumber(demandPagination.page, demandPagination.limit, idx)}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-mono font-semibold text-zinc-950 bg-zinc-100 px-2.5 py-1 rounded-md border border-zinc-200 tabular-nums">
                        {d.pincode}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-zinc-600">
                      {d.city || d.state ? (
                        <span>{[d.city, d.state].filter(Boolean).join(', ')}</span>
                      ) : (
                        <span className="text-zinc-400 italic">Not provided</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-zinc-700">
                      {d.checkCount}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums">
                      <span
                        className={
                          d.checkoutCount > 0 ? 'font-semibold text-amber-700' : 'text-zinc-500'
                        }
                      >
                        {d.checkoutCount}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 tabular-nums">
                        {d.requestCount} {d.requestCount === 1 ? 'request' : 'requests'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-zinc-500 text-[11px] tabular-nums">
                      {new Date(d.lastRequestedAt).toLocaleString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleOpenAddToZone(d)}
                              className="px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5 text-amber-400" />
                              <span>Add to Zone</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget({ id: d.id, pincode: d.pincode })}
                              className="p-1.5 text-zinc-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg border border-transparent hover:border-rose-200 transition-colors cursor-pointer"
                              title="Dismiss"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          page={demandPagination.page}
          totalPages={demandPagination.totalPages}
          totalItems={demandPagination.total}
          pageSize={demandPagination.limit}
          isLoading={demandsLoading}
          onPageChange={(nextPage) => fetchDemands(nextPage)}
          onPageSizeChange={(nextSize) => fetchDemands(1, nextSize)}
          itemLabel="pincodes"
        />
      </div>

      {/* Add Unserviceable Pincode to Delivery Zone Modal */}
      {assignModalDemand && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/55 backdrop-blur-xs"
          onClick={() => !isAssigning && setAssignModalDemand(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="assign-pincode-title"
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-5 border border-zinc-200 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <div>
                <h3 id="assign-pincode-title" className="text-base font-semibold text-zinc-950">
                  Expand Delivery to PIN {assignModalDemand.pincode}
                </h3>
                {(assignModalDemand.city || assignModalDemand.state) && (
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {[assignModalDemand.city, assignModalDemand.state].filter(Boolean).join(', ')}
                  </p>
                )}
              </div>
              <button
                type="button"
                disabled={isAssigning}
                onClick={() => setAssignModalDemand(null)}
                aria-label="Close modal"
                className="p-1 text-zinc-400 hover:text-zinc-700 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-600">
                Assign to Existing Delivery Zone
              </label>
              <select
                value={selectedZoneId}
                onChange={(e) => setSelectedZoneId(e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 bg-zinc-50 border border-zinc-200 text-zinc-900 rounded-lg focus:outline-none focus:border-amber-600 focus:bg-white"
              >
                {zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name} ({z.city}) — ₹{Number(z.deliveryCharge)} fee
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={isAssigning || !selectedZoneId}
                onClick={handleAssignToExistingZone}
                className="w-full py-2.5 bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
              >
                {isAssigning ? 'Adding PIN Code...' : `Add ${assignModalDemand.pincode} to Selected Zone`}
              </button>
            </div>

            <div className="relative py-1">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-zinc-200" />
              </div>
              <div className="relative flex justify-center text-[11px] uppercase">
                <span className="bg-white px-2 text-zinc-400 font-semibold">or</span>
              </div>
            </div>

            <button
              type="button"
              disabled={isAssigning}
              onClick={() => openCreateFromDemand(assignModalDemand)}
              className="w-full py-2.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-800 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
            >
              Create New Delivery Zone for {assignModalDemand.pincode}
            </button>
          </div>
        </div>
      )}

      <ZoneFormDrawer
        open={isDrawerOpen}
        editingZone={null}
        initialValues={drawerInitialValues}
        onClose={() => {
          setIsDrawerOpen(false);
          setDrawerInitialValues(null);
        }}
        onSaved={() => {
          fetchZones();
          fetchDemands(1);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Dismiss Expansion Demand?"
        description="Remove this unserviceable PIN code entry from the expansion demand list?"
        targetLabel={deleteTarget ? `PIN ${deleteTarget.pincode}` : undefined}
        confirmLabel="Dismiss Entry"
        isConfirming={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
