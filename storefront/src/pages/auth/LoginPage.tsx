import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../../services/api/client.js';
import { useAuthStore } from '../../store/authStore.js';
import { getSafeRedirect } from '../../utils/redirect.js';
import { toast } from 'sonner';
import { Eye, EyeOff } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const redirect = getSafeRedirect(searchParams.get('redirect'));
  const { setUser } = useAuthStore();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Forgot Password Modal State
  const [forgotModalOpen, setForgotModalOpen] = useState(false);
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [resetStep, setResetStep] = useState<'request' | 'set_new'>('request');

  useEffect(() => {
    const tokenParam = searchParams.get('resetToken');
    if (tokenParam) {
      setResetToken(tokenParam);
      setResetStep('set_new');
      setForgotModalOpen(true);
    }
  }, [searchParams]);

  const handleForgotRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotIdentifier.trim()) return;

    setIsResetting(true);
    try {
      const res = await api.post('/auth/forgot-password', {
        identifier: forgotIdentifier.trim(),
      });
      setResetToken('');
      setResetStep('set_new');
      toast.success(
        res.data?.message ||
          'If an account with a registered email exists, reset instructions have been sent.'
      );
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Failed to request password reset');
    } finally {
      setIsResetting(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetToken.trim() || !newPassword.trim()) return;

    setIsResetting(true);
    try {
      await api.post('/auth/reset-password', {
        resetToken: resetToken.trim(),
        newPassword: newPassword.trim(),
      });
      toast.success('Password updated successfully. Please sign in with your new password.');
      setForgotModalOpen(false);
      setResetStep('request');
      setResetToken('');
      setNewPassword('');
      if (searchParams.has('resetToken')) {
        const nextParams = new URLSearchParams(searchParams);
        nextParams.delete('resetToken');
        setSearchParams(nextParams, { replace: true });
      }
      if (forgotIdentifier.trim()) {
        setIdentifier(forgotIdentifier.trim());
      }
      setPassword('');
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Failed to reset password');
    } finally {
      setIsResetting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const response = await api.post('/auth/login', {
        identifier: identifier.trim(),
        password,
      });

      const { user, accessToken } = response.data?.data;
      if (user.role === 'ADMIN' || user.role === 'STAFF') {
        toast.error('Store administrators and staff must log in via the Admin portal.');
        return;
      }
      toast.success(`Welcome back, ${user.name}!`);
      setUser(user, accessToken);
      navigate(redirect, { replace: true });
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Login failed. Please check credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[75vh] flex items-center justify-center px-4 py-16">
      <div className="bg-white rounded-3xl border border-neutral-200/80 p-8 sm:p-10 max-w-md w-full shadow-2xl shadow-neutral-900/20 space-y-6">
        <div className="text-center space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-900">Sign In</h1>
          <p className="text-neutral-500 text-xs">
            Access your orders, addresses, and saved collections
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600 mb-1.5">
              Phone Number or Email
            </label>
            <input
              type="text"
              required
              placeholder="+919876543212 or customer@example.com"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="w-full text-xs px-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl shadow-sm shadow-neutral-900/10 focus:outline-none focus:ring-1 focus:ring-neutral-900 focus:bg-white focus:shadow-md focus:shadow-neutral-900/15 transition-all text-neutral-900"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
                Password
              </label>
              <button
                type="button"
                onClick={() => setForgotModalOpen(true)}
                className="text-[11px] text-neutral-500 hover:text-neutral-900 font-medium transition-colors"
              >
                Forgot Password?
              </button>
            </div>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full text-xs px-4 py-3 pr-10 bg-neutral-50 border border-neutral-200 rounded-xl shadow-sm shadow-neutral-900/10 focus:outline-none focus:ring-1 focus:ring-neutral-900 focus:bg-white focus:shadow-md focus:shadow-neutral-900/15 transition-all text-neutral-900"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 p-1"
                title={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3.5 bg-neutral-900 hover:bg-neutral-800 text-white font-medium rounded-full text-xs uppercase tracking-wider transition-all shadow-lg shadow-neutral-900/25 hover:shadow-xl hover:shadow-neutral-900/30 disabled:bg-neutral-200 disabled:text-neutral-400 disabled:shadow-none"
          >
            {isLoading ? 'Signing In...' : 'Sign In'}
          </button>
        </form>

        <div className="pt-2 border-t border-neutral-100 text-center text-xs text-neutral-500">
          Don't have an account yet?{' '}
          <Link to={`/register?redirect=${encodeURIComponent(redirect)}`} className="text-neutral-900 font-semibold hover:underline">
            Register here
          </Link>
        </div>
      </div>

      {/* Forgot Password Modal */}
      {forgotModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-950/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-7 sm:p-8 space-y-5 border border-neutral-200 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <h3 className="text-base font-semibold tracking-tight text-neutral-900">
                {resetStep === 'request' ? 'Reset Account Password' : 'Set New Secure Password'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setForgotModalOpen(false);
                  setResetStep('request');
                }}
                className="text-neutral-400 hover:text-neutral-900 p-1"
              >
                ✕
              </button>
            </div>

            {resetStep === 'request' ? (
              <form onSubmit={handleForgotRequest} className="space-y-4">
                <p className="text-xs text-neutral-500 leading-relaxed">
                  Enter your registered phone number or email address. If your account has a registered email, we'll send password reset instructions to it.
                </p>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600 mb-1">
                    Phone Number or Email
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="+919876543212 or email@example.com"
                    value={forgotIdentifier}
                    onChange={(e) => setForgotIdentifier(e.target.value)}
                    className="w-full text-xs px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-900"
                  />
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setForgotModalOpen(false)}
                    className="flex-1 py-2.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 font-medium rounded-full text-xs transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isResetting}
                    className="flex-1 py-2.5 bg-neutral-900 hover:bg-neutral-800 text-white font-medium rounded-full text-xs uppercase tracking-wider transition-colors disabled:opacity-50"
                  >
                    {isResetting ? 'Sending...' : 'Send Reset Email'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleResetSubmit} className="space-y-4">
                <p className="text-xs text-neutral-700 bg-neutral-50 p-3 rounded-2xl border border-neutral-200 leading-relaxed">
                  Check your registered email for the password reset link or token, then enter it below with your new password.
                </p>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600 mb-1">
                    Reset Token
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Paste reset token from your email"
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    className="w-full text-xs font-mono px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-900"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600 mb-1">
                    New Password (Min. 6 characters)
                  </label>
                  <div className="relative">
                    <input
                      type={showNewPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      placeholder="Enter new password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full text-xs px-4 py-2.5 pr-10 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-900"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 p-1"
                      title={showNewPassword ? 'Hide password' : 'Show password'}
                    >
                      {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setResetStep('request')}
                    className="flex-1 py-2.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 font-medium rounded-full text-xs transition-colors"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={isResetting}
                    className="flex-1 py-2.5 bg-neutral-900 hover:bg-neutral-800 text-white font-medium rounded-full text-xs uppercase tracking-wider transition-colors disabled:opacity-50"
                  >
                    {isResetting ? 'Saving...' : 'Update Password'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default LoginPage;
