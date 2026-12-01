import React from 'react';
import { Routes, Route, Navigate, useSearchParams } from 'react-router-dom';
import { HomePage } from '../pages/home/HomePage.js';
import { ProductsPage } from '../pages/products/ProductsPage.js';
import { ProductDetailPage } from '../pages/products/ProductDetailPage.js';
import { CartPage } from '../pages/cart/CartPage.js';
import { CheckoutPage } from '../pages/checkout/CheckoutPage.js';
import { OrderSuccessPage } from '../pages/orders/OrderSuccessPage.js';
import { MyOrdersPage } from '../pages/orders/MyOrdersPage.js';
import { WishlistPage } from '../pages/wishlist/WishlistPage.js';
import { AccountPage } from '../pages/account/AccountPage.js';
import { LoginPage } from '../pages/auth/LoginPage.js';
import { RegisterPage } from '../pages/auth/RegisterPage.js';
import { LegalPage } from '../pages/legal/LegalPage.js';
import { ComparePage } from '../pages/products/ComparePage.js';
import { NotFoundPage } from '../pages/NotFoundPage.js';
import { useAuthStore } from '../store/authStore.js';
import { getSafeRedirect } from '../utils/redirect.js';

/**
 * Prevents authenticated customer sessions from viewing guest-only auth pages.
 */
const GuestOnlyRoute: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { isAuthenticated, isLoading, user } = useAuthStore();
  const [searchParams] = useSearchParams();

  if (isLoading && isAuthenticated) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-7 h-7 border-2 border-neutral-900 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (isAuthenticated && user && user.role !== 'ADMIN' && user.role !== 'STAFF') {
    return <Navigate to={getSafeRedirect(searchParams.get('redirect'))} replace />;
  }

  return children;
};

export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/products" element={<ProductsPage />} />
      <Route path="/products/:slug" element={<ProductDetailPage />} />
      <Route path="/compare" element={<ComparePage />} />
      <Route path="/cart" element={<CartPage />} />
      <Route path="/checkout" element={<CheckoutPage />} />
      <Route path="/wishlist" element={<WishlistPage />} />
      <Route path="/account" element={<AccountPage />} />
      <Route path="/orders/:orderNumber" element={<OrderSuccessPage />} />
      <Route path="/orders" element={<MyOrdersPage />} />
      <Route path="/login" element={<GuestOnlyRoute><LoginPage /></GuestOnlyRoute>} />
      <Route path="/register" element={<GuestOnlyRoute><RegisterPage /></GuestOnlyRoute>} />
      <Route path="/privacy" element={<LegalPage />} />
      <Route path="/terms" element={<LegalPage />} />
      <Route path="/shipping-returns" element={<LegalPage />} />
      <Route path="/warranty" element={<LegalPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
};
