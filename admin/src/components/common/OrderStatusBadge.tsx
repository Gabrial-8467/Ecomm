import React from 'react';
import { Order } from '../../types/index.js';

const ORDER_STATUS_CONFIG: Record<
  Order['status'],
  { label: string; badgeClass: string; dotClass: string }
> = {
  DELIVERED: {
    label: 'Delivered',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dotClass: 'bg-emerald-500',
  },
  CANCELLED: {
    label: 'Cancelled',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
    dotClass: 'bg-rose-500',
  },
  RETURN_REQUESTED: {
    label: 'Return Requested',
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-300',
    dotClass: 'bg-amber-600',
  },
  RETURNED: {
    label: 'Returned & Restocked',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
    dotClass: 'bg-rose-600',
  },
  OUT_FOR_DELIVERY: {
    label: 'Out for Delivery',
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-200',
    dotClass: 'bg-blue-500',
  },
  CONFIRMED: {
    label: 'Confirmed',
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-200',
    dotClass: 'bg-amber-500',
  },
  PROCESSING: {
    label: 'Processing',
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-200',
    dotClass: 'bg-amber-500',
  },
  READY_FOR_DISPATCH: {
    label: 'Ready for Dispatch',
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-200',
    dotClass: 'bg-amber-500',
  },
  PLACED: {
    label: 'Placed (Pending)',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    dotClass: 'bg-slate-400',
  },
};

export const OrderStatusBadge: React.FC<{ status: Order['status'] }> = ({ status }) => {
  const config = ORDER_STATUS_CONFIG[status] || ORDER_STATUS_CONFIG.PLACED;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 border text-[11px] font-semibold rounded-full whitespace-nowrap ${config.badgeClass}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${config.dotClass}`} />
      <span>{config.label}</span>
    </span>
  );
};
