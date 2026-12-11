import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { AnveshaLogo } from './AnveshaLogo';

interface AuthScreenProps {
  initialMode?: 'signin' | 'signup';
  onBackToHome: () => void;
}

interface OutboxPreviewItem {
  id: string;
  to: string;
  subject: string;
  deliveryMode: string;
  previewOtp?: string;
  sentAt: string;
}

export function AuthScreen({ initialMode = 'signin', onBackToHome }: AuthScreenProps) {
  const {
    loginWithEmail,
    registerWithEmail,
    verifyEmailOtp,
    resendOtp,
    signInWithSocial,
    signInWithPasskey
  } = useAuth();

  const [mode, setMode] = useState<'signin' | 'signup' | 'otp' | 'forgot' | 'reset'>(initialMode);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [outboxItems, setOutboxItems] = useState<OutboxPreviewItem[]>([]);
  const [oauthStatus, setOauthStatus] = useState<
    Record<string, { configured: boolean; details: string }>
  >({});

  const passkeySupported =
    typeof window !== 'undefined' && typeof window.PublicKeyCredential !== 'undefined';

  useEffect(() => {
    apiRequest<Record<string, { configured: boolean; details: string }>>('/api/auth/oauth-status')
      .then(setOauthStatus)
      .catch(() => {});
  }, []);

  const fetchOutbox = async (targetEmail: string) => {
    try {
      const data = await apiRequest<{ items: OutboxPreviewItem[] }>(
        `/api/auth/outbox?email=${encodeURIComponent(targetEmail)}`
      );
      setOutboxItems(data.items || []);
    } catch {
      // Non-fatal
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await loginWithEmail(email, password);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign in failed';
      setError(msg);
      if (msg.toLowerCase().includes('not yet verified')) {
        await fetchOutbox(email);
        setMode('otp');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res = await registerWithEmail(email, password, displayName);
      setNotice(
        res.sandboxNotice ||
          'A 6-digit verification code has been sent to your email address.'
      );
      await fetchOutbox(email);
      setMode('otp');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await verifyEmailOtp(email, otp);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OTP verification failed');
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    setError(null);
    setBusy(true);
    try {
      await resendOtp(email, mode === 'reset' ? 'password_reset' : 'verify_email');
      setNotice('A fresh 6-digit verification code has been issued.');
      await fetchOutbox(email);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not resend OTP');
    } finally {
      setBusy(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await apiRequest('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email })
      });
      setNotice('Password reset code issued. Check your inbox or outbox preview below.');
      await fetchOutbox(email);
      setMode('reset');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await apiRequest('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email, otp, newPassword })
      });
      setNotice('Password updated! Please sign in with your new password.');
      setMode('signin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset failed');
    } finally {
      setBusy(false);
    }
  };

  const handleSocial = async (provider: 'google' | 'github' | 'apple') => {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await signInWithSocial(provider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Social authentication failed';
      const providerLabel = provider === 'apple' ? 'Apple' : provider === 'github' ? 'GitHub' : 'Google';
      if (msg.includes('operation-not-allowed') || msg.includes('auth/configuration-not-found')) {
        setError(
          `${providerLabel} OAuth is not enabled in the Firebase Console yet. Enable ${providerLabel} in Firebase Authentication > Sign-in method (or use Email + OTP right away).`
        );
      } else if (msg.includes('auth/unauthorized-domain')) {
        setError(
          `This domain (${window.location.hostname}) is not listed under Firebase Authentication > Settings > Authorized domains. Add "${window.location.hostname}" in Firebase Console or sign in with Email + OTP.`
        );
      } else if (msg.includes('auth/popup-blocked')) {
        setError('Sign-in popup was blocked by your browser. Please allow popups for this site or use Email + OTP.');
      } else if (msg.includes('auth/popup-closed-by-user')) {
        setError(`${providerLabel} sign-in window was closed before completing login.`);
      } else {
        setError(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  const isEmbeddedIframe =
    typeof window !== 'undefined' && window.self !== window.top;

  const handlePasskey = async () => {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await signInWithPasskey(email.trim() || undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Biometric passkey authentication failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Left Brand Showcase */}
      <div className="lg:w-5/12 bg-[#0C1930] text-[#F5F4EF] p-8 sm:p-12 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-[#C7A76C]/25">
        <div className="space-y-8">
          <div className="flex items-center justify-between">
            <AnveshaLogo onDark />
            <button
              type="button"
              onClick={onBackToHome}
              className="inline-flex items-center gap-1.5 text-xs text-[#A6B0C1] hover:text-[#E0CFA8] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Home
            </button>
          </div>
          <div className="space-y-4 pt-4">
            <p className="text-xs font-medium text-[#9A80EE]">ANVESHA Identity Gateway</p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight" style={{ textWrap: 'balance' }}>
              Welcome to ANVESHA
            </h1>
            <p className="text-base text-[#A6B0C1] leading-relaxed">
              Discover your potential. Connect with opportunities. Build your future.
            </p>
          </div>
        </div>

        <div className="mt-10 space-y-4">
          <div className="aspect-video rounded-xl overflow-hidden border border-white/10">
            <img
              src="/src/assets/images/hero_workspace_india_1796368621085.jpg"
              alt="ANVESHA Bengaluru engineering workspace"
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="flex items-start gap-2.5 text-xs text-[#A6B0C1]">
            <ShieldCheck className="w-4 h-4 text-[#C7A76C] shrink-0 mt-0.5" />
            <span>
              Secured with server-side scrypt hashing, real OTP email verification, OAuth 2.0, and device WebAuthn passkeys. Raw biometric data is never collected or stored.
            </span>
          </div>
        </div>
      </div>

      {/* Right Authentication Panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          {(mode === 'signin' || mode === 'signup') && (
            <div className="grid grid-cols-2 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setError(null);
                  setNotice(null);
                }}
                className={`py-2.5 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                  mode === 'signin'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setError(null);
                  setNotice(null);
                }}
                className={`py-2.5 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                Create Account
              </button>
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-xl border border-red-500/35 bg-red-500/10 text-sm text-red-700 dark:text-red-300 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-1.5">
                <div>{error}</div>
                {isEmbeddedIframe &&
                  (error.toLowerCase().includes('iframe') ||
                    error.toLowerCase().includes('security')) && (
                    <a
                      href={window.location.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs underline font-semibold"
                    >
                      Open ANVESHA in a standalone tab for biometrics & popups
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
              </div>
            </div>
          )}

          {notice && (
            <div className="p-3.5 rounded-xl border border-[#8062D9]/35 bg-[#8062D9]/10 text-sm text-[var(--text-primary)] flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#8062D9] shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}

          {mode === 'signin' && (
            <form onSubmit={handleSignIn} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-3.5" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm focus:outline-none focus:border-[#8062D9]"
                  />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-[var(--text-secondary)]">Password</label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setError(null);
                    }}
                    className="text-xs text-[#8062D9] hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-3.5" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-10 pr-11 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm focus:outline-none focus:border-[#8062D9]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-3 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="btn-sweep w-full py-3 rounded-xl bg-[#0C1930] dark:bg-[#C7A76C] text-[#FAF8F2] dark:text-[#0C1930] font-semibold text-sm disabled:opacity-50 cursor-pointer"
              >
                {busy ? 'Signing In...' : 'Sign In'}
              </button>
            </form>
          )}

          {mode === 'signup' && (
            <form onSubmit={handleSignUp} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Aarav Sharma"
                  className="w-full px-4 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm focus:outline-none focus:border-[#8062D9]"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-[var(--text-secondary)]">
                    Real or Test Email Address (OTP issued)
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const rand = Math.floor(100 + Math.random() * 900);
                      setDisplayName((prev) => prev || 'Anvesha Candidate');
                      setEmail(`candidate${rand}@test.local`);
                      setPassword((prev) => prev || 'Anvesha@123');
                    }}
                    className="text-[11px] font-semibold text-[#8062D9] hover:underline cursor-pointer"
                  >
                    Fill Test Email
                  </button>
                </div>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@gmail.com or candidate@test.local"
                  className="w-full px-4 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm focus:outline-none focus:border-[#8062D9]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Create Password (min. 8 characters)
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full pl-4 pr-11 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm focus:outline-none focus:border-[#8062D9]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-3 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="btn-sweep w-full py-3 rounded-xl bg-[#0C1930] dark:bg-[#C7A76C] text-[#FAF8F2] dark:text-[#0C1930] font-semibold text-sm disabled:opacity-50 cursor-pointer"
              >
                {busy ? 'Sending Verification OTP...' : 'Create Account & Send OTP'}
              </button>
            </form>
          )}

          {mode === 'otp' && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="space-y-1">
                <h2 className="text-xl font-bold">Verify Your Email</h2>
                <p className="text-sm text-[var(--text-secondary)]">
                  Enter the 6-digit OTP issued for <span className="font-medium text-[var(--text-primary)]">{email}</span>.
                </p>
              </div>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="6-digit OTP"
                className="w-full px-4 py-3 text-center font-mono-tabular text-2xl tracking-[0.4em] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] focus:outline-none focus:border-[#8062D9]"
              />
              <button
                type="submit"
                disabled={busy || otp.length !== 6}
                className="btn-sweep w-full py-3 rounded-xl bg-[#8062D9] text-white font-semibold text-sm disabled:opacity-50 cursor-pointer"
              >
                {busy ? 'Verifying...' : 'Verify OTP & Continue'}
              </button>
              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 text-[#8062D9] hover:underline cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Resend Code
                </button>
                <button
                  type="button"
                  onClick={() => setMode('signin')}
                  className="text-[var(--text-secondary)] hover:underline cursor-pointer"
                >
                  Back to Sign In
                </button>
              </div>
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={handleForgot} className="space-y-4">
              <h2 className="text-xl font-bold">Reset Password</h2>
              <p className="text-sm text-[var(--text-secondary)]">
                Enter your registered email to receive a 6-digit password reset code.
              </p>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-4 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 rounded-xl bg-[#0C1930] dark:bg-[#C7A76C] text-[#FAF8F2] dark:text-[#0C1930] font-semibold text-sm cursor-pointer"
              >
                {busy ? 'Sending...' : 'Send Reset OTP'}
              </button>
              <button
                type="button"
                onClick={() => setMode('signin')}
                className="text-xs text-[var(--text-secondary)] hover:underline cursor-pointer"
              >
                Return to Sign In
              </button>
            </form>
          )}

          {mode === 'reset' && (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <h2 className="text-xl font-bold">Set New Password</h2>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="6-digit Reset OTP"
                className="w-full px-4 py-2.5 font-mono-tabular rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm"
              />
              <div className="relative">
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  minLength={8}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password (min 8 chars)"
                  className="w-full pl-4 pr-11 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((prev) => !prev)}
                  aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-3 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <button
                type="submit"
                disabled={busy || otp.length !== 6}
                className="w-full py-3 rounded-xl bg-[#8062D9] text-white font-semibold text-sm disabled:opacity-50 cursor-pointer"
              >
                {busy ? 'Updating...' : 'Update Password'}
              </button>
              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 text-[#8062D9] hover:underline cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Resend Code
                </button>
                <button
                  type="button"
                  onClick={() => setMode('signin')}
                  className="text-[var(--text-secondary)] hover:underline cursor-pointer"
                >
                  Back to Sign In
                </button>
              </div>
            </form>
          )}

          {/* Sandbox Email Outbox Preview (only shows when SMTP/Resend isn't configured) */}
          {outboxItems.length > 0 && (
            <div className="p-4 rounded-xl border border-[#C7A76C]/45 bg-[var(--bg-elevated)] space-y-2 text-xs">
              <div className="flex items-center justify-between font-semibold text-[#C7A76C]">
                <span>Email Delivery Outbox ({outboxItems[0].deliveryMode === 'sandbox_preview' ? 'Sandbox Mode' : 'Live'})</span>
                <button
                  type="button"
                  onClick={() => fetchOutbox(email)}
                  className="hover:underline cursor-pointer"
                >
                  Refresh
                </button>
              </div>
              {outboxItems[0].previewOtp ? (
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <p className="text-[var(--text-primary)]">
                    Latest OTP for <span className="font-medium">{outboxItems[0].to}</span>:{' '}
                    <span className="font-mono-tabular font-bold text-base text-[#8062D9]">
                      {outboxItems[0].previewOtp}
                    </span>
                  </p>
                  <button
                    type="button"
                    onClick={() => setOtp(outboxItems[0].previewOtp || '')}
                    className="px-2.5 py-1 rounded-lg bg-[#8062D9] text-white font-semibold hover:bg-[#7152CE] cursor-pointer"
                  >
                    Use Code
                  </button>
                </div>
              ) : (
                <p className="text-[var(--text-secondary)]">
                  Dispatched live via configured mail provider to {outboxItems[0].to}.
                </p>
              )}
            </div>
          )}

          {/* Social Sign-In + Biometric Passkey */}
          {(mode === 'signin' || mode === 'signup') && (
            <div className="space-y-4 pt-2">
              <div className="relative flex items-center justify-center">
                <div className="border-t border-[var(--border-hairline)] w-full" />
                <span className="px-3 text-xs text-[var(--text-secondary)] bg-[var(--bg-canvas)] whitespace-nowrap">
                  Or continue with
                </span>
                <div className="border-t border-[var(--border-hairline)] w-full" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {/* Google */}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleSocial('google')}
                  className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm font-medium hover:border-[#C7A76C] transition-colors cursor-pointer"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#4285F4" d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.39 3.62v3.01h3.87c2.26-2.08 3.58-5.15 3.58-8.84z" />
                    <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.95-2.9l-3.87-3.01c-1.07.72-2.45 1.15-4.08 1.15-3.14 0-5.8-2.12-6.75-4.97H1.25v3.11A12 12 0 0 0 12 24z" />
                    <path fill="#FBBC05" d="M5.25 14.27A7.2 7.2 0 0 1 4.87 12c0-.79.14-1.56.38-2.27V6.62H1.25a12 12 0 0 0 0 10.76l4-3.11z" />
                    <path fill="#EA4335" d="M12 4.75c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.23 0 12 0 7.31 0 3.26 2.69 1.25 6.62l4 3.11C6.2 6.87 8.86 4.75 12 4.75z" />
                  </svg>
                  <span>Google</span>
                </button>

                {/* Apple */}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleSocial('apple')}
                  title={oauthStatus.apple?.details}
                  className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm font-medium hover:border-[#C7A76C] transition-colors cursor-pointer"
                >
                  <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M16.37 1.63c0 1.14-.42 2.21-1.15 3.01-.77.84-1.93 1.49-3.07 1.4-.15-1.11.35-2.26 1.07-3.03.78-.83 2.04-1.44 3.15-1.38zm3.78 16.05c-.55 1.25-.82 1.81-1.53 2.91-1 1.54-2.41 3.46-4.16 3.48-1.55.02-1.95-.99-4.05-.98-2.1.01-2.54 1-4.1.99-1.75-.02-3.09-1.76-4.09-3.3C-.57 16.41-.82 11.4 1.62 8.21c1.38-1.8 3.55-2.86 5.61-2.86 1.75 0 2.85 1 4.3 1 1.41 0 2.27-1 4.29-1 1.83 0 3.76.99 5.14 2.71-4.52 2.47-3.79 8.91.19 9.62z" />
                  </svg>
                  <span>Apple</span>
                </button>

                {/* GitHub */}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleSocial('github')}
                  title={oauthStatus.github?.details}
                  className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm font-medium hover:border-[#C7A76C] transition-colors cursor-pointer"
                >
                  <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.55v-2.15c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.83 1.19 3.09 0 4.42-2.7 5.39-5.27 5.68.41.36.78 1.07.78 2.15v3.19c0 .31.21.67.8.55A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z" />
                  </svg>
                  <span>GitHub</span>
                </button>
              </div>

              {/* Biometric Passkey Button */}
              <button
                type="button"
                disabled={busy || !passkeySupported}
                onClick={handlePasskey}
                className="w-full py-2.5 px-4 rounded-xl border border-[#8062D9]/45 bg-[#8062D9]/10 hover:bg-[#8062D9]/18 text-sm font-semibold text-[#8062D9] dark:text-[#9A80EE] flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Fingerprint className="w-4 h-4" />
                <span>
                  {passkeySupported
                    ? 'Sign in with Fingerprint / Face ID Passkey'
                    : 'WebAuthn Passkeys Not Supported on This Browser'}
                </span>
              </button>
              <p className="text-[11px] text-center text-[var(--text-secondary)] flex items-center justify-center gap-1.5">
                <KeyRound className="w-3 h-3" />
                Device passkeys verify locally on your hardware; enroll yours in Security Settings after signing in.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
