import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  Pencil,
  ShieldCheck,
  Store,
} from 'lucide-react';
import {
  CreateStoreAccountInput,
  LoginStoreInput,
  StoreOwnerAccount,
  UpdateStoreProfileInput,
} from '../types/medicine';

interface StoreAccountPageProps {
  isAuthenticated: boolean;
  authenticatedStore: StoreOwnerAccount | null;
  initialMode?: 'signup' | 'login';
  onCreateAccount: (
    input: CreateStoreAccountInput
  ) => Promise<{ account?: StoreOwnerAccount; error?: string }>;
  onLogin: (
    input: LoginStoreInput
  ) => Promise<{ account?: StoreOwnerAccount; error?: string }>;
  onUpdateProfile: (
    input: UpdateStoreProfileInput
  ) => Promise<{ account?: StoreOwnerAccount; error?: string }>;
  onLogout: () => Promise<void>;
  onOpenDashboard: () => void;
  onBackToStorefront: () => void;
}

export const StoreAccountPage: React.FC<StoreAccountPageProps> = ({
  isAuthenticated,
  authenticatedStore,
  initialMode = 'signup',
  onCreateAccount,
  onLogin,
  onUpdateProfile,
  onLogout,
  onOpenDashboard,
  onBackToStorefront,
}) => {
  const [authMode, setAuthMode] = useState<'signup' | 'login'>(initialMode);

  useEffect(() => {
    setAuthMode(initialMode);
  }, [initialMode]);

  // Edit Profile state (authenticated)
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editOwnerName, setEditOwnerName] = useState('');
  const [editStoreName, setEditStoreName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editMobile, setEditMobile] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [profileError, setProfileError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');
  const [profileBusy, setProfileBusy] = useState(false);

  useEffect(() => {
    if (authenticatedStore) {
      setEditOwnerName(authenticatedStore.ownerName);
      setEditStoreName(authenticatedStore.storeName);
      setEditEmail(authenticatedStore.email);
      setEditMobile(authenticatedStore.mobile || '');
      setEditAddress(authenticatedStore.address || '');
    }
  }, [authenticatedStore]);

  // Sign Up state
  const [ownerName, setOwnerName] = useState('');
  const [storeName, setStoreName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [mobile, setMobile] = useState('');
  const [address, setAddress] = useState('');
  const [showSignupPass, setShowSignupPass] = useState(false);
  const [signupError, setSignupError] = useState('');
  const [signupBusy, setSignupBusy] = useState(false);

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSignupError('');

    if (password.length < 6) {
      setSignupError('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setSignupError('Passwords do not match.');
      return;
    }

    setSignupBusy(true);
    const result = await onCreateAccount({
      ownerName,
      storeName,
      email,
      password,
      mobile,
      address,
    });
    setSignupBusy(false);

    if (result.error) {
      setSignupError(result.error);
      return;
    }

    setOwnerName('');
    setStoreName('');
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setMobile('');
    setAddress('');
    onOpenDashboard();
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginBusy(true);

    const result = await onLogin({
      email: loginEmail,
      password: loginPassword,
    });
    setLoginBusy(false);

    if (result.error) {
      setLoginError(result.error);
      return;
    }

    setLoginEmail('');
    setLoginPassword('');
    onOpenDashboard();
  };

  const handleStartEdit = () => {
    if (!authenticatedStore) return;
    setEditOwnerName(authenticatedStore.ownerName);
    setEditStoreName(authenticatedStore.storeName);
    setEditEmail(authenticatedStore.email);
    setEditMobile(authenticatedStore.mobile || '');
    setEditAddress(authenticatedStore.address || '');
    setProfileError('');
    setProfileSuccess('');
    setIsEditingProfile(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError('');
    setProfileSuccess('');

    if (!editOwnerName.trim()) {
      setProfileError('Please enter owner name.');
      return;
    }
    if (!editStoreName.trim()) {
      setProfileError('Please enter medical store name.');
      return;
    }
    if (!editEmail.trim()) {
      setProfileError('Please enter email address.');
      return;
    }

    setProfileBusy(true);
    const result = await onUpdateProfile({
      ownerName: editOwnerName,
      storeName: editStoreName,
      email: editEmail,
      mobile: editMobile,
      address: editAddress,
    });
    setProfileBusy(false);

    if (result.error) {
      setProfileError(result.error);
      return;
    }

    setIsEditingProfile(false);
    setProfileSuccess('Store profile updated successfully.');
  };

  if (isAuthenticated && authenticatedStore) {
    return (
      <main className="py-10 lg:py-16">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="pb-6 border-b border-slate-200">
            <button
              type="button"
              onClick={onOpenDashboard}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0D7A6F] hover:underline underline-offset-4 mb-2 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Admin Dashboard</span>
            </button>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Store Account Profile
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Signed in securely as store owner. You can view or update your store details right here.
            </p>
          </div>

          <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[#0D7A6F]">
                  Verified Store Session
                </p>
                <h2 className="text-xl font-bold text-slate-900 mt-1">
                  {authenticatedStore.storeName}
                </h2>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                {!isEditingProfile && (
                  <button
                    type="button"
                    onClick={handleStartEdit}
                    className="px-3.5 py-2 bg-white border border-slate-300 hover:border-[#0D7A6F] hover:text-[#0D7A6F] text-slate-700 text-xs sm:text-sm font-medium rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit Profile</span>
                  </button>
                )}
                <ShieldCheck className="w-6 h-6 text-[#0D7A6F] shrink-0" />
              </div>
            </div>

            {profileSuccess && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0" />
                <span>{profileSuccess}</span>
              </div>
            )}

            {isEditingProfile ? (
              <form
                onSubmit={handleSaveProfile}
                className="space-y-4 pt-4 border-t border-slate-200"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="edit-owner-name"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Owner Name <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="edit-owner-name"
                      type="text"
                      required
                      value={editOwnerName}
                      onChange={(e) => setEditOwnerName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="edit-store-name"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Medical Store Name <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="edit-store-name"
                      type="text"
                      required
                      value={editStoreName}
                      onChange={(e) => setEditStoreName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="edit-store-email"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Email Address <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="edit-store-email"
                      type="email"
                      required
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="edit-store-mobile"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Mobile Number{' '}
                      <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <input
                      id="edit-store-mobile"
                      type="tel"
                      value={editMobile}
                      onChange={(e) => setEditMobile(e.target.value)}
                      placeholder="e.g. +91 98765 43210"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="edit-store-address"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Store Address{' '}
                    <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <input
                    id="edit-store-address"
                    type="text"
                    value={editAddress}
                    onChange={(e) => setEditAddress(e.target.value)}
                    placeholder="e.g. Shop 14, Main Market, Sector 12"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
                  />
                </div>

                {profileError && (
                  <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {profileError}
                  </p>
                )}

                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    disabled={profileBusy}
                    className="px-4 py-2.5 bg-[#0D7A6F] hover:bg-[#0A6259] disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    <span>{profileBusy ? 'Saving...' : 'Save Changes'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={profileBusy}
                    onClick={() => {
                      setIsEditingProfile(false);
                      setProfileError('');
                    }}
                    className="px-4 py-2.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-medium rounded-lg transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-4 border-t border-slate-200 text-sm">
                <div>
                  <dt className="text-xs text-slate-500">Owner Name</dt>
                  <dd className="font-medium text-slate-900 mt-0.5">
                    {authenticatedStore.ownerName}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Email Address</dt>
                  <dd className="font-medium text-slate-900 mt-0.5">
                    {authenticatedStore.email}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Mobile Number</dt>
                  <dd className="font-medium text-slate-900 tabular-nums mt-0.5">
                    {authenticatedStore.mobile || 'Not provided'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Store Address</dt>
                  <dd className="font-medium text-slate-900 mt-0.5">
                    {authenticatedStore.address || 'Not provided'}
                  </dd>
                </div>
              </dl>
            )}

            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={onOpenDashboard}
                className="px-4 py-2.5 bg-[#0D7A6F] hover:bg-[#0A6259] text-white text-sm font-medium rounded-lg transition-colors inline-flex items-center gap-2 cursor-pointer"
              >
                <span>Open Inventory Dashboard</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onLogout}
                className="px-4 py-2.5 bg-white border border-slate-300 hover:border-red-300 hover:text-red-700 text-slate-700 text-sm font-medium rounded-lg transition-colors inline-flex items-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="py-10 lg:py-14">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left: SaaS Introduction & Security Assurances */}
          <div className="lg:col-span-5 space-y-6 pt-2">
            <div>
              <p className="text-xs font-medium text-[#0D7A6F]">
                Medical Store SaaS Platform
              </p>
              <h1
                className="font-bold tracking-tight text-slate-900 mt-2 text-balance"
                style={{ fontSize: 'clamp(1.75rem, 3vw, 2.4rem)', lineHeight: 1.15 }}
              >
                Manage your pharmacy stock, shelf rows, and billing securely.
              </h1>
              <p className="text-sm text-slate-600 mt-3 leading-relaxed">
                Create your medical store account or sign in to access your private inventory console, shelf-row tracker, counter receipts, and sales analytics.
              </p>
            </div>

            <div className="space-y-4 pt-4 border-t border-slate-200">
              <div className="flex items-start gap-3">
                <Lock className="w-4 h-4 text-[#0D7A6F] mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Protected Owner Dashboard
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                    Your inventory, purchase costs, and sales records stay locked behind password authentication and signed server sessions.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Store className="w-4 h-4 text-[#0D7A6F] mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Clean Empty Start for Your Store
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                    New accounts open with zero sample items so you can build your real shelf-by-shelf stock from scratch.
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={onBackToStorefront}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0D7A6F] hover:underline underline-offset-4 cursor-pointer"
              >
                <span>Preview Sample Public Storefront</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Right: Sign In / Sign Up Auth Card */}
          <section
            aria-label="Store owner authentication"
            className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8"
          >
            {/* Mode Switcher Tabs */}
            <div
              className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg"
              role="tablist"
              aria-label="Authentication mode"
            >
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'signup'}
                onClick={() => {
                  setAuthMode('signup');
                  setLoginError('');
                }}
                className={`py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  authMode === 'signup'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Create Store Account
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'login'}
                onClick={() => {
                  setAuthMode('login');
                  setSignupError('');
                }}
                className={`py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  authMode === 'login'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Owner Login
              </button>
            </div>

            {authMode === 'signup' ? (
              <form onSubmit={handleSignupSubmit} className="mt-6 space-y-4">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    Register Your Medical Store
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Create an account to unlock your store admin panel and inventory management.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="signup-owner-name"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Owner Name *
                    </label>
                    <input
                      id="signup-owner-name"
                      type="text"
                      required
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                      placeholder="e.g. Rahul Verma"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="signup-store-name"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Medical Store Name *
                    </label>
                    <input
                      id="signup-store-name"
                      type="text"
                      required
                      value={storeName}
                      onChange={(e) => setStoreName(e.target.value)}
                      placeholder="e.g. Verma Medical Store"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="signup-email"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Email Address *
                    </label>
                    <input
                      id="signup-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="owner@storename.com"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="signup-mobile"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Mobile Number{' '}
                      <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <input
                      id="signup-mobile"
                      type="tel"
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                      placeholder="e.g. 98110 45210"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="signup-address"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Store Address{' '}
                    <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <input
                    id="signup-address"
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="e.g. Shop 12, Main Market, Sector 14"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="signup-password"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Password *
                    </label>
                    <div className="relative">
                      <input
                        id="signup-password"
                        type={showSignupPass ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Min. 6 characters"
                        className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSignupPass((v) => !v)}
                        aria-label={
                          showSignupPass ? 'Hide password' : 'Show password'
                        }
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        {showSignupPass ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="signup-confirm-password"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Confirm Password *
                    </label>
                    <input
                      id="signup-confirm-password"
                      type={showSignupPass ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
                    />
                  </div>
                </div>

                {signupError && (
                  <p className="text-xs text-red-600">{signupError}</p>
                )}

                <button
                  type="submit"
                  disabled={signupBusy}
                  className="w-full py-2.5 px-4 bg-[#0D7A6F] hover:bg-[#0A6259] disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>
                    {signupBusy
                      ? 'Creating Secure Account...'
                      : 'Create Account & Open Dashboard'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <p className="text-center text-xs text-slate-500 pt-1">
                  Already registered?{' '}
                  <button
                    type="button"
                    onClick={() => setAuthMode('login')}
                    className="text-[#0D7A6F] font-medium hover:underline cursor-pointer"
                  >
                    Sign in to your store
                  </button>
                </p>
              </form>
            ) : (
              <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    Store Owner Login
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Enter your registered email and password to unlock your store admin panel.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="login-email"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Email Address *
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="owner@storename.com"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
                  />
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Password *
                  </label>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showLoginPass ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] focus:border-transparent"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPass((v) => !v)}
                      aria-label={
                        showLoginPass ? 'Hide password' : 'Show password'
                      }
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showLoginPass ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {loginError && (
                  <p className="text-xs text-red-600">{loginError}</p>
                )}

                <button
                  type="submit"
                  disabled={loginBusy}
                  className="w-full py-2.5 px-4 bg-[#0D7A6F] hover:bg-[#0A6259] disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>
                    {loginBusy ? 'Verifying Credentials...' : 'Sign In to Dashboard'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <p className="text-center text-xs text-slate-500 pt-1">
                  New medical store owner?{' '}
                  <button
                    type="button"
                    onClick={() => setAuthMode('signup')}
                    className="text-[#0D7A6F] font-medium hover:underline cursor-pointer"
                  >
                    Create a store account
                  </button>
                </p>
              </form>
            )}
          </section>
        </div>
      </div>
    </main>
  );
};
