import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAdminAuthStore } from '../../store/authStore.js';
import { Shield, MapPin, Menu, Plus, ShoppingBag, ChevronRight } from 'lucide-react';

interface HeaderProps {
  onMenuClick?: () => void;
}

const ROUTE_TITLES: Array<{ prefix: string; section: string; title: string }> = [
  { prefix: '/dashboard', section: 'Overview', title: 'Showroom Dashboard' },
  { prefix: '/orders/', section: 'Fulfillment', title: 'Order Details' },
  { prefix: '/orders', section: 'Fulfillment', title: 'Orders & Dispatch' },
  { prefix: '/returns', section: 'Fulfillment', title: 'Returns & Restocks' },
  { prefix: '/delivery-zones', section: 'Fulfillment', title: 'Delivery Zones' },
  { prefix: '/expansion-demand', section: 'Fulfillment', title: 'Expansion Demand' },
  { prefix: '/products/create', section: 'Catalog', title: 'Create Product' },
  { prefix: '/products/', section: 'Catalog', title: 'Edit Product' },
  { prefix: '/products', section: 'Catalog', title: 'Products & SKUs' },
  { prefix: '/categories-brands', section: 'Catalog', title: 'Categories & Brands' },
  { prefix: '/inventory', section: 'Catalog', title: 'Stock & Waitlist' },
  { prefix: '/banners', section: 'Catalog', title: 'Homepage Banners' },
  { prefix: '/customers', section: 'CRM & Growth', title: 'Customers' },
  { prefix: '/reviews', section: 'CRM & Growth', title: 'Customer Reviews' },
  { prefix: '/coupons', section: 'CRM & Growth', title: 'Coupons & Promos' },
];

export const Header: React.FC<HeaderProps> = ({ onMenuClick }) => {
  const { user } = useAdminAuthStore();
  const { pathname } = useLocation();

  const currentRoute =
    ROUTE_TITLES.find((entry) => pathname.startsWith(entry.prefix)) || {
      section: 'Operations',
      title: 'Admin Console',
    };

  return (
    <header className="h-14 bg-white/95 backdrop-blur-md border-b border-zinc-200/90 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3 sticky top-0 z-10">
      {/* Left: Mobile Trigger & Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        {onMenuClick && (
          <button
            type="button"
            onClick={onMenuClick}
            aria-label="Open navigation menu"
            className="lg:hidden p-2 -ml-1 rounded-lg text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100 border border-zinc-200 transition-colors cursor-pointer"
          >
            <Menu className="w-4 h-4" />
          </button>
        )}

        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs min-w-0">
          <span className="hidden sm:inline text-zinc-400 font-medium">
            {currentRoute.section}
          </span>
          <ChevronRight className="hidden sm:inline w-3.5 h-3.5 text-zinc-300 shrink-0" />
          <span className="font-semibold text-zinc-900 truncate text-sm sm:text-xs">
            {currentRoute.title}
          </span>
        </nav>

        <span className="hidden xl:inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-500 bg-zinc-100 px-2.5 py-1 rounded-md border border-zinc-200/70 ml-2">
          <MapPin className="w-3 h-3 text-amber-600" />
          <span>Mohali Showroom • Sector 70</span>
        </span>
      </div>

      {/* Right: Quick Nav Shortcuts & Role Pill */}
      <div className="flex items-center gap-2 shrink-0">
        <Link
          to="/orders"
          className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100 border border-transparent hover:border-zinc-200 transition-colors"
        >
          <ShoppingBag className="w-3.5 h-3.5 text-zinc-500" />
          <span>Orders</span>
        </Link>

        <Link
          to="/products/create"
          className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-white transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Product</span>
        </Link>

        <div className="flex items-center gap-1.5 text-[11px] text-zinc-700 bg-zinc-100 border border-zinc-200/80 px-2.5 py-1.5 rounded-lg font-semibold">
          <Shield className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          <span>{user?.role}</span>
        </div>
      </div>
    </header>
  );
};
