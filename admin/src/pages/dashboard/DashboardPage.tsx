import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api/client.js';
import { DashboardMetrics } from '../../types/index.js';
import { OrderStatusBadge } from '../../components/common/OrderStatusBadge.js';
import { ErrorBanner } from '../../components/common/ErrorBanner.js';
import {
  IndianRupee,
  ShoppingBag,
  Clock,
  AlertTriangle,
  Truck,
  ArrowRight,
  TrendingUp,
  ArrowUpRight,
  Package,
} from 'lucide-react';

export const DashboardPage: React.FC = () => {
  const [data, setData] = useState<DashboardMetrics | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  async function fetchDashboard() {
    setIsLoading(true);
    setLoadError(null);
    try {
      const response = await api.get('/dashboard');
      setData(response.data?.data);
    } catch (err: any) {
      console.error('Failed to load dashboard metrics:', err);
      setLoadError(err.response?.data?.error?.message || 'Could not fetch showroom metrics. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    fetchDashboard();
  }, []);

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-9 bg-zinc-200 rounded-lg w-56" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 bg-white rounded-xl border border-zinc-200" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 h-80 bg-white rounded-xl border border-zinc-200" />
          <div className="h-80 bg-white rounded-xl border border-zinc-200" />
        </div>
      </div>
    );
  }

  if (loadError || !data) {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-zinc-950 tracking-tight">Showroom Overview</h1>
          <p className="text-xs text-zinc-500 mt-1">
            Real-time sales, order fulfillment, and local stock alerts
          </p>
        </div>
        <ErrorBanner
          title="Dashboard metrics unavailable"
          message={loadError || 'No dashboard data returned from server.'}
          onRetry={fetchDashboard}
          isRetrying={isLoading}
        />
      </div>
    );
  }

  const kpis = data.kpis;
  const maxRevenue =
    data.salesTrend && data.salesTrend.length > 0
      ? Math.max(...data.salesTrend.map((d) => d.revenue), 1000)
      : 1000;
  const midRevenue = Math.round(maxRevenue / 2);

  return (
    <div className="space-y-6">
      {/* Page Title & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-zinc-950 tracking-tight">
            Showroom Overview
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Real-time sales performance, fulfillment queue, and inventory health
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/inventory?lowStock=true"
            className="px-3.5 py-2 bg-white hover:bg-zinc-50 text-zinc-700 border border-zinc-200 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5"
          >
            <Package className="w-3.5 h-3.5 text-zinc-500" />
            <span>Stock Alerts ({kpis.lowStockCount})</span>
          </Link>
          <Link
            to="/orders"
            className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-2 shadow-2xs"
          >
            <Truck className="w-3.5 h-3.5 text-amber-400" />
            <span>Process Pending Orders ({kpis.pendingOrders})</span>
          </Link>
        </div>
      </div>

      {/* Unified KPI Metric Bar */}
      <div className="bg-white rounded-xl border border-zinc-200 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200 overflow-hidden">
        {/* Gross Revenue */}
        <div className="p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Gross Revenue
            </span>
            <IndianRupee className="w-4 h-4 text-emerald-600" />
          </div>
          <div>
            <div className="text-2xl font-bold text-zinc-950 tracking-tight tabular-nums">
              ₹{kpis.totalRevenue.toLocaleString('en-IN')}
            </div>
            <p className="text-[11px] text-emerald-700 font-medium mt-1 flex items-center gap-1">
              <TrendingUp className="w-3 h-3" />
              <span>Delivered &amp; active dispatch total</span>
            </p>
          </div>
        </div>

        {/* Total Orders */}
        <div className="p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Total Orders
            </span>
            <ShoppingBag className="w-4 h-4 text-blue-600" />
          </div>
          <div>
            <div className="text-2xl font-bold text-zinc-950 tracking-tight tabular-nums">
              {kpis.totalOrders}
            </div>
            <p className="text-[11px] text-zinc-500 mt-1 tabular-nums">
              <span className="text-emerald-700 font-semibold">{kpis.deliveredOrders} delivered</span>
              <span className="mx-1.5 text-zinc-300">•</span>
              <span>{kpis.cancelledOrders} cancelled</span>
            </p>
          </div>
        </div>

        {/* Pending Dispatch */}
        <div className="p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Pending Confirmation
            </span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div>
            <div className="text-2xl font-bold text-amber-700 tracking-tight tabular-nums">
              {kpis.pendingOrders}
            </div>
            <Link
              to="/orders"
              className="text-[11px] text-zinc-600 hover:text-zinc-950 font-medium mt-1 inline-flex items-center gap-1"
            >
              <span>Review fulfillment queue</span>
              <ArrowUpRight className="w-3 h-3" />
            </Link>
          </div>
        </div>

        {/* Low Stock Warning */}
        <div className="p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Low Stock SKUs
            </span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <div>
            <div className="text-2xl font-bold text-rose-600 tracking-tight tabular-nums">
              {kpis.lowStockCount}
            </div>
            <Link
              to="/inventory?lowStock=true"
              className="text-[11px] text-amber-700 hover:text-amber-800 font-semibold mt-1 inline-flex items-center gap-1"
            >
              <span>Inspect items below threshold</span>
              <ArrowUpRight className="w-3 h-3" />
            </Link>
          </div>
        </div>
      </div>

      {/* Analytics Row: 14-Day Revenue Chart + Pipeline Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Sales Chart */}
        <div className="lg:col-span-2 bg-white p-5 sm:p-6 rounded-xl border border-zinc-200/90 flex flex-col justify-between gap-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-zinc-100">
            <div>
              <h2 className="font-semibold text-zinc-950 text-sm">
                Revenue &amp; Order Trend
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">Last 14 days daily sales volume</p>
            </div>
            <div className="flex items-center gap-4 text-[11px] font-medium text-zinc-500">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-zinc-900 inline-block" />
                Daily Revenue
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 inline-block" />
                Hover Highlight
              </span>
            </div>
          </div>

          {data.salesTrend && data.salesTrend.length > 0 ? (
            <div className="space-y-3">
              <div className="flex gap-3">
                {/* Y-axis scale */}
                <div className="hidden sm:flex flex-col justify-between text-[10px] font-mono tabular-nums text-zinc-400 py-1 text-right w-14 shrink-0">
                  <span>₹{maxRevenue.toLocaleString('en-IN')}</span>
                  <span>₹{midRevenue.toLocaleString('en-IN')}</span>
                  <span>₹0</span>
                </div>

                {/* Plot Area */}
                <div className="relative flex-1 h-52 flex items-end gap-1.5 sm:gap-2.5 border-b border-zinc-200 pt-6">
                  {/* Dashed Gridlines */}
                  <div className="absolute inset-x-0 top-6 border-t border-dashed border-zinc-200/80 pointer-events-none" />
                  <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-zinc-200/80 pointer-events-none" />

                  {data.salesTrend.map((day, idx) => {
                    const heightPct = Math.max(
                      Math.round((day.revenue / maxRevenue) * 100),
                      day.revenue > 0 ? 6 : 2
                    );
                    return (
                      <div
                        key={idx}
                        className="flex-1 flex flex-col items-center h-full justify-end group relative z-10"
                      >
                        {/* Tooltip */}
                        <div className="opacity-0 group-hover:opacity-100 transition-opacity absolute -top-12 z-20 bg-zinc-950 text-white text-[10px] py-1.5 px-2.5 rounded-lg shadow-lg pointer-events-none whitespace-nowrap border border-zinc-800">
                          <p className="font-semibold text-zinc-300">{day.label}</p>
                          <p className="font-bold text-amber-400 tabular-nums">
                            ₹{day.revenue.toLocaleString('en-IN')}
                          </p>
                          <p className="text-zinc-400">
                            {day.orders} {day.orders === 1 ? 'order' : 'orders'}
                          </p>
                        </div>

                        <div
                          style={{ height: `${heightPct}%` }}
                          className={`w-full max-w-[26px] rounded-t-[4px] transition-colors ${
                            day.revenue > 0
                              ? 'bg-zinc-900 group-hover:bg-amber-600'
                              : 'bg-zinc-100'
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* X-axis Labels */}
              <div className="flex gap-3">
                <div className="hidden sm:block w-14 shrink-0" />
                <div className="flex-1 flex items-center justify-between gap-1 text-[10px] font-medium text-zinc-400">
                  {data.salesTrend.map((day, idx) => (
                    <span key={idx} className="flex-1 text-center truncate">
                      {idx % 2 === 0 ? day.label : ''}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="py-14 text-center text-xs text-zinc-400">
              No sales trend data recorded yet
            </div>
          )}
        </div>

        {/* Pipeline Breakdown & Top Products */}
        <div className="bg-white p-5 sm:p-6 rounded-xl border border-zinc-200/90 space-y-6">
          <div>
            <h2 className="font-semibold text-zinc-950 text-sm">Fulfillment Pipeline</h2>
            <p className="text-xs text-zinc-500 mt-0.5">Order distribution across stages</p>

            <div className="mt-4 space-y-3">
              {data.statusBreakdown && data.statusBreakdown.length > 0 ? (
                data.statusBreakdown.map((item, idx) => {
                  const pct = Math.round((item.count / (data.kpis.totalOrders || 1)) * 100);
                  const isPending = item.status === 'PLACED' || item.status === 'CONFIRMED';
                  const isDone = item.status === 'DELIVERED';
                  const isIssue =
                    item.status === 'CANCELLED' ||
                    item.status === 'RETURNED' ||
                    item.status === 'RETURN_REQUESTED';
                  return (
                    <div key={idx} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-700 font-medium capitalize">
                          {item.status.replace(/_/g, ' ').toLowerCase()}
                        </span>
                        <span className="font-semibold text-zinc-950 tabular-nums">
                          {item.count}{' '}
                          <span className="text-zinc-400 font-normal">({pct}%)</span>
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-zinc-100 rounded-full overflow-hidden">
                        <div
                          style={{ width: `${pct}%` }}
                          className={`h-full rounded-full ${
                            isDone
                              ? 'bg-emerald-500'
                              : isIssue
                                ? 'bg-rose-500'
                                : isPending
                                  ? 'bg-amber-500'
                                  : 'bg-blue-500'
                          }`}
                        />
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="text-xs text-zinc-400">No orders recorded</p>
              )}
            </div>
          </div>

          {data.topSellingProducts && data.topSellingProducts.length > 0 && (
            <div className="pt-4 border-t border-zinc-100">
              <h3 className="font-semibold text-zinc-950 text-xs uppercase tracking-wider mb-3">
                Top Products
              </h3>
              <div className="space-y-2.5">
                {data.topSellingProducts.map((p, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-zinc-700 truncate font-medium" title={p.name}>
                      <span className="text-zinc-400 font-mono mr-1.5">{idx + 1}.</span>
                      {p.name}
                    </span>
                    <span className="font-semibold text-zinc-950 shrink-0 tabular-nums">
                      {p.quantitySold} <span className="text-zinc-400 font-normal">•</span>{' '}
                      <span className="text-amber-700">₹{p.revenueGenerated.toLocaleString('en-IN')}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Recent Orders Table */}
      <div className="bg-white rounded-xl border border-zinc-200/90 overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200/80 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-zinc-950 text-sm">Recent Orders</h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Latest pickup and home delivery requests
            </p>
          </div>
          <Link
            to="/orders"
            className="text-xs font-semibold text-zinc-700 hover:text-zinc-950 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-zinc-100 transition-colors"
          >
            <span>View all</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-zinc-700">
            <thead className="bg-zinc-50 border-b border-zinc-200 uppercase font-semibold text-[10px] tracking-wider text-zinc-500">
              <tr>
                <th className="py-3 px-4 w-14">#</th>
                <th className="py-3 px-4">Order</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Items</th>
                <th className="py-3 px-4">Total</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 font-medium">
              {data.recentOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-zinc-400">
                    No orders placed yet.
                  </td>
                </tr>
              ) : (
                data.recentOrders.map((order, idx) => (
                  <tr key={order.id} className="hover:bg-zinc-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono tabular-nums text-zinc-400">{idx + 1}</td>
                    <td className="py-3 px-4 font-mono font-semibold text-zinc-950">
                      #{order.orderNumber}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-zinc-900">{order.customerName}</p>
                      <p className="text-zinc-500 text-[11px] font-mono">{order.customerPhone}</p>
                    </td>
                    <td className="py-3 px-4 text-zinc-600 tabular-nums">
                      {order.items?.length || 0} items
                    </td>
                    <td className="py-3 px-4 font-semibold tabular-nums text-zinc-950">
                      ₹{Number(order.totalAmount).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4">
                      <OrderStatusBadge status={order.status} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Link
                        to={`/orders/${order.orderNumber}`}
                        className="px-3 py-1.5 bg-white hover:bg-zinc-100 text-zinc-800 rounded-lg text-xs font-semibold inline-block transition-colors border border-zinc-200"
                      >
                        Fulfill
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
