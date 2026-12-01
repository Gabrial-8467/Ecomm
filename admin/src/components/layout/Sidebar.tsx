import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  ShoppingBag,
  RotateCcw,
  Package,
  Layers,
  Truck,
  TrendingUp,
  TicketPercent,
  Users,
  LogOut,
  Store,
  Tags,
  Image as ImageIcon,
  MessageSquareQuote,
  X,
} from 'lucide-react';
import { useAdminAuthStore } from '../../store/authStore.js';
import { useEscapeKey } from '../../hooks/useEscapeKey.js';

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

const NAV_GROUPS = [
  {
    title: 'Overview',
    items: [{ to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    title: 'Fulfillment',
    items: [
      { to: '/orders', label: 'Orders & Dispatch', icon: ShoppingBag },
      { to: '/returns', label: 'Returns & Restocks', icon: RotateCcw },
      { to: '/delivery-zones', label: 'Delivery Zones', icon: Truck },
      { to: '/expansion-demand', label: 'Expansion Demand', icon: TrendingUp },
    ],
  },
  {
    title: 'Catalog',
    items: [
      { to: '/products', label: 'Products & SKUs', icon: Package },
      { to: '/categories-brands', label: 'Categories & Brands', icon: Tags },
      { to: '/inventory', label: 'Stock & Waitlist', icon: Layers },
      { to: '/banners', label: 'Homepage Banners', icon: ImageIcon },
    ],
  },
  {
    title: 'CRM & Growth',
    items: [
      { to: '/customers', label: 'Customers', icon: Users },
      { to: '/reviews', label: 'Reviews', icon: MessageSquareQuote },
      { to: '/coupons', label: 'Coupons & Promos', icon: TicketPercent },
    ],
  },
];

export const Sidebar: React.FC<SidebarProps> = ({ isOpen = false, onClose }) => {
  const { user, logout } = useAdminAuthStore();

  useEscapeKey(isOpen && Boolean(onClose), () => onClose?.());

  const initials = user?.name
    ? user.name
        .split(' ')
        .map((n) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'AD';

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-zinc-950/60 backdrop-blur-xs lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Admin navigation"
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-zinc-950 text-zinc-400 border-r border-zinc-800/90 flex flex-col justify-between h-screen shrink-0 shadow-2xl lg:shadow-none lg:sticky lg:top-0 lg:z-20 transition-transform duration-200 ease-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="min-h-0 flex-1 flex flex-col">
          {/* Brand Header */}
          <div className="px-4 h-14 border-b border-zinc-800/80 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-amber-500 flex items-center justify-center text-zinc-950 font-bold shrink-0">
                <Store className="w-4 h-4 stroke-[2.25]" />
              </div>
              <div className="min-w-0 leading-tight">
                <h1 className="font-bold text-white text-sm tracking-tight truncate">
                  Grand Living
                </h1>
                <p className="text-[10px] tracking-widest uppercase text-zinc-500 font-semibold">
                  Operations OS
                </p>
              </div>
            </div>

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close navigation menu"
                className="lg:hidden p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Navigation Groups */}
          <nav className="px-3 py-4 space-y-5 overflow-y-auto flex-1">
            {NAV_GROUPS.map((group) => (
              <div key={group.title} className="space-y-1">
                <p className="px-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-500">
                  {group.title}
                </p>
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        onClick={onClose}
                        className={({ isActive }) =>
                          `relative flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 ${
                            isActive
                              ? 'bg-white/[0.09] text-white font-semibold shadow-[inset_2px_0_0_0_#f59e0b]'
                              : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]'
                          }`
                        }
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>

        {/* User Footer */}
        <div className="p-3 border-t border-zinc-800/80 space-y-2 bg-zinc-950">
          <div className="px-2.5 py-2 bg-zinc-900/90 border border-zinc-800 rounded-xl flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-zinc-800 border border-zinc-700 text-amber-400 text-xs font-bold flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-white truncate">{user?.name}</p>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-[10px] font-semibold tracking-wider text-amber-400 uppercase">
                  {user?.role}
                </span>
                <span className="text-zinc-700">•</span>
                <span className="flex items-center gap-1 text-[10px] text-emerald-400 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  Online
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 bg-zinc-900 hover:bg-rose-950/60 text-zinc-400 hover:text-rose-300 border border-zinc-800 hover:border-rose-900/70 rounded-lg text-xs font-medium transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>
    </>
  );
};
