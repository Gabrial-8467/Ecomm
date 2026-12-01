import React from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ArrowLeft, ShoppingBag } from 'lucide-react';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-20 sm:py-28 text-center">
      <Helmet>
        <title>Page Not Found | Grand Living</title>
        <meta name="robots" content="noindex" />
      </Helmet>
      <span className="text-[11px] font-semibold tracking-widest uppercase text-neutral-400">
        Error 404
      </span>
      <h1 className="mt-2 text-3xl sm:text-4xl font-semibold tracking-tight text-neutral-900">
        Page not found
      </h1>
      <p className="mt-3 text-sm text-neutral-500 leading-relaxed">
        The page you are looking for may have been moved, removed, or the link might be incorrect.
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-6 py-2.5 bg-neutral-900 hover:bg-neutral-800 text-white rounded-full text-xs font-medium uppercase tracking-wider transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Home</span>
        </Link>
        <Link
          to="/products"
          className="inline-flex items-center gap-2 px-6 py-2.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 rounded-full text-xs font-medium uppercase tracking-wider transition-colors"
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          <span>Browse Products</span>
        </Link>
      </div>
    </div>
  );
};

export default NotFoundPage;
