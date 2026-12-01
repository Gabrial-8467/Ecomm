import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AdminLayout } from '../components/layout/AdminLayout.js';
import { LoginPage } from '../pages/auth/LoginPage.js';
import { DashboardPage } from '../pages/dashboard/DashboardPage.js';
import { ProductsListPage } from '../pages/products/ProductsListPage.js';
import { CreateProductPage } from '../pages/products/CreateProductPage.js';
import { EditProductPage } from '../pages/products/EditProductPage.js';
import { InventoryPage } from '../pages/inventory/InventoryPage.js';
import { OrdersListPage } from '../pages/orders/OrdersListPage.js';
import { OrderDetailPage } from '../pages/orders/OrderDetailPage.js';
import { ReturnsPage } from '../pages/orders/ReturnsPage.js';
import { DeliveryZonesPage } from '../pages/delivery/DeliveryZonesPage.js';
import { ExpansionDemandPage } from '../pages/delivery/ExpansionDemandPage.js';
import { CouponsPage } from '../pages/coupons/CouponsPage.js';
import { CustomersPage } from '../pages/customers/CustomersPage.js';
import { CategoriesBrandsPage } from '../pages/categories/CategoriesBrandsPage.js';
import { BannersPage } from '../pages/banners/BannersPage.js';
import { ReviewsPage } from '../pages/reviews/ReviewsPage.js';
import { useAdminAuthStore } from '../store/authStore.js';

/**
 * Redirects already-authenticated admin/staff users away from the admin login page.
 */
const AdminGuestOnlyRoute: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { isAuthenticated, isLoading, user } = useAdminAuthStore();

  if (isLoading && isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-amber-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (isAuthenticated && (user?.role === 'ADMIN' || user?.role === 'STAFF')) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      <Route path="/login" element={<AdminGuestOnlyRoute><LoginPage /></AdminGuestOnlyRoute>} />

      <Route element={<AdminLayout />}>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/products" element={<ProductsListPage />} />
        <Route path="/products/create" element={<CreateProductPage />} />
        <Route path="/products/:id" element={<EditProductPage />} />
        <Route path="/categories-brands" element={<CategoriesBrandsPage />} />
        <Route path="/banners" element={<BannersPage />} />
        <Route path="/inventory" element={<InventoryPage />} />
        <Route path="/orders" element={<OrdersListPage />} />
        <Route path="/orders/:orderNumber" element={<OrderDetailPage />} />
        <Route path="/returns" element={<ReturnsPage />} />
        <Route path="/delivery-zones" element={<DeliveryZonesPage />} />
        <Route path="/expansion-demand" element={<ExpansionDemandPage />} />
        <Route path="/coupons" element={<CouponsPage />} />
        <Route path="/customers" element={<CustomersPage />} />
        <Route path="/reviews" element={<ReviewsPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
};
