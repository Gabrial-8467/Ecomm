import React, { useEffect, useMemo, useState } from 'react';
import { X, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../services/api/client.js';
import { DeliveryZone } from '../../types/index.js';
import { useEscapeKey } from '../../hooks/useEscapeKey.js';

export interface ZoneFormInitialValues {
  name?: string;
  city?: string;
  state?: string;
  pincodesInput?: string;
}

interface ZoneFormDrawerProps {
  open: boolean;
  editingZone: DeliveryZone | null;
  initialValues?: ZoneFormInitialValues | null;
  onClose: () => void;
  onSaved: () => void;
}

/**
 * Slide-over drawer for creating or editing a delivery zone and validating 6-digit PIN codes.
 */
export const ZoneFormDrawer: React.FC<ZoneFormDrawerProps> = ({
  open,
  editingZone,
  initialValues,
  onClose,
  onSaved,
}) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [name, setName] = useState('');
  const [city, setCity] = useState('Mohali');
  const [state, setState] = useState('Punjab');
  const [pincodesInput, setPincodesInput] = useState('');
  const [deliveryCharge, setDeliveryCharge] = useState(150);
  const [minimumOrder, setMinimumOrder] = useState(500);
  const [estimatedDays, setEstimatedDays] = useState(2);
  const [isActive, setIsActive] = useState(true);

  useEscapeKey(open && !isSubmitting, onClose);

  useEffect(() => {
    if (!open) return;

    if (editingZone) {
      setName(editingZone.name);
      setCity(editingZone.city);
      setState(editingZone.state);
      setPincodesInput(editingZone.pincodes.join(', '));
      setDeliveryCharge(Number(editingZone.deliveryCharge));
      setMinimumOrder(Number(editingZone.minimumOrder));
      setEstimatedDays(editingZone.estimatedDays);
      setIsActive(editingZone.isActive);
      return;
    }

    setName(initialValues?.name || '');
    setCity(initialValues?.city || 'Mohali');
    setState(initialValues?.state || 'Punjab');
    setPincodesInput(initialValues?.pincodesInput || '');
    setDeliveryCharge(150);
    setMinimumOrder(500);
    setEstimatedDays(2);
    setIsActive(true);
  }, [open, editingZone, initialValues]);

  const parsedFormPincodes = useMemo(() => {
    const tokens = pincodesInput
      .split(/[\s,]+/)
      .map((t) => t.trim())
      .filter(Boolean);
    const valid = Array.from(new Set(tokens.filter((t) => /^\d{6}$/.test(t))));
    const invalid = tokens.filter((t) => !/^\d{6}$/.test(t));
    return { valid, invalid };
  }, [pincodesInput]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const pincodes = parsedFormPincodes.valid;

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

    setIsSubmitting(true);
    try {
      if (editingZone) {
        await api.put(`/delivery/zones/${editingZone.id}`, payload);
        toast.success('Delivery zone updated successfully');
      } else {
        await api.post('/delivery/zones', payload);
        toast.success('Local delivery zone configured successfully');
      }
      onClose();
      onSaved();
    } catch (err: any) {
      toast.error(
        err.response?.data?.error?.message ||
          `Failed to ${editingZone ? 'update' : 'create'} delivery zone`
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-zinc-950/50 backdrop-blur-xs flex justify-end"
      onClick={() => !isSubmitting && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="zone-drawer-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white h-full shadow-2xl border-l border-zinc-200 flex flex-col"
      >
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 id="zone-drawer-title" className="text-base font-semibold text-zinc-950">
              {editingZone ? `Edit Zone — ${name || 'Territory'}` : 'Create Delivery Zone'}
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Configure serviceable 6-digit PINs, shipping fees, and delivery ETA
            </p>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Close drawer"
            className="p-1.5 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 rounded-lg transition-colors cursor-pointer disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Drawer Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            {/* Active Status Toggle */}
            <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-zinc-900">Territory Active Status</p>
                <p className="text-[11px] text-zinc-500">
                  Customers in active zones can check out and schedule delivery
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-800 cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="w-4 h-4 rounded border-zinc-300 text-amber-600 focus:ring-amber-500"
                />
                <span>{isActive ? 'Live' : 'Paused'}</span>
              </label>
            </div>

            {/* Location Identity */}
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-600 mb-1.5">
                  Zone Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Mohali Phase 1-11"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full text-xs px-3.5 py-2.5 bg-zinc-50 border border-zinc-200 text-zinc-900 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600 focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-600 mb-1.5">
                    City *
                  </label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full text-xs px-3.5 py-2.5 bg-zinc-50 border border-zinc-200 text-zinc-900 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-600 mb-1.5">
                    State *
                  </label>
                  <input
                    type="text"
                    required
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    className="w-full text-xs px-3.5 py-2.5 bg-zinc-50 border border-zinc-200 text-zinc-900 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600 focus:bg-white"
                  />
                </div>
              </div>
            </div>

            {/* PIN Codes Input + Live Validation Chips */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-600">
                  PIN Codes (Comma or Space Separated) *
                </label>
                <span className="text-[11px] font-semibold text-zinc-500 tabular-nums">
                  {parsedFormPincodes.valid.length} valid PIN(s)
                </span>
              </div>
              <textarea
                rows={3}
                required
                placeholder="e.g. 160055, 160059, 160062, 160070"
                value={pincodesInput}
                onChange={(e) => setPincodesInput(e.target.value)}
                className="w-full text-xs font-mono p-3 bg-zinc-50 border border-zinc-200 text-zinc-900 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600 focus:bg-white"
              />
              {parsedFormPincodes.valid.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {parsedFormPincodes.valid.map((pin) => (
                    <span
                      key={pin}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 font-mono text-[11px]"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      {pin}
                    </span>
                  ))}
                </div>
              )}
              {parsedFormPincodes.invalid.length > 0 && (
                <p className="text-[11px] text-amber-700 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Ignored incomplete entries (must be 6 digits):{' '}
                    <span className="font-mono">{parsedFormPincodes.invalid.join(', ')}</span>
                  </span>
                </p>
              )}
            </div>

            {/* Pricing & SLA */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-600 mb-1.5">
                  Fee (₹)
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  value={deliveryCharge}
                  onChange={(e) => setDeliveryCharge(Number(e.target.value))}
                  className="w-full text-xs px-3 py-2.5 bg-zinc-50 border border-zinc-200 text-zinc-900 rounded-lg focus:outline-none focus:border-amber-600 focus:bg-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-600 mb-1.5">
                  Min Order (₹)
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  value={minimumOrder}
                  onChange={(e) => setMinimumOrder(Number(e.target.value))}
                  className="w-full text-xs px-3 py-2.5 bg-zinc-50 border border-zinc-200 text-zinc-900 rounded-lg focus:outline-none focus:border-amber-600 focus:bg-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-600 mb-1.5">
                  ETA (Days)
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={estimatedDays}
                  onChange={(e) => setEstimatedDays(Number(e.target.value))}
                  className="w-full text-xs px-3 py-2.5 bg-zinc-50 border border-zinc-200 text-zinc-900 rounded-lg focus:outline-none focus:border-amber-600 focus:bg-white tabular-nums"
                />
              </div>
            </div>
          </div>

          {/* Drawer Footer */}
          <div className="px-6 py-4 border-t border-zinc-200 bg-zinc-50/80 flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 bg-white hover:bg-zinc-100 text-zinc-700 border border-zinc-200 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{editingZone ? 'Save Changes' : 'Create Delivery Zone'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
