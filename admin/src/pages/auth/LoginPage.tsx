import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api/client.js';
import { useAdminAuthStore } from '../../store/authStore.js';
import { Store, Eye, EyeOff, ShieldCheck, Truck, Package } from 'lucide-react';
import { toast } from 'sonner';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { setUser } = useAdminAuthStore();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const response = await api.post('/auth/login', {
        identifier: identifier.trim(),
        password,
      });

      const { user, accessToken } = response.data?.data;
      if (user.role !== 'ADMIN' && user.role !== 'STAFF') {
        toast.error('Unauthorized: Customer accounts cannot access the admin panel.');
        return;
      }

      toast.success(`Welcome, ${user.name}!`);
      setUser(user, accessToken);
      navigate('/dashboard', { replace: true });
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Authentication failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f5f7] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-4xl bg-white rounded-2xl border border-zinc-200 shadow-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Brand Panel */}
        <div className="lg:col-span-5 bg-zinc-950 text-white p-8 sm:p-10 flex flex-col justify-between gap-8">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-amber-500 text-zinc-950 rounded-xl flex items-center justify-center shadow-xs">
                <Store className="w-5 h-5 stroke-[2.25]" />
              </div>
              <div>
                <p className="text-sm font-bold tracking-tight text-white">Grand Living</p>
                <p className="text-[10px] uppercase tracking-widest text-zinc-400 font-semibold">
                  Operations OS
                </p>
              </div>
            </div>

            <div className="pt-2 space-y-2">
              <h1 className="text-2xl font-bold tracking-tight text-white">
                Showroom &amp; Dispatch Console
              </h1>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Manage catalog SKUs, local fleet delivery zones, returns inspection, and warehouse stock in one place.
              </p>
            </div>
          </div>

          <div className="space-y-3 border-t border-zinc-800 pt-6 text-xs text-zinc-300">
            <div className="flex items-center gap-2.5">
              <Truck className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Local Tri-City Fleet &amp; COD Dispatch</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Package className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Live Stock, Waitlists &amp; Excel Import</span>
            </div>
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Role-Restricted Staff &amp; Admin Access</span>
            </div>
          </div>
        </div>

        {/* Right Sign-In Form */}
        <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-center">
          <div className="max-w-sm w-full mx-auto space-y-6">
            <div>
              <h2 className="text-xl font-bold text-zinc-950 tracking-tight">Sign in to continue</h2>
              <p className="text-xs text-zinc-500 mt-1">
                Enter your staff email or phone number and password
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-600 mb-1.5">
                  Email or Staff Phone
                </label>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="admin@grandlivingstore.com"
                  className="w-full text-sm px-3.5 py-2.5 bg-zinc-50 border border-zinc-200 text-zinc-900 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600 focus:bg-white transition-colors"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-600 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full text-sm px-3.5 py-2.5 pr-10 bg-zinc-50 border border-zinc-200 text-zinc-900 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600 focus:bg-white transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 p-1 cursor-pointer"
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-2.5 bg-zinc-950 hover:bg-zinc-800 text-white font-semibold rounded-xl text-sm transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
              >
                {isLoading ? 'Verifying Credentials...' : 'Sign In to Console'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
