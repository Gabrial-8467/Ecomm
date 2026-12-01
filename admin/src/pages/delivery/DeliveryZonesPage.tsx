import React, { useEffect, useState } from 'react';
import { api } from '../../services/api/client.js';
import { DeliveryZone } from '../../types/index.js';
import { Pagination, paginateItems } from '../../components/common/Pagination.js';
import { Plus, Trash2, MapPin, Edit2 } from 'lucide-react';
import { toast } from 'sonner';

export const DeliveryZonesPage: React.FC = () => {
  const [zones, setZones] = useState<DeliveryZone[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(9);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form State
  const [name, setName] = useState('');
  const [city, setCity] = useState('Mohali');
  const [state, setState] = useState('Punjab');
  const [pincodesInput, setPincodesInput] = useState('');
  const [deliveryCharge, setDeliveryCharge] = useState(150);
  const [minimumOrder, setMinimumOrder] = useState(500);
  const [estimatedDays, setEstimatedDays] = useState(2);
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    fetchZones();
  }, []);

  async function fetchZones() {
    setIsLoading(true);
    try {
      const response = await api.get('/delivery/zones?includeInactive=true');
      setZones(response.data?.data || []);
    } catch (err) {
      console.error('Failed to load delivery zones:', err);
    } finally {
      setIsLoading(false);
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
    } catch (err: any) {
      toast.error(
        err.response?.data?.error?.message ||
          `Failed to ${editingId ? 'update' : 'create'} delivery zone`
      );
    }
  };

  const handleDelete = async (id: string, zoneName: string) => {
    if (!confirm(`Delete delivery zone ${zoneName}?`)) return;
    try {
      await api.delete(`/delivery/zones/${id}`);
      toast.success('Delivery zone removed');
      fetchZones();
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Failed to delete zone');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Local Delivery Zones</h1>
          <p className="text-xs text-slate-500 mt-1">
            Configure serviceable PIN codes, minimum order thresholds, and delivery charges
          </p>
        </div>

        {!isFormOpen && (
          <button
            onClick={openCreateForm}
            className="px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 w-fit"
          >
            <Plus className="w-4 h-4" />
            <span>Add Delivery Zone</span>
          </button>
        )}
      </div>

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
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {zones.length === 0 ? (
          <div className="col-span-full bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-400">
            <MapPin className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-600">No delivery zones configured</p>
            <p className="text-xs text-slate-400 mt-1">Add local PIN codes and delivery charges to enable dispatch.</p>
          </div>
        ) : (
          paginateItems(zones, page, pageSize).pagedItems.map((zone) => (
            <div
              key={zone.id}
              className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs hover:border-amber-300 transition-all group flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 flex items-center justify-center font-bold shrink-0">
                      <MapPin className="w-5 h-5 text-amber-700" />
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

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-medium text-slate-600 bg-slate-50/60 -mx-5 -mb-5 px-5 py-3 rounded-b-2xl">
                <span>Fee: <strong className="text-slate-900 font-bold">₹{Number(zone.deliveryCharge)}</strong></span>
                <span>Min Order: <strong className="text-slate-900 font-bold">₹{Number(zone.minimumOrder).toLocaleString('en-IN')}</strong></span>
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
    </div>
  );
};
