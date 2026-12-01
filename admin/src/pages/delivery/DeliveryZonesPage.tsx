import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api/client.js';
import { DeliveryZone } from '../../types/index.js';
import { useAdminAuthStore } from '../../store/authStore.js';
import {
  Pagination,
  paginateItems,
  getSerialNumber,
} from '../../components/common/Pagination.js';
import { ConfirmDialog } from '../../components/common/ConfirmDialog.js';
import { ErrorBanner } from '../../components/common/ErrorBanner.js';
import { SearchInput } from '../../components/common/SearchInput.js';
import { ZoneFormDrawer } from './ZoneFormDrawer.js';
import {
  Plus,
  Trash2,
  MapPin,
  Edit2,
  TrendingUp,
  Truck,
  Clock,
  IndianRupee,
  LayoutGrid,
  List,
  RefreshCw,
} from 'lucide-react';
import { toast } from 'sonner';

export const DeliveryZonesPage: React.FC = () => {
  const { user } = useAdminAuthStore();
  const isAdmin = user?.role === 'ADMIN';
  const [zones, setZones] = useState<DeliveryZone[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [zonesError, setZonesError] = useState<string | null>(null);
  const [demandTotal, setDemandTotal] = useState<number>(0);

  // Territory Filters & View
  const [zoneSearch, setZoneSearch] = useState('');
  const [zoneStatusFilter, setZoneStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(9);

  // Zone Drawer State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingZone, setEditingZone] = useState<DeliveryZone | null>(null);

  // Zone Delete State
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    fetchZones();
    fetchDemandCount();
  }, []);

  useEffect(() => {
    setPage(1);
  }, [zoneSearch, zoneStatusFilter]);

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

  async function fetchDemandCount() {
    try {
      const response = await api.get('/delivery/unserviceable-pincodes', {
        params: { page: 1, limit: 1 },
      });
      if (typeof response.data?.pagination?.total === 'number') {
        setDemandTotal(response.data.pagination.total);
      }
    } catch {
      // Non-blocking KPI summary count
    }
  }

  const zoneStats = useMemo(() => {
    const activeZones = zones.filter((z) => z.isActive);
    const uniquePincodes = new Set(zones.flatMap((z) => z.pincodes));
    const avgFee =
      zones.length > 0
        ? Math.round(zones.reduce((sum, z) => sum + Number(z.deliveryCharge), 0) / zones.length)
        : 0;
    const avgDays =
      zones.length > 0
        ? (zones.reduce((sum, z) => sum + Number(z.estimatedDays), 0) / zones.length).toFixed(1)
        : '0';

    return {
      totalZones: zones.length,
      activeCount: activeZones.length,
      inactiveCount: zones.length - activeZones.length,
      totalPincodes: uniquePincodes.size,
      avgFee,
      avgDays,
    };
  }, [zones]);

  const filteredZones = useMemo(() => {
    const q = zoneSearch.trim().toLowerCase();
    return zones.filter((zone) => {
      if (zoneStatusFilter === 'active' && !zone.isActive) return false;
      if (zoneStatusFilter === 'inactive' && zone.isActive) return false;
      if (!q) return true;
      return (
        zone.name.toLowerCase().includes(q) ||
        zone.city.toLowerCase().includes(q) ||
        zone.state.toLowerCase().includes(q) ||
        zone.pincodes.some((pin) => pin.includes(q))
      );
    });
  }, [zones, zoneSearch, zoneStatusFilter]);

  const openCreateForm = () => {
    setEditingZone(null);
    setIsFormOpen(true);
  };

  const openEditForm = (zone: DeliveryZone) => {
    setEditingZone(zone);
    setIsFormOpen(true);
  };

  const handleDelete = (id: string, zoneName: string) => {
    setDeleteTarget({ id, name: zoneName });
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await api.delete(`/delivery/zones/${deleteTarget.id}`);
      toast.success('Delivery zone removed');
      setDeleteTarget(null);
      fetchZones();
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Failed to delete zone');
    } finally {
      setIsDeleting(false);
    }
  };

  const {
    pagedItems: pagedZones,
    totalItems: filteredZoneTotal,
    totalPages: zoneTotalPages,
    safePage: safeZonePage,
  } = paginateItems(filteredZones, page, pageSize);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-zinc-950 tracking-tight">
            Delivery Zones &amp; Coverage
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Manage serviceable PIN territories, dispatch pricing, and SLA delivery windows
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/expansion-demand"
            className="px-3.5 py-2 bg-white hover:bg-zinc-50 text-zinc-700 border border-zinc-200 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5"
          >
            <TrendingUp className="w-3.5 h-3.5 text-amber-600" />
            <span>Expansion Demand</span>
            {demandTotal > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold tabular-nums">
                {demandTotal}
              </span>
            )}
          </Link>

          <button
            type="button"
            disabled={isLoading}
            onClick={() => {
              fetchZones();
              fetchDemandCount();
            }}
            className="px-3.5 py-2 bg-white hover:bg-zinc-50 text-zinc-700 border border-zinc-200 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={openCreateForm}
              className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-amber-400" />
              <span>Add Delivery Zone</span>
            </button>
          )}
        </div>
      </div>

      {/* Unified 4-Column Divided KPI Bar */}
      <div className="bg-white rounded-xl border border-zinc-200 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200 overflow-hidden">
        <div className="p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Active Territories
            </span>
            <Truck className="w-4 h-4 text-emerald-600" />
          </div>
          <div>
            <div className="text-2xl font-bold text-zinc-950 tracking-tight tabular-nums">
              {zoneStats.activeCount}{' '}
              <span className="text-xs font-normal text-zinc-400">/ {zoneStats.totalZones} zones</span>
            </div>
            <p className="text-[11px] text-zinc-500 mt-0.5 tabular-nums">
              {zoneStats.inactiveCount === 0
                ? 'All configured territories live'
                : `${zoneStats.inactiveCount} paused / inactive`}
            </p>
          </div>
        </div>

        <div className="p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Serviceable PINs
            </span>
            <MapPin className="w-4 h-4 text-amber-600" />
          </div>
          <div>
            <div className="text-2xl font-bold text-zinc-950 tracking-tight tabular-nums">
              {zoneStats.totalPincodes}
            </div>
            <p className="text-[11px] text-zinc-500 mt-0.5">Unique 6-digit codes covered</p>
          </div>
        </div>

        <div className="p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Avg. Delivery Fee &amp; ETA
            </span>
            <IndianRupee className="w-4 h-4 text-blue-600" />
          </div>
          <div>
            <div className="text-2xl font-bold text-zinc-950 tracking-tight tabular-nums">
              ₹{zoneStats.avgFee}
            </div>
            <p className="text-[11px] text-zinc-500 mt-0.5 flex items-center gap-1 tabular-nums">
              <Clock className="w-3 h-3 text-zinc-400" />
              <span>{zoneStats.avgDays} days average transit</span>
            </p>
          </div>
        </div>

        <Link
          to="/expansion-demand"
          className="p-5 text-left hover:bg-zinc-50/80 transition-colors flex flex-col justify-between gap-2.5"
        >
          <div className="flex items-center justify-between w-full">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">
              Expansion Demand
            </span>
            <TrendingUp className="w-4 h-4 text-amber-600" />
          </div>
          <div>
            <div className="text-2xl font-bold text-amber-700 tracking-tight tabular-nums">
              {demandTotal}
            </div>
            <p className="text-[11px] text-amber-700 font-semibold mt-0.5">
              Open demand queue →
            </p>
          </div>
        </Link>
      </div>

      {zonesError && (
        <ErrorBanner
          title="Could not load delivery zones"
          message={zonesError}
          onRetry={fetchZones}
          isRetrying={isLoading}
        />
      )}

      {/* Unified Serviceable Territories Command Card */}
      <div className="bg-white rounded-xl border border-zinc-200 overflow-hidden">
        {/* Card Command Toolbar */}
        <div className="p-4 border-b border-zinc-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 bg-zinc-100 p-1 rounded-lg border border-zinc-200/70">
              {(['all', 'active', 'inactive'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setZoneStatusFilter(tab)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize transition-colors cursor-pointer ${
                    zoneStatusFilter === tab
                      ? 'bg-white text-zinc-950 font-semibold shadow-2xs'
                      : 'text-zinc-600 hover:text-zinc-950'
                  }`}
                >
                  {tab === 'all'
                    ? `All (${zoneStats.totalZones})`
                    : tab === 'active'
                      ? `Active (${zoneStats.activeCount})`
                      : `Inactive (${zoneStats.inactiveCount})`}
                </button>
              ))}
            </div>

            <div className="flex items-center bg-zinc-100 p-1 rounded-lg border border-zinc-200/70">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Grid view"
                className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-white text-zinc-950 shadow-2xs'
                    : 'text-zinc-500 hover:text-zinc-900'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-label="Table view"
                className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-white text-zinc-950 shadow-2xs'
                    : 'text-zinc-500 hover:text-zinc-900'
                }`}
              >
                <List className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <SearchInput
            value={zoneSearch}
            onChange={setZoneSearch}
            placeholder="Filter by zone name, city, state, or PIN..."
            className="w-full lg:w-80"
          />
        </div>

        {/* Zones Content */}
        {isLoading ? (
          <div className="py-16 text-center text-zinc-400">
            <div className="inline-block w-6 h-6 border-2 border-zinc-900 border-t-amber-500 rounded-full animate-spin mb-2" />
            <p className="text-xs font-medium text-zinc-500">Loading delivery territories...</p>
          </div>
        ) : filteredZones.length === 0 ? (
          <div className="py-16 px-4 text-center space-y-2.5">
            <MapPin className="w-8 h-8 text-zinc-300 mx-auto" />
            <p className="text-sm font-semibold text-zinc-700">
              {zones.length === 0 ? 'No delivery zones configured' : 'No territories match your filter'}
            </p>
            <p className="text-xs text-zinc-400 max-w-sm mx-auto">
              {zones.length === 0
                ? 'Add local PIN codes and delivery charges to enable customer address validation.'
                : 'Try clearing the search query or switching the status filter.'}
            </p>
            {isAdmin && zones.length === 0 && (
              <button
                type="button"
                onClick={openCreateForm}
                className="mt-2 px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-amber-400" />
                <span>Create First Zone</span>
              </button>
            )}
          </div>
        ) : viewMode === 'grid' ? (
          <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 bg-zinc-50/40">
            {pagedZones.map((zone) => (
              <div
                key={zone.id}
                className={`bg-white border border-zinc-200 rounded-xl overflow-hidden flex flex-col justify-between transition-colors hover:border-zinc-300 ${
                  !zone.isActive ? 'opacity-75' : ''
                }`}
              >
                <div className="p-4 sm:p-5 space-y-4">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-zinc-900 text-amber-400 flex items-center justify-center shrink-0">
                        <MapPin className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-semibold text-zinc-950 text-sm truncate">
                            {zone.name}
                          </h3>
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              zone.isActive
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-zinc-100 text-zinc-500 border border-zinc-200'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                zone.isActive ? 'bg-emerald-500' : 'bg-zinc-400'
                              }`}
                            />
                            {zone.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-500 mt-0.5 tabular-nums">
                          {zone.city}, {zone.state} • {zone.estimatedDays}{' '}
                          {zone.estimatedDays === 1 ? 'day' : 'days'} SLA
                        </p>
                      </div>
                    </div>

                    {isAdmin && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditForm(zone)}
                          className="p-1.5 text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 rounded-lg transition-colors cursor-pointer"
                          title="Edit Zone"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(zone.id, zone.name)}
                          className="p-1.5 text-zinc-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          title="Delete Zone"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-zinc-100 space-y-2">
                    <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                      <span>PIN Coverage</span>
                      <span className="tabular-nums text-zinc-600">{zone.pincodes.length} codes</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                      {zone.pincodes.map((pin) => {
                        const isMatch = zoneSearch.trim() && pin.includes(zoneSearch.trim());
                        return (
                          <span
                            key={pin}
                            className={`px-2 py-0.5 border text-[11px] font-mono font-medium rounded-md tabular-nums ${
                              isMatch
                                ? 'bg-amber-100 text-amber-950 border-amber-300 font-semibold'
                                : 'bg-zinc-50 text-zinc-700 border-zinc-200'
                            }`}
                          >
                            {pin}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="border-t border-zinc-100 bg-zinc-50/80 px-4 sm:px-5 py-2.5 flex items-center justify-between text-xs text-zinc-600 tabular-nums">
                  <span>
                    Fee: <strong className="text-zinc-950 font-semibold">₹{Number(zone.deliveryCharge)}</strong>
                  </span>
                  <span>
                    Min Order:{' '}
                    <strong className="text-zinc-950 font-semibold">
                      ₹{Number(zone.minimumOrder).toLocaleString('en-IN')}
                    </strong>
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-zinc-700">
              <thead className="bg-zinc-50/90 border-b border-zinc-200 uppercase font-semibold text-[10px] tracking-wider text-zinc-500">
                <tr>
                  <th className="py-3 px-4 w-12">#</th>
                  <th className="py-3 px-4">Territory</th>
                  <th className="py-3 px-4">PIN Codes</th>
                  <th className="py-3 px-4">Fee</th>
                  <th className="py-3 px-4">Min Order</th>
                  <th className="py-3 px-4">SLA</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 font-medium">
                {pagedZones.map((zone, idx) => (
                  <tr key={zone.id} className="hover:bg-zinc-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-mono tabular-nums text-zinc-400">
                      {getSerialNumber(safeZonePage, pageSize, idx)}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-zinc-950">{zone.name}</p>
                      <p className="text-[11px] text-zinc-500">
                        {zone.city}, {zone.state}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap gap-1 max-w-xs">
                        {zone.pincodes.slice(0, 4).map((pin) => (
                          <span
                            key={pin}
                            className="px-1.5 py-0.5 bg-zinc-100 border border-zinc-200 rounded font-mono text-[10px] text-zinc-700"
                          >
                            {pin}
                          </span>
                        ))}
                        {zone.pincodes.length > 4 && (
                          <span className="px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
                            +{zone.pincodes.length - 4} more
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-semibold tabular-nums text-zinc-950">
                      ₹{Number(zone.deliveryCharge)}
                    </td>
                    <td className="py-3.5 px-4 tabular-nums text-zinc-700">
                      ₹{Number(zone.minimumOrder).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 tabular-nums text-zinc-600">
                      {zone.estimatedDays}d
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          zone.isActive
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-zinc-100 text-zinc-500 border border-zinc-200'
                        }`}
                      >
                        {zone.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {isAdmin && (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditForm(zone)}
                            className="p-1.5 text-zinc-500 hover:text-zinc-950 hover:bg-zinc-100 rounded-lg transition-colors cursor-pointer"
                            title="Edit Zone"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(zone.id, zone.name)}
                            className="p-1.5 text-zinc-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title="Delete Zone"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          page={safeZonePage}
          totalPages={zoneTotalPages}
          totalItems={filteredZoneTotal}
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
      </div>

      <ZoneFormDrawer
        open={isFormOpen}
        editingZone={editingZone}
        onClose={() => {
          setIsFormOpen(false);
          setEditingZone(null);
        }}
        onSaved={() => {
          fetchZones();
          fetchDemandCount();
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Delivery Zone?"
        description="Are you sure you want to delete this delivery zone? Customers in its PIN codes will no longer be serviceable."
        targetLabel={deleteTarget?.name}
        confirmLabel="Delete Zone"
        isConfirming={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
