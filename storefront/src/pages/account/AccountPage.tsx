import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore.js';
import { useWishlistStore } from '../../store/wishlistStore.js';
import { api } from '../../services/api/client.js';
import { Address } from '../../types/index.js';
import {
  MapPin,
  ShoppingBag,
  Heart,
  Plus,
  Trash2,
  CheckCircle2,
  LogOut,
  Phone,
  Mail,
  Lock,
  KeyRound,
  Edit2,
  Eye,
  EyeOff,
  AlertTriangle,
  Loader2,
  X,
  Download,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';

export const AccountPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, isAuthenticated, logout, setUser } = useAuthStore();
  const { items: wishlistItems } = useWishlistStore();

  const [activeTab, setActiveTab] = useState<'profile' | 'addresses' | 'security'>('profile');
  const [deleteAddressId, setDeleteAddressId] = useState<string | null>(null);
  const [isDeletingAddress, setIsDeletingAddress] = useState(false);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loadingAddresses, setLoadingAddresses] = useState(true);
  const [ordersCount, setOrdersCount] = useState<number | null>(null);

  // Profile Edit State
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editName, setEditName] = useState(user?.name || '');
  const [editEmail, setEditEmail] = useState(user?.email || '');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Change Password State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  // DPDP Data Rights State
  const [isExportingData, setIsExportingData] = useState(false);
  const [deleteAccountModalOpen, setDeleteAccountModalOpen] = useState(false);
  const [deleteAccountPassword, setDeleteAccountPassword] = useState('');
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  // Address Modal/Form State
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [landmark, setLandmark] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [pincode, setPincode] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login?redirect=/account');
      return;
    }
    loadData();
  }, [isAuthenticated]);

  const openAddModal = () => {
    setEditingAddressId(null);
    setFullName('');
    setPhone('');
    setAddressLine1('');
    setAddressLine2('');
    setLandmark('');
    setCity('');
    setState('');
    setPincode('');
    setIsDefault(addresses.length === 0);
    setShowAddModal(true);
  };

  const openEditModal = (addr: Address) => {
    setEditingAddressId(addr.id);
    setFullName(addr.fullName);
    setPhone(addr.phone);
    setAddressLine1(addr.addressLine1);
    setAddressLine2(addr.addressLine2 || '');
    setLandmark(addr.landmark || '');
    setCity(addr.city);
    setState(addr.state);
    setPincode(addr.pincode);
    setIsDefault(addr.isDefault);
    setShowAddModal(true);
  };

  const loadData = async () => {
    try {
      setLoadingAddresses(true);
      const [addrRes, ordersRes] = await Promise.all([
        api.get('/addresses'),
        api.get('/orders', { params: { page: 1, limit: 1 } }),
      ]);
      setAddresses(addrRes.data?.data || []);
      setOrdersCount(ordersRes.data?.pagination?.total ?? (ordersRes.data?.data?.length || 0));
    } catch (err) {
      console.error('Failed to load customer profile info:', err);
    } finally {
      setLoadingAddresses(false);
    }
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !phone.trim() || !addressLine1.trim() || !pincode.trim()) {
      toast.error('Please fill all mandatory address fields');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        fullName: fullName.trim(),
        phone: phone.trim(),
        addressLine1: addressLine1.trim(),
        addressLine2: addressLine2.trim() || undefined,
        landmark: landmark.trim() || undefined,
        city: city.trim(),
        state: state.trim(),
        pincode: pincode.trim(),
        isDefault,
      };

      if (editingAddressId) {
        await api.put(`/addresses/${editingAddressId}`, payload);
        toast.success('Address updated successfully!');
      } else {
        await api.post('/addresses', payload);
        toast.success('Address saved successfully!');
      }

      setShowAddModal(false);
      setEditingAddressId(null);
      loadData();
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Failed to save address');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSetDefault = async (addressId: string) => {
    try {
      await api.put(`/addresses/${addressId}`, { isDefault: true });
      toast.success('Default delivery address updated');
      loadData();
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Failed to set default address');
    }
  };

  const handleDeleteAddress = (addressId: string) => {
    setDeleteAddressId(addressId);
  };

  const confirmDeleteAddress = async () => {
    if (!deleteAddressId) return;
    setIsDeletingAddress(true);
    try {
      await api.delete(`/addresses/${deleteAddressId}`);
      toast.success('Address removed');
      setDeleteAddressId(null);
      loadData();
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Failed to remove address');
    } finally {
      setIsDeletingAddress(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    toast.success('Logged out successfully');
    navigate('/');
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) {
      toast.error('Name cannot be empty');
      return;
    }

    setIsSavingProfile(true);
    try {
      const response = await api.patch('/auth/profile', {
        name: editName.trim(),
        email: editEmail.trim() || null,
      });
      const updatedUser = response.data?.data;
      if (updatedUser) {
        setUser(updatedUser);
      }
      setIsEditingProfile(false);
      toast.success('Profile details updated successfully');
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Failed to update profile');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast.error('New password must be at least 6 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('New passwords do not match');
      return;
    }

    setIsChangingPassword(true);
    try {
      await api.post('/auth/change-password', {
        currentPassword,
        newPassword,
      });
      toast.success('Password changed successfully! Keep it safe.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Failed to change password');
    } finally {
      setIsChangingPassword(false);
    }
  };

  if (!user) return null;

  return (
    <div className="max-w-[1720px] w-full mx-auto px-4 sm:px-6 lg:px-8 xl:px-12 py-10 sm:py-16 space-y-10">
      {/* Header Profile Card */}
      <div className="bg-white rounded-3xl border border-neutral-200/80 p-7 sm:p-8 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
        <div className="flex items-center gap-5">
          <div className="w-14 h-14 rounded-full bg-neutral-900 text-white font-semibold text-lg flex items-center justify-center">
            {user.name ? user.name[0].toUpperCase() : 'U'}
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-neutral-900">{user.name}</h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-neutral-100 text-neutral-600">
                {user.role}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-neutral-500">
              {user.email && (
                <span className="flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5" />
                  {user.email}
                </span>
              )}
              {user.phone && (
                <span className="flex items-center gap-1.5 font-mono">
                  <Phone className="w-3.5 h-3.5" />
                  {user.phone}
                </span>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="px-4 py-2 text-neutral-500 hover:text-neutral-900 bg-neutral-100 hover:bg-neutral-200 rounded-full text-xs font-medium transition-colors flex items-center gap-1.5 self-start sm:self-auto"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>

      {/* Quick Overview Badges */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Link
          to="/orders"
          className="bg-white p-6 rounded-3xl border border-neutral-200/80 shadow-xs hover:border-neutral-900 transition-all flex items-center justify-between"
        >
          <div className="space-y-1">
            <span className="text-[10px] font-semibold uppercase tracking-widest text-neutral-400">Order History</span>
            <p className="text-2xl font-bold tracking-tight text-neutral-900">
              {ordersCount !== null ? ordersCount : '—'}
            </p>
          </div>
          <div className="w-10 h-10 rounded-full bg-neutral-100 text-neutral-700 flex items-center justify-center">
            <ShoppingBag className="w-4 h-4 stroke-[1.8]" />
          </div>
        </Link>

        <button
          type="button"
          onClick={() => setActiveTab('addresses')}
          className="bg-white p-6 rounded-3xl border border-neutral-200/80 shadow-xs hover:border-neutral-900 transition-all flex items-center justify-between text-left"
        >
          <div className="space-y-1">
            <span className="text-[10px] font-semibold uppercase tracking-widest text-neutral-400">Saved Addresses</span>
            <p className="text-2xl font-bold tracking-tight text-neutral-900">{addresses.length}</p>
          </div>
          <div className="w-10 h-10 rounded-full bg-neutral-100 text-neutral-700 flex items-center justify-center">
            <MapPin className="w-4 h-4 stroke-[1.8]" />
          </div>
        </button>

        <Link
          to="/wishlist"
          className="bg-white p-6 rounded-3xl border border-neutral-200/80 shadow-xs hover:border-neutral-900 transition-all flex items-center justify-between"
        >
          <div className="space-y-1">
            <span className="text-[10px] font-semibold uppercase tracking-widest text-neutral-400">Wishlist</span>
            <p className="text-2xl font-bold tracking-tight text-neutral-900">{wishlistItems.length}</p>
          </div>
          <div className="w-10 h-10 rounded-full bg-neutral-100 text-neutral-700 flex items-center justify-center">
            <Heart className="w-4 h-4 stroke-[1.8]" />
          </div>
        </Link>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap border-b border-neutral-200 gap-6">
        <button
          type="button"
          onClick={() => setActiveTab('profile')}
          className={`pb-3 text-xs font-semibold uppercase tracking-wider transition-all relative ${
            activeTab === 'profile'
              ? 'text-neutral-900 border-b-2 border-neutral-900'
              : 'text-neutral-400 hover:text-neutral-900'
          }`}
        >
          Profile Details
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('addresses')}
          className={`pb-3 text-xs font-semibold uppercase tracking-wider transition-all relative ${
            activeTab === 'addresses'
              ? 'text-neutral-900 border-b-2 border-neutral-900'
              : 'text-neutral-400 hover:text-neutral-900'
          }`}
        >
          Address Book ({addresses.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('security')}
          className={`pb-3 text-xs font-semibold uppercase tracking-wider transition-all relative flex items-center gap-1.5 ${
            activeTab === 'security'
              ? 'text-neutral-900 border-b-2 border-neutral-900'
              : 'text-neutral-400 hover:text-neutral-900'
          }`}
        >
          <Lock className="w-3.5 h-3.5" />
          <span>Security & Password</span>
        </button>
      </div>

      {/* Profile Details Tab Content */}
      {activeTab === 'profile' && (
        <div className="bg-white rounded-3xl border border-neutral-200/80 p-7 sm:p-8 space-y-6 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-neutral-900">Personal Information</h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Your verified profile for showroom deliveries and order updates
              </p>
            </div>
            {!isEditingProfile && (
              <button
                type="button"
                onClick={() => {
                  setEditName(user.name);
                  setEditEmail(user.email || '');
                  setIsEditingProfile(true);
                }}
                className="px-4 py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 rounded-full text-xs font-medium transition-colors flex items-center gap-1.5"
              >
                <Edit2 className="w-3.5 h-3.5 text-neutral-600" />
                <span>Edit Profile</span>
              </button>
            )}
          </div>

          {isEditingProfile ? (
            <form onSubmit={handleUpdateProfile} className="max-w-xl space-y-4">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600 mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-medium text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-900"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600 mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  placeholder="your.email@example.com"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-medium text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-900"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-400 mb-1.5">
                  Primary Mobile Number (Verified)
                </label>
                <input
                  type="text"
                  disabled
                  value={user.phone || ''}
                  className="w-full px-4 py-2.5 bg-neutral-100 border border-neutral-200 rounded-xl text-xs font-mono text-neutral-500 cursor-not-allowed"
                />
                <p className="text-[10px] text-neutral-400 mt-1">Mobile number is linked to order verification and cannot be modified.</p>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditingProfile(false)}
                  className="px-5 py-2.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 rounded-full text-xs font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingProfile}
                  className="px-6 py-2.5 bg-neutral-900 hover:bg-neutral-800 text-white rounded-full text-xs font-semibold uppercase tracking-wider transition-colors disabled:opacity-50"
                >
                  {isSavingProfile ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-5 bg-neutral-50/70 rounded-2xl border border-neutral-200/80 space-y-1">
                <span className="font-semibold text-neutral-400 uppercase text-[10px] tracking-wider">Full Name</span>
                <p className="text-sm font-semibold text-neutral-900">{user.name}</p>
              </div>

              <div className="p-5 bg-neutral-50/70 rounded-2xl border border-neutral-200/80 space-y-1">
                <span className="font-semibold text-neutral-400 uppercase text-[10px] tracking-wider">Registered Mobile</span>
                <p className="text-sm font-semibold text-neutral-900 font-mono">{user.phone || 'Not provided'}</p>
              </div>

              <div className="p-5 bg-neutral-50/70 rounded-2xl border border-neutral-200/80 space-y-1">
                <span className="font-semibold text-neutral-400 uppercase text-[10px] tracking-wider">Email Address</span>
                <p className="text-sm font-semibold text-neutral-900">{user.email || 'Not provided'}</p>
              </div>

              <div className="p-5 bg-neutral-50/70 rounded-2xl border border-neutral-200/80 space-y-1">
                <span className="font-semibold text-neutral-400 uppercase text-[10px] tracking-wider">Security & Status</span>
                <p className="text-sm font-semibold text-neutral-900 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Verified Customer Account
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Security & Change Password Tab Content */}
      {activeTab === 'security' && (
        <div className="bg-white rounded-3xl border border-neutral-200/80 p-7 sm:p-8 space-y-6 shadow-xs max-w-2xl">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-neutral-900">Security & Password</h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Update your account credentials to keep your profile secure
            </p>
          </div>

          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600 mb-1.5">
                Current Password
              </label>
              <div className="relative">
                <input
                  type={showCurrentPassword ? 'text' : 'password'}
                  required
                  placeholder="••••••••"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-4 py-2.5 pr-10 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-medium text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-900"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 p-1"
                  title={showCurrentPassword ? 'Hide password' : 'Show password'}
                >
                  {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600 mb-1.5">
                  New Password
                </label>
                <div className="relative">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    placeholder="Min 6 characters"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-4 py-2.5 pr-10 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-medium text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-900"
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

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600 mb-1.5">
                  Confirm New Password
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    placeholder="Re-enter new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full px-4 py-2.5 pr-10 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-medium text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-900"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 p-1"
                    title={showConfirmPassword ? 'Hide password' : 'Show password'}
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isChangingPassword}
                className="px-6 py-2.5 bg-neutral-900 hover:bg-neutral-800 text-white rounded-full text-xs font-semibold uppercase tracking-wider transition-all shadow-xs flex items-center gap-2 disabled:opacity-50"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>{isChangingPassword ? 'Updating Password...' : 'Update Password'}</span>
              </button>
            </div>
          </form>

          {/* DPDP Act 2023 Data Principal Rights */}
          <div className="bg-white rounded-3xl border border-neutral-200/80 p-8 shadow-xs space-y-5 mt-6">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-900 shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-semibold tracking-tight text-neutral-900">
                  Privacy &amp; DPDP Act Data Rights
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Exercise your rights under the Digital Personal Data Protection Act, 2023 (India).{' '}
                  <Link to="/privacy" className="text-neutral-900 font-semibold underline">
                    Read DPDP Notice
                  </Link>
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200/80 flex flex-col justify-between gap-3">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-900">
                    Right to Access (Section 11)
                  </h3>
                  <p className="text-xs text-neutral-600 mt-1 leading-relaxed">
                    Download a structured JSON copy of your profile, saved addresses, orders, reviews, and restock alerts.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isExportingData}
                  onClick={async () => {
                    setIsExportingData(true);
                    try {
                      const res = await api.get('/auth/my-data');
                      const blob = new Blob([JSON.stringify(res.data?.data, null, 2)], {
                        type: 'application/json',
                      });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `grand-living-personal-data-${new Date().toISOString().slice(0, 10)}.json`;
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                      URL.revokeObjectURL(url);
                      toast.success('Personal data exported');
                    } catch (err: any) {
                      toast.error(err.response?.data?.error?.message || 'Failed to export personal data');
                    } finally {
                      setIsExportingData(false);
                    }
                  }}
                  className="w-full py-2.5 px-4 bg-white hover:bg-neutral-100 text-neutral-900 border border-neutral-200 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {isExportingData ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                  <span>{isExportingData ? 'Preparing Export...' : 'Download My Data (JSON)'}</span>
                </button>
              </div>

              <div className="p-4 rounded-2xl bg-rose-50/50 border border-rose-200/80 flex flex-col justify-between gap-3">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-rose-900">
                    Right to Erasure (Section 12)
                  </h3>
                  <p className="text-xs text-rose-800/80 mt-1 leading-relaxed">
                    Withdraw consent and permanently erase your personal details. Financial GST invoice totals remain anonymized for tax law compliance.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteAccountPassword('');
                    setDeleteAccountModalOpen(true);
                  }}
                  className="w-full py-2.5 px-4 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Account &amp; Erase Data</span>
                </button>
              </div>
            </div>
          </div>

          {deleteAccountModalOpen && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-950/60 backdrop-blur-xs"
              onClick={() => !isDeletingAccount && setDeleteAccountModalOpen(false)}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="dpdp-delete-account-title"
                onClick={(e) => e.stopPropagation()}
                className="bg-white rounded-3xl max-w-md w-full p-6 space-y-5 border border-neutral-200 shadow-2xl"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 id="dpdp-delete-account-title" className="text-base font-bold text-neutral-950">
                      Confirm Account &amp; Data Erasure
                    </h3>
                    <p className="text-xs text-neutral-500 mt-1 leading-relaxed">
                      This will permanently erase your profile, addresses, wishlist, and personal order identifiers under DPDP Act Section 12.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isDeletingAccount}
                    onClick={() => setDeleteAccountModalOpen(false)}
                    className="p-1 text-neutral-400 hover:text-neutral-700 rounded-lg cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setIsDeletingAccount(true);
                    try {
                      await api.delete('/auth/me', {
                        data: { password: deleteAccountPassword },
                      });
                      toast.success('Your account and personal data have been erased.');
                      setDeleteAccountModalOpen(false);
                      setUser(null);
                      navigate('/', { replace: true });
                    } catch (err: any) {
                      toast.error(err.response?.data?.error?.message || 'Failed to delete account');
                    } finally {
                      setIsDeletingAccount(false);
                    }
                  }}
                  className="space-y-4"
                >
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600 mb-1.5">
                      Enter Current Password to Confirm
                    </label>
                    <input
                      type="password"
                      required
                      value={deleteAccountPassword}
                      onChange={(e) => setDeleteAccountPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs text-neutral-900 focus:outline-none focus:ring-1 focus:ring-rose-600"
                    />
                  </div>
                  <div className="flex items-center justify-end gap-2.5 pt-2">
                    <button
                      type="button"
                      disabled={isDeletingAccount}
                      onClick={() => setDeleteAccountModalOpen(false)}
                      className="px-4 py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 rounded-xl text-xs font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isDeletingAccount}
                      className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                      {isDeletingAccount && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>Erase My Account</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Address Book Tab Content */}
      {activeTab === 'addresses' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-neutral-900">Saved Delivery Destinations</h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Manage your home, office, and showroom staging destinations
              </p>
            </div>
            <button
              type="button"
              onClick={openAddModal}
              className="px-5 py-2.5 bg-neutral-900 hover:bg-neutral-800 text-white rounded-full text-xs font-semibold uppercase tracking-wider transition-all shadow-xs flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add New Address</span>
            </button>
          </div>

          {loadingAddresses ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-pulse">
              <div className="h-40 bg-neutral-100 rounded-3xl" />
              <div className="h-40 bg-neutral-100 rounded-3xl" />
            </div>
          ) : addresses.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {addresses.map((addr) => (
                <div
                  key={addr.id}
                  className={`p-6 rounded-3xl border transition-all flex flex-col justify-between ${
                    addr.isDefault
                      ? 'bg-neutral-50/80 border-neutral-900 ring-1 ring-neutral-900'
                      : 'bg-white border-neutral-200/80'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-neutral-900 text-sm tracking-tight">{addr.fullName}</span>
                      {addr.isDefault && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-neutral-900 text-white">
                          Default
                        </span>
                      )}
                    </div>

                    <p className="text-xs font-mono text-neutral-500">{addr.phone}</p>
                    <p className="text-xs text-neutral-600 leading-relaxed">
                      {addr.addressLine1}
                      {addr.addressLine2 ? `, ${addr.addressLine2}` : ''}
                      <br />
                      {addr.landmark ? `Near ${addr.landmark}, ` : ''}
                      {addr.city}, {addr.state} - <strong className="text-neutral-900">{addr.pincode}</strong>
                    </p>
                  </div>

                  <div className="pt-4 mt-3 border-t border-neutral-100 flex items-center justify-between">
                    {!addr.isDefault ? (
                      <button
                        type="button"
                        onClick={() => handleSetDefault(addr.id)}
                        className="text-xs font-medium text-neutral-600 hover:text-neutral-900 transition-colors"
                      >
                        Set as Default
                      </button>
                    ) : (
                      <span className="text-xs text-neutral-900 font-medium flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        Primary Delivery Spot
                      </span>
                    )}

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(addr)}
                        className="p-1.5 text-neutral-400 hover:text-neutral-900 transition-colors"
                        title="Edit address"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteAddress(addr.id)}
                        className="p-1.5 text-neutral-400 hover:text-rose-600 transition-colors"
                        title="Delete address"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-16 bg-white rounded-3xl border border-neutral-200/80 p-8 space-y-4">
              <MapPin className="w-8 h-8 text-neutral-400 mx-auto" />
              <div>
                <p className="text-base font-semibold text-neutral-900">No Saved Addresses</p>
                <p className="text-xs text-neutral-500 mt-1">
                  Add an address to speed up checkout
                </p>
              </div>
              <button
                type="button"
                onClick={openAddModal}
                className="px-6 py-2.5 bg-neutral-900 text-white rounded-full text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" /> Add Address Now
              </button>
            </div>
          )}
        </div>
      )}

      {/* Add Address Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-950/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-lg w-full p-7 sm:p-8 space-y-5 border border-neutral-200 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <h3 className="text-base font-semibold tracking-tight text-neutral-900">
                {editingAddressId ? 'Edit Delivery Address' : 'Add New Delivery Address'}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-neutral-400 hover:text-neutral-900 p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveAddress} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600 mb-1">
                    Contact Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full text-xs px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600 mb-1">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full text-xs px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-900 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600 mb-1">
                  Flat, House No., Building Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Flat 304, Tower B, Palm Heights"
                  value={addressLine1}
                  onChange={(e) => setAddressLine1(e.target.value)}
                  className="w-full text-xs px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-900"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600 mb-1">
                  Street, Sector, Area
                </label>
                <input
                  type="text"
                  placeholder="e.g. Sector 70, Airport Road"
                  value={addressLine2}
                  onChange={(e) => setAddressLine2(e.target.value)}
                  className="w-full text-xs px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600 mb-1">
                    City
                  </label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full text-xs px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600 mb-1">
                    State
                  </label>
                  <input
                    type="text"
                    required
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    className="w-full text-xs px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600 mb-1">
                    PIN Code
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                    className="w-full text-xs px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-900 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600 mb-1">
                  Landmark (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Opposite Ivy Hospital"
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  className="w-full text-xs px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-900"
                />
              </div>

              <label className="flex items-center gap-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={isDefault}
                  onChange={(e) => setIsDefault(e.target.checked)}
                  className="h-4 w-4 text-neutral-900 rounded border-neutral-300 focus:ring-neutral-900"
                />
                <span className="text-xs text-neutral-600 font-medium">
                  Set this address as my default delivery destination
                </span>
              </label>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-xs font-medium text-neutral-500 hover:text-neutral-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 bg-neutral-900 hover:bg-neutral-800 text-white rounded-full text-xs font-semibold uppercase tracking-wider transition-all shadow-xs disabled:opacity-50"
                >
                  {isSubmitting ? 'Saving Address...' : editingAddressId ? 'Update Address' : 'Save Address'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteAddressId && (
        <div
          className="fixed inset-0 z-50 bg-neutral-950/40 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !isDeletingAddress && setDeleteAddressId(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-address-title"
            className="bg-white rounded-3xl max-w-md w-full p-6 md:p-7 shadow-2xl border border-neutral-200 animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 id="delete-address-title" className="text-lg font-bold text-neutral-950">
                    Remove Delivery Address?
                  </h3>
                  <p className="text-sm text-neutral-500 mt-1 leading-relaxed">
                    Are you sure you want to remove this delivery address from your account?
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isDeletingAddress}
                onClick={() => setDeleteAddressId(null)}
                aria-label="Close dialog"
                className="p-1.5 rounded-xl text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 transition-colors disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-end gap-3 mt-6 pt-5 border-t border-neutral-100">
              <button
                type="button"
                disabled={isDeletingAddress}
                onClick={() => setDeleteAddressId(null)}
                className="px-4 py-2.5 rounded-xl border border-neutral-200 text-sm font-semibold text-neutral-700 hover:bg-neutral-50 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeletingAddress}
                onClick={confirmDeleteAddress}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold shadow-sm transition-colors disabled:opacity-60"
              >
                {isDeletingAddress && <Loader2 className="w-4 h-4 animate-spin" />}
                {isDeletingAddress ? 'Removing...' : 'Remove Address'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AccountPage;
