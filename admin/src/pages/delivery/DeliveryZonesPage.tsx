import React, { useEffect, useState } from 'react';
import { api } from '../../services/api/client.js';
import { DeliveryZone } from '../../types/index.js';
import { useAdminAuthStore } from '../../store/authStore.js';
import {
  Pagination,
  PaginationMeta,
  paginateItems,
  getSerialNumber,
} from '../../components/common/Pagination.js';
import { ConfirmDialog } from '../../components/common/ConfirmDialog.js';
import { ErrorBanner } from '../../components/common/ErrorBanner.js';
import { SearchInput } from '../../components/common/SearchInput.js';
import { useEscapeKey } from '../../hooks/useEscapeKey.js';
import { Plus, Trash2, MapPin, Edit2, TrendingUp, X } from 'lucide-react';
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

export const DeliveryZonesPage: React.FC = () => {
  const { user } = useAdminAuthStore();
  const isAdmin = user?.role === 'ADMIN';

  const [zones, setZones] = useState<DeliveryZone[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [zonesError, setZonesError] = useState<string | null>(null);
  const [demandsError, setDemandsError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(9);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Expansion Demand State
  const [demands, setDemands] = useState<UnserviceablePincodeDemand[]>([]);
  const [demandsLoading, setDemandsLoading] = useState(true);
  const [demandSearch, setDemandSearch] = useState('');
  const [demandPagination, setDemandPagination] = useState<PaginationMeta>({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
  });
  const [assignModalDemand, setAssignModalDemand] = useState<UnserviceablePincodeDemand | null>(null);
  const [selectedZoneId, setSelectedZoneId] = useState('');
  const [isAssigning, setIsAssigning] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<
    | { type: 'zone'; id: string; name: string }
    | { type: 'demand'; id: string; pincode: string }
    | null
  >(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Form State
  const [name, setName] = useState('');
  const [city, setCity] = useState('Mohali');
  const [state, setState] = useState('Punjab');
  const [pincodesInput, setPincodesInput] = useState('');
  const [deliveryCharge, setDeliveryCharge] = useState(150);
  const [minimumOrder, setMinimumOrder] = useState(500);
  const [estimatedDays, setEstimatedDays] = useState(2);
  const [isActive, setIsActive] = useState(true);

  useEscapeKey(Boolean(assignModalDemand) && !isAssigning, () => setAssignModalDemand(null));

  useEffect(() => {
    fetchZones();
    fetchDemands(1);
  }, []);

  async function fetchZones() {
    setIsLoading(true);
    setZonesError(null);
    try {
      const response = await api.get('/delivery/zones?includeInactive=true');
      setZones(response.data?.data || []);
    } catch (err: any) {
      console.error('Failed to load delivery zones:', err);
      setZonesError(err.response?.data?.error?.message || 'Failed to load delivery zones');
    } finally {
      setIsLoading(false);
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

  const resetForm = () => {
    setIsFormOpen(false);
    setEditingId(null);
    setName('');
    setCity('Mohali');
    setState('Punjab');
    setPincodesInput('');
    setDeliveryCharge(150);
    setMinimumOrder(500);
    setEstimatedDays(2);
    setIsActive(true);
  };

  const openCreateForm = () => {
    resetForm();
    setIsFormOpen(true);
  };

  const openEditForm = (zone: DeliveryZone) => {
    setEditingId(zone.id);
    setName(zone.name);
    setCity(zone.city);
    setState(zone.state);
    setPincodesInput(zone.pincodes.join(', '));
    setDeliveryCharge(Number(zone.deliveryCharge));
    setMinimumOrder(Number(zone.minimumOrder));
    setEstimatedDays(zone.estimatedDays);
    setIsActive(zone.isActive);
    setIsFormOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const pincodes = pincodesInput
      .split(',')
      .map((p) => p.trim())
      .filter((p) => /^\d{6}$/.test(p));

    if (pincodes.length === 0) {
      toast.error('Please enter at least one valid 6-digit PIN code');
      return;
    }

    const payload = {
      name: name.trim(),
      city: city.trim(),
      state: state.trim(),
      pincodes,
      deliveryCharge: Number(deliveryCharge),
      minimumOrder: Number(minimumOrder),
      estimatedDays: Number(estimatedDays),
      isActive,
    };

    try {
      if (editingId) {
        await api.put(`/delivery/zones/${editingId}`, payload);
        toast.success('Delivery zone updated successfully');
      } else {
        await api.post('/delivery/zones', payload);
        toast.success('Local delivery zone configured successfully');
      }

      resetForm();
      fetchZones();
      fetchDemands(1);
    } catch (err: any) {
      toast.error(
        err.response?.data?.error?.message ||
          `Failed to ${editingId ? 'update' : 'create'} delivery zone`
      );
    }
  };

  const openCreateFromDemand = (demand: UnserviceablePincodeDemand) => {
    resetForm();
    setPincodesInput(demand.pincode);
    if (demand.city) setCity(demand.city);
    if (demand.state) setState(demand.state);
    setAssignModalDemand(null);
    setIsFormOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
      fetchDemands(1);
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Failed to add PIN code to zone');
    } finally {
      setIsAssigning(false);
    }
  };

  const handleDismissDemand = (demand: UnserviceablePincodeDemand) => {
    setDeleteTarget({ type: 'demand', id: demand.id, pincode: demand.pincode });
  };

  const handleDelete = (id: string, zoneName: string) => {
    setDeleteTarget({ type: 'zone', id, name: zoneName });
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      if (deleteTarget.type === 'demand') {
        await api.delete(`/delivery/unserviceable-pincodes/${deleteTarget.id}`);
        toast.success(`Removed PIN ${deleteTarget.pincode} from demand list`);
        fetchDemands(demandPagination.page);
      } else {
        await api.delete(`/delivery/zones/${deleteTarget.id}`);
        toast.success('Delivery zone removed');
        fetchZones();
      }
      setDeleteTarget(null);
    } catch (err: any) {
      toast.error(
        err.response?.data?.error?.message ||
          (deleteTarget.type === 'demand'
            ? 'Failed to dismiss entry'
            : 'Failed to delete zone')
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-zinc-950 tracking-tight">
            Local Delivery Zones
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Configure serviceable PIN codes, order minimums, delivery fees, and expansion demand
          </p>
        </div>

        {!isFormOpen && (
          <button
            type="button"
            onClick={openCreateForm}
            className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 w-fit cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-amber-400" />
            <span>Add Delivery Zone</span>
          </button>
        )}
      </div>

      {zonesError && (
        <ErrorBanner
          title="Could not load delivery zones"
          message={zonesError}
          onRetry={fetchZones}
          isRetrying={isLoading}
        />
      )}

      {isFormOpen && (
        <form onSubmit={handleSubmit} className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">
              {editingId ? `Edit Delivery Zone (${name})` : 'New Local Delivery Area'}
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
                Zone Name
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Mohali Phase 1-11"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 bg-slate-50 border border-slate-300 text-slate-900 rounded-xl focus:outline-none focus:border-amber-600 focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">City</label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 bg-slate-50 border border-slate-300 text-slate-900 rounded-xl focus:outline-none focus:border-amber-600 focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">State</label>
              <input
                type="text"
                required
                value={state}
                onChange={(e) => setState(e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 bg-slate-50 border border-slate-300 text-slate-900 rounded-xl focus:outline-none focus:border-amber-600 focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
              Comma-Separated PIN Codes
            </label>
            <input
              type="text"
              required
              placeholder="e.g. 160055, 160059, 160062, 160070"
              value={pincodesInput}
              onChange={(e) => setPincodesInput(e.target.value)}
              className="w-full text-xs px-3.5 py-2.5 bg-slate-50 border border-slate-300 text-slate-900 rounded-xl focus:outline-none focus:border-amber-600 focus:bg-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Delivery Charge (₹)
              </label>
              <input
                type="number"
                required
                min={0}
                value={deliveryCharge}
                onChange={(e) => setDeliveryCharge(Number(e.target.value))}
                className="w-full text-xs px-3.5 py-2.5 bg-slate-50 border border-slate-300 text-slate-900 rounded-xl focus:outline-none focus:border-amber-600 focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Minimum Cart Value (₹)
              </label>
              <input
                type="number"
                required
                min={0}
                value={minimumOrder}
                onChange={(e) => setMinimumOrder(Number(e.target.value))}
                className="w-full text-xs px-3.5 py-2.5 bg-slate-50 border border-slate-300 text-slate-900 rounded-xl focus:outline-none focus:border-amber-600 focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Estimated Delivery (Days)
              </label>
              <input
                type="number"
                required
                min={1}
                value={estimatedDays}
                onChange={(e) => setEstimatedDays(Number(e.target.value))}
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
              {editingId ? 'Update Zone' : 'Save Zone'}
            </button>
          </div>
        </form>
      )}

      {/* Zones Subheader */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <h2 className="text-sm font-bold text-slate-800">Local Delivery Territories</h2>
          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
            {zones.length} {zones.length === 1 ? 'zone' : 'zones'}
          </span>
        </div>
      </div>

      {/* Zones Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {zones.length === 0 ? (
          <div className="col-span-full bg-white border border-zinc-200 rounded-xl p-12 text-center text-zinc-400">
            <MapPin className="w-8 h-8 text-zinc-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-zinc-700">No delivery zones configured</p>
            <p className="text-xs text-zinc-400 mt-1">
              Add local PIN codes and delivery charges to enable dispatch.
            </p>
          </div>
        ) : (
          paginateItems(zones, page, pageSize).pagedItems.map((zone) => (
            <div
              key={zone.id}
              className="bg-white border border-zinc-200 rounded-xl overflow-hidden hover:border-zinc-300 transition-colors flex flex-col justify-between"
            >
              <div className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-lg bg-zinc-900 text-amber-400 flex items-center justify-center shrink-0">
                      <MapPin className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-slate-900 text-base group-hover:text-amber-800 transition-colors">
                          {zone.name}
                        </h3>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            zone.isActive
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-slate-100 text-slate-500 border border-slate-200'
                          }`}
                        >
                          {zone.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {zone.city}, {zone.state} • Est. {zone.estimatedDays} {zone.estimatedDays === 1 ? 'day' : 'days'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditForm(zone)}
                      className="p-1.5 text-slate-400 hover:text-amber-700 hover:bg-amber-50 rounded-lg transition-colors border border-transparent hover:border-amber-200 shadow-2xs"
                      title="Edit Zone"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(zone.id, zone.name)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors border border-transparent hover:border-rose-200 shadow-2xs"
                      title="Delete Zone"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Serviceable PIN Codes ({zone.pincodes.length})
                  </p>
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                    {zone.pincodes.map((pin) => (
                      <span
                        key={pin}
                        className="px-2 py-0.5 bg-slate-50 text-slate-700 border border-slate-200 text-xs font-mono font-medium rounded-md shadow-2xs"
                      >
                        {pin}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-zinc-100 flex items-center justify-between text-xs font-medium text-zinc-600 bg-zinc-50/80 px-5 py-3 tabular-nums">
                <span>Fee: <strong className="text-zinc-950 font-semibold">₹{Number(zone.deliveryCharge)}</strong></span>
                <span>Min Order: <strong className="text-zinc-950 font-semibold">₹{Number(zone.minimumOrder).toLocaleString('en-IN')}</strong></span>
              </div>
            </div>
          ))
        )}
      </div>

      {(() => {
        const { totalItems, totalPages, safePage } = paginateItems(zones, page, pageSize);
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
            itemLabel="delivery zones"
          />
        );
      })()}

      {/* Expansion Demand: Unserviceable Pincode Requests */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-slate-800">Expansion Demand (Outside Serviceable PIN Codes)</h2>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                  {demandPagination.total} {demandPagination.total === 1 ? 'pincode' : 'pincodes'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Tracks customer PIN code checks and checkout attempts outside active delivery zones
              </p>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchDemands(1);
            }}
            className="w-full sm:w-72"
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

        {demandsError && (
          <div className="p-4 border-b border-slate-100">
            <ErrorBanner
              title="Could not load expansion demand"
              message={demandsError}
              onRetry={() => fetchDemands(demandPagination.page)}
              isRetrying={demandsLoading}
            />
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 border-b border-slate-200 uppercase font-semibold text-[11px] tracking-wider text-slate-500">
              <tr>
                <th className="py-3.5 px-4 w-16">Sr. No.</th>
                <th className="py-3.5 px-6">PIN Code</th>
                <th className="py-3.5 px-6">Location (if known)</th>
                <th className="py-3.5 px-6">PIN Checks</th>
                <th className="py-3.5 px-6">Checkout Attempts</th>
                <th className="py-3.5 px-6">Total Demand</th>
                <th className="py-3.5 px-6">Last Requested</th>
                <th className="py-3.5 px-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {demandsLoading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <div className="inline-block w-5 h-5 border-2 border-amber-600 border-t-transparent rounded-full animate-spin mb-2" />
                    <p className="text-xs text-slate-500">Loading expansion demand...</p>
                  </td>
                </tr>
              ) : demands.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <p className="text-sm font-semibold text-slate-600 mb-1">No outside PIN code demand recorded</p>
                    <p className="text-xs text-slate-400">
                      Unserviceable PIN code checks and checkout attempts will appear here automatically.
                    </p>
                  </td>
                </tr>
              ) : (
                demands.map((d, idx) => (
                  <tr key={d.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-mono text-slate-500 font-semibold">
                      {getSerialNumber(demandPagination.page, demandPagination.limit, idx)}
                    </td>
                    <td className="py-3.5 px-6">
                      <span className="font-mono font-bold text-slate-900 bg-slate-100 px-2.5 py-1 rounded-md border border-slate-200">
                        {d.pincode}
                      </span>
                    </td>
                    <td className="py-3.5 px-6 text-slate-600">
                      {d.city || d.state ? (
                        <span>{[d.city, d.state].filter(Boolean).join(', ')}</span>
                      ) : (
                        <span className="text-slate-400 italic">Not provided</span>
                      )}
                    </td>
                    <td className="py-3.5 px-6 font-mono text-slate-700">{d.checkCount}</td>
                    <td className="py-3.5 px-6 font-mono">
                      <span className={d.checkoutCount > 0 ? 'font-bold text-amber-800' : 'text-slate-500'}>
                        {d.checkoutCount}
                      </span>
                    </td>
                    <td className="py-3.5 px-6">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-900 border border-amber-200">
                        {d.requestCount} {d.requestCount === 1 ? 'request' : 'requests'}
                      </span>
                    </td>
                    <td className="py-3.5 px-6 text-slate-500 text-[11px]">
                      {new Date(d.lastRequestedAt).toLocaleString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleOpenAddToZone(d)}
                              className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Add to Zone</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDismissDemand(d)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg border border-transparent hover:border-rose-200 transition-colors"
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
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
          onClick={() => !isAssigning && setAssignModalDemand(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="assign-pincode-title"
            className="bg-white rounded-3xl max-w-md w-full p-6 space-y-5 border border-slate-200 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 id="assign-pincode-title" className="text-base font-bold text-slate-900">
                  Expand Delivery to PIN {assignModalDemand.pincode}
                </h3>
                {(assignModalDemand.city || assignModalDemand.state) && (
                  <p className="text-xs text-slate-500 mt-0.5">
                    {[assignModalDemand.city, assignModalDemand.state].filter(Boolean).join(', ')}
                  </p>
                )}
              </div>
              <button
                type="button"
                disabled={isAssigning}
                onClick={() => setAssignModalDemand(null)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                Add to Existing Delivery Zone
              </label>
              <select
                value={selectedZoneId}
                onChange={(e) => setSelectedZoneId(e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 bg-slate-50 border border-slate-300 text-slate-900 rounded-xl focus:outline-none focus:border-amber-600"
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
                className="w-full py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-colors disabled:opacity-50"
              >
                {isAssigning ? 'Adding PIN Code...' : `Add ${assignModalDemand.pincode} to Selected Zone`}
              </button>
            </div>

            <div className="relative py-1">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200" />
              </div>
              <div className="relative flex justify-center text-[11px] uppercase">
                <span className="bg-white px-2 text-slate-400 font-semibold">or</span>
              </div>
            </div>

            <button
              type="button"
              disabled={isAssigning}
              onClick={() => openCreateFromDemand(assignModalDemand)}
              className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition-colors"
            >
              Create New Delivery Zone for {assignModalDemand.pincode}
            </button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={
          deleteTarget?.type === 'demand'
            ? 'Dismiss Expansion Demand?'
            : 'Delete Delivery Zone?'
        }
        description={
          deleteTarget?.type === 'demand'
            ? 'Remove this unserviceable PIN code entry from the expansion demand list?'
            : 'Are you sure you want to delete this delivery zone? Customers in its PIN codes will no longer be serviceable.'
        }
        targetLabel={
          deleteTarget
            ? deleteTarget.type === 'demand'
              ? `PIN ${deleteTarget.pincode}`
              : deleteTarget.name
            : undefined
        }
        confirmLabel={deleteTarget?.type === 'demand' ? 'Dismiss Entry' : 'Delete Zone'}
        isConfirming={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
