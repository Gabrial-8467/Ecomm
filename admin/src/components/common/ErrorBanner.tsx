import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface ErrorBannerProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  isRetrying?: boolean;
  className?: string;
}

/**
 * Reusable inline error card with optional retry action for failed data fetches.
 */
export const ErrorBanner: React.FC<ErrorBannerProps> = ({
  title = 'Unable to load records',
  message,
  onRetry,
  isRetrying = false,
  className = '',
}) => {
  return (
    <div
      role="alert"
      className={`bg-rose-50/80 border border-rose-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${className}`}
    >
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-xl bg-white border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
          <AlertCircle className="w-4 h-4" />
        </div>
        <div>
          <p className="text-xs font-bold text-rose-900">{title}</p>
          <p className="text-xs text-rose-700 mt-0.5">{message}</p>
        </div>
      </div>

      {onRetry && (
        <button
          type="button"
          disabled={isRetrying}
          onClick={onRetry}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-white hover:bg-rose-100/70 text-rose-800 border border-rose-200 rounded-xl text-xs font-semibold transition-colors shrink-0 disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRetrying ? 'animate-spin' : ''}`} />
          <span>{isRetrying ? 'Retrying...' : 'Retry'}</span>
        </button>
      )}
    </div>
  );
};
