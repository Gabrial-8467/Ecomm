import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../../services/api/client.js';
import { useAuthStore } from '../../store/authStore.js';
import { getSafeRedirect } from '../../utils/redirect.js';
import { toast } from 'sonner';
import { Eye, EyeOff } from 'lucide-react';

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = getSafeRedirect(searchParams.get('redirect'));
  const { setUser } = useAuthStore();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('+91');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [dpdpConsent, setDpdpConsent] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone || phone.length < 10) {
      toast.error('Please enter a valid phone number (e.g. +919876543210)');
      return;
    }
    if (!dpdpConsent) {
      toast.error('Please review and accept the DPDP Privacy Notice to create an account');
      return;
    }

    setIsLoading(true);
    try {
      const response = await api.post('/auth/register', {
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim() || undefined,
        password,
      });

      const { user, accessToken } = response.data?.data;
      toast.success('Account created successfully!');
      setUser(user, accessToken);
      navigate(redirect, { replace: true });
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Registration failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[75vh] flex items-center justify-center px-4 py-16">
      <div className="bg-white rounded-3xl border border-neutral-200/80 p-8 sm:p-10 max-w-md w-full shadow-2xl shadow-neutral-900/20 space-y-6">
        <div className="text-center space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-900">Create Account</h1>
          <p className="text-neutral-500 text-xs">
            Join to checkout with Cash on Delivery and manage your orders
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600 mb-1.5">
              Full Name
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Rahul Sharma"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full text-xs px-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl shadow-sm shadow-neutral-900/10 focus:outline-none focus:ring-1 focus:ring-neutral-900 focus:bg-white focus:shadow-md focus:shadow-neutral-900/15 transition-all text-neutral-900"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600 mb-1.5">
              Mobile Number (Required for Delivery)
            </label>
            <input
              type="tel"
              required
              placeholder="+919876543210"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full text-xs px-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl shadow-sm shadow-neutral-900/10 focus:outline-none focus:ring-1 focus:ring-neutral-900 focus:bg-white focus:shadow-md focus:shadow-neutral-900/15 transition-all text-neutral-900 font-mono"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600 mb-1.5">
              Email Address (Optional)
            </label>
            <input
              type="email"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full text-xs px-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl shadow-sm shadow-neutral-900/10 focus:outline-none focus:ring-1 focus:ring-neutral-900 focus:bg-white focus:shadow-md focus:shadow-neutral-900/15 transition-all text-neutral-900"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600 mb-1.5">
              Password (Min 6 characters)
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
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

          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-neutral-50 border border-neutral-200/80 text-[11px] text-neutral-600 leading-relaxed cursor-pointer">
            <input
              type="checkbox"
              required
              checked={dpdpConsent}
              onChange={(e) => setDpdpConsent(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded border-neutral-300 text-neutral-900 focus:ring-neutral-900 shrink-0"
            />
            <span>
              I consent to Grand Living collecting and processing my name, mobile number, and optional email for account management, order verification, and delivery under the{' '}
              <Link to="/privacy" className="text-neutral-900 font-semibold underline" target="_blank" rel="noopener noreferrer">
                DPDP Privacy Policy
              </Link>
              . I understand I may access or erase my data anytime.
            </span>
          </label>

          <button
            type="submit"
            disabled={isLoading || !dpdpConsent}
            className="w-full py-3.5 bg-neutral-900 hover:bg-neutral-800 text-white font-medium rounded-full text-xs uppercase tracking-wider transition-all shadow-lg shadow-neutral-900/25 hover:shadow-xl hover:shadow-neutral-900/30 disabled:bg-neutral-200 disabled:text-neutral-400 disabled:shadow-none"
          >
            {isLoading ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <div className="pt-4 border-t border-neutral-100 text-center text-xs text-neutral-500">
          Already have an account?{' '}
          <Link to={`/login?redirect=${encodeURIComponent(redirect)}`} className="text-neutral-900 font-semibold hover:underline">
            Sign in here
          </Link>
        </div>
      </div>
    </div>
  );
};

export default RegisterPage;
