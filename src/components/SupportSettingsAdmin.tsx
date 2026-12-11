import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ExternalLink,
  Fingerprint,
  HelpCircle,
  Info,
  Mail,
  MessageCircle,
  Phone,
  PhoneCall,
  Shield,
  Sparkles,
  Trash2,
  Upload
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import type { StoredAnalysisReport } from './SkillAnalysisPage';

interface IntegrationStatusPayload {
  gemini: { configured: boolean; label: string };
  email: { configured: boolean; provider: string };
  whatsapp: { configured: boolean; provider: string };
  telephony: { configured: boolean; provider: string };
}

export function ProfileSettingsView({ mode }: { mode: 'profile' | 'settings' }) {
  const {
    user,
    candidateProfile,
    recruiterProfile,
    passkeys,
    saveOnboarding,
    enrollPasskey,
    removePasskey,
    logout
  } = useAuth();
  const { preference, setPreference } = useTheme();

  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [city, setCity] = useState(user?.city || candidateProfile?.city || '');
  const [country, setCountry] = useState(user?.country || candidateProfile?.country || 'India');
  const [phone, setPhone] = useState(user?.phone || '');
  const [preferredLanguage, setPreferredLanguage] = useState<'English' | 'Hindi' | 'Hinglish'>(
    user?.preferredLanguage || 'English'
  );
  const [careerGoals, setCareerGoals] = useState(candidateProfile?.careerGoals || '');
  const [companyName, setCompanyName] = useState(recruiterProfile?.companyName || '');
  const [companyWebsite, setCompanyWebsite] = useState(recruiterProfile?.companyWebsite || '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || '');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Optional Profile Photo Camera State
  const [cameraOpen, setCameraOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Passkey enrollment
  const [deviceLabel, setDeviceLabel] = useState('My Device Passkey');
  const [enrollingKey, setEnrollingKey] = useState(false);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOpen(false);
  };

  useEffect(() => stopCamera, []);

  const startCamera = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: 480, height: 480 }
      });
      streamRef.current = stream;
      setCameraOpen(true);
      window.setTimeout(() => {
        if (videoRef.current) videoRef.current.srcObject = stream;
      }, 60);
    } catch {
      setError('Camera permission denied or unavailable. You can upload a photo file instead.');
    }
  };

  const capturePhoto = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(videoRef.current, 0, 0, 256, 256);
      setAvatarUrl(canvas.toDataURL('image/jpeg', 0.78));
    }
    stopCamera();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      await saveOnboarding({
        displayName,
        city,
        country,
        phone,
        preferredLanguage,
        avatarUrl,
        candidateProfile:
          user?.accountType === 'candidate' || user?.accountType === 'both'
            ? {
                ...(candidateProfile || {}),
                fullName: displayName,
                city,
                country,
                preferredLanguage,
                careerGoals
              }
            : undefined,
        recruiterProfile:
          user?.accountType === 'recruiter' || user?.accountType === 'both'
            ? {
                ...(recruiterProfile || {}),
                companyName,
                companyWebsite
              }
            : undefined
      });
      setMessage('Profile & preferences saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleEnrollPasskey = async () => {
    setEnrollingKey(true);
    setError(null);
    setMessage(null);
    try {
      await enrollPasskey(deviceLabel);
      setMessage('Device Passkey (Fingerprint / Face ID) enrolled for passwordless sign-in.');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'WebAuthn passkey enrollment cancelled or unsupported on this device.'
      );
    } finally {
      setEnrollingKey(false);
    }
  };

  const handleDeleteAccount = async () => {
    try {
      await apiRequest('/api/auth/account', { method: 'DELETE' });
      await logout();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete account.');
    }
  };

  const isEmbeddedIframe =
    typeof window !== 'undefined' && window.self !== window.top;

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <p className="text-xs font-medium text-[#C7A76C]">
          {mode === 'profile' ? 'Identity & Career Profile' : 'Security, Appearance & Privacy'}
        </p>
        <h2 className="text-2xl font-bold tracking-tight mt-0.5">
          {mode === 'profile' ? 'My Profile' : 'Account Settings'}
        </h2>
      </div>

      {error && (
        <div className="rounded-xl border border-red-400/50 bg-red-500/10 p-3.5 text-xs text-red-700 dark:text-red-300 space-y-2">
          <div>{error}</div>
          {isEmbeddedIframe && error.toLowerCase().includes('iframe') && (
            <a
              href={window.location.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 underline font-semibold"
            >
              Open ANVESHA in a standalone tab for biometric passkeys
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      )}
      {message && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 text-xs text-emerald-700 dark:text-emerald-300">
          {message}
        </div>
      )}

      {/* PROFILE MODE ONLY: Career & Identity Details */}
      {mode === 'profile' && (
      <form onSubmit={handleSave} className="anvesha-card rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 border-b border-[var(--border-hairline)] pb-5">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={displayName}
              className="w-20 h-20 aspect-square rounded-full object-cover border-2 border-[#C7A76C]"
            />
          ) : (
            <div className="w-20 h-20 rounded-full bg-[#8062D9]/15 text-[#8062D9] flex items-center justify-center text-2xl font-bold">
              {(displayName || 'A').charAt(0).toUpperCase()}
            </div>
          )}
          <div className="space-y-2">
            <p className="text-sm font-semibold">Optional Profile Photo</p>
            <p className="text-xs text-[var(--text-secondary)]">
              For your profile avatar only (separate from cryptographic WebAuthn passkeys).
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={cameraOpen ? stopCamera : startCamera}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs font-semibold cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                {cameraOpen ? 'Close Camera' : 'Take Photo'}
              </button>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs font-semibold cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Upload Photo
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => setAvatarUrl(String(reader.result || ''));
                    reader.readAsDataURL(file);
                  }}
                />
              </label>
            </div>
          </div>
        </div>

        {cameraOpen && (
          <div className="flex flex-col items-start gap-2">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-48 h-48 rounded-xl object-cover border border-[#C7A76C]"
            />
            <button
              type="button"
              onClick={capturePhoto}
              className="px-4 py-1.5 rounded-lg bg-[#8062D9] text-white text-xs font-semibold cursor-pointer"
            >
              Capture Avatar
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-medium mb-1">Full Name</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] outline-none"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Phone Number (+91)</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] outline-none"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">City</label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] outline-none"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Country</label>
            <input
              type="text"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] outline-none"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Verified Account Email</label>
            <input
              type="email"
              disabled
              value={user?.email || ''}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] outline-none"
            />
          </div>
        </div>

        {(user?.accountType === 'candidate' || user?.accountType === 'both') && (
          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-medium mb-1">Profile Skills</label>
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-[var(--text-secondary)]">
                {candidateProfile?.skills?.length
                  ? candidateProfile.skills.join(' · ')
                  : 'Add skills in AI Skill Analysis or Onboarding'}
              </div>
            </div>
            <div>
              <label className="block font-medium mb-1">Career Goals</label>
              <textarea
                rows={2}
                value={careerGoals}
                onChange={(e) => setCareerGoals(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] outline-none"
              />
            </div>
          </div>
        )}

        {(user?.accountType === 'recruiter' || user?.accountType === 'both') && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-medium mb-1">Company Name</label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] outline-none"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Company Website</label>
              <input
                type="url"
                value={companyWebsite}
                onChange={(e) => setCompanyWebsite(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] outline-none"
              />
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="btn-sweep px-5 py-2.5 rounded-xl bg-[#0C1930] dark:bg-[#C7A76C] text-[#FAF8F2] dark:text-[#0C1930] text-xs font-semibold cursor-pointer"
        >
          {saving ? 'Saving...' : 'Save Profile Changes'}
        </button>
      </form>
      )}

      {/* SETTINGS MODE ONLY: Theme, ZIVA Language, Biometric Passkeys & Deletion */}
      {mode === 'settings' && (
      <>
      <form onSubmit={handleSave} className="anvesha-card rounded-2xl p-6 space-y-4">
        <h3 className="text-base font-bold">Workspace Preferences</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-medium mb-1">Preferred ZIVA Language</label>
            <select
              value={preferredLanguage}
              onChange={(e) =>
                setPreferredLanguage(e.target.value as 'English' | 'Hindi' | 'Hinglish')
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] outline-none"
            >
              <option value="English">English</option>
              <option value="Hindi">Hindi</option>
              <option value="Hinglish">Hinglish</option>
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Appearance Theme</label>
            <select
              value={preference}
              onChange={(e) => setPreference(e.target.value as 'light' | 'dark' | 'system')}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] outline-none"
            >
              <option value="light">Light (Ivory & Navy)</option>
              <option value="dark">Dark (Midnight Navy)</option>
              <option value="system">System Default</option>
            </select>
          </div>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="btn-sweep px-5 py-2.5 rounded-xl bg-[#0C1930] dark:bg-[#C7A76C] text-[#FAF8F2] dark:text-[#0C1930] text-xs font-semibold cursor-pointer"
        >
          {saving ? 'Saving...' : 'Save Preferences'}
        </button>
      </form>

      {/* Biometric Passkey (WebAuthn) Management */}
      <div className="anvesha-card rounded-2xl p-6 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-base font-bold flex items-center gap-2">
              <Fingerprint className="w-4 h-4 text-[#8062D9]" />
              Biometric Passkeys (Fingerprint / Face ID)
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Uses real WebAuthn FIDO2 device passkeys stored securely in your browser or OS authenticator—never raw biometric photos.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={deviceLabel}
            onChange={(e) => setDeviceLabel(e.target.value)}
            placeholder="Passkey device label"
            className="px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs outline-none"
          />
          <button
            type="button"
            onClick={handleEnrollPasskey}
            disabled={enrollingKey}
            className="px-4 py-2 rounded-xl bg-[#8062D9] text-white text-xs font-semibold cursor-pointer"
          >
            {enrollingKey ? 'Follow Device Prompt...' : 'Register Passkey'}
          </button>
        </div>

        {passkeys.length > 0 && (
          <div className="space-y-2">
            {passkeys.map((pk) => (
              <div
                key={pk.id}
                className="flex items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2.5 text-xs"
              >
                <span>
                  <strong>{pk.deviceName}</strong> · Added{' '}
                  {new Date(pk.createdAt).toLocaleDateString('en-IN')}
                </span>
                <button
                  type="button"
                  onClick={() => removePasskey(pk.id)}
                  className="text-red-500 hover:underline cursor-pointer"
                >
                  Revoke
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Account Deletion */}
      <div className="anvesha-card rounded-2xl p-6 border-red-500/30 space-y-3">
        <h3 className="text-sm font-bold text-red-600 dark:text-red-400">
          Delete Account & Data
        </h3>
        <p className="text-xs text-[var(--text-secondary)]">
          Permanently remove your ANVESHA profile, saved jobs, passkeys, and generated reports.
        </p>
        {!confirmDeleteAccount ? (
          <button
            type="button"
            onClick={() => setConfirmDeleteAccount(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-red-500/50 text-red-600 dark:text-red-400 text-xs font-semibold cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete My Account
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDeleteAccount}
              className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold cursor-pointer"
            >
              Confirm Permanent Deletion
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteAccount(false)}
              className="px-4 py-2 rounded-xl border border-[var(--border-hairline)] text-xs cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
      </>
      )}
    </div>
  );
}

export function SupportHubView({
  onStartDemoCall
}: {
  onStartDemoCall?: (report: StoredAnalysisReport) => void;
}) {
  const { user, candidateProfile } = useAuth();
  const [statusInfo, setStatusInfo] = useState<IntegrationStatusPayload | null>(null);
  const [myRequests, setMyRequests] = useState<Array<{ id: string; requestType: string; status: string; subject?: string; phone?: string; createdAt: string }>>([]);
  const [myOutbox, setMyOutbox] = useState<Array<{ id: string; to: string; subject: string; category: string; deliveryMode: string; htmlSnippet: string; htmlContent?: string; sentAt: string }>>([]);
  const [previewEmailHtml, setPreviewEmailHtml] = useState<string | null>(null);

  // Contact form
  const [name, setName] = useState(user?.displayName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [category, setCategory] = useState('Skill Analysis Support');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [contactConsent, setContactConsent] = useState(false);

  // Callback form
  const [cbPhone, setCbPhone] = useState(user?.phone || '+91 ');
  const [cbTime, setCbTime] = useState('11:00 AM – 2:00 PM IST');
  const [cbConsent, setCbConsent] = useState(false);

  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<IntegrationStatusPayload>('/api/integrations/status')
      .then(setStatusInfo)
      .catch(() => {});
    if (user) {
      apiRequest<{ requests: Array<{ id: string; requestType: string; status: string; subject?: string; phone?: string; createdAt: string }> }>('/api/support/my-requests')
        .then((r) => setMyRequests(r.requests || []))
        .catch(() => {});
      apiRequest<{ items: Array<{ id: string; to: string; subject: string; category: string; deliveryMode: string; htmlSnippet: string; htmlContent?: string; sentAt: string }> }>('/api/integrations/my-outbox')
        .then((o) => setMyOutbox(o.items || []))
        .catch(() => {});
    }
  }, [user]);

  const submitSupport = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      const res = await apiRequest<{ request: { id: string; requestType: string; status: string; subject?: string; createdAt: string } }>('/api/support/request', {
        method: 'POST',
        body: JSON.stringify({
          requestType: 'support',
          userId: user?.uid || 'guest',
          name,
          email,
          category,
          subject,
          message,
          consentGiven: contactConsent
        })
      });
      setMyRequests((prev) => [res.request, ...prev]);
      setSubject('');
      setMessage('');
      setFeedback(`Support ticket ${res.request.id} submitted.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed.');
    }
  };

  const submitCallback = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      const res = await apiRequest<{ request: { id: string; requestType: string; status: string; phone?: string; createdAt: string } }>('/api/support/request', {
        method: 'POST',
        body: JSON.stringify({
          requestType: 'callback',
          userId: user?.uid || 'guest',
          name,
          email,
          phone: cbPhone,
          preferredTime: cbTime,
          consentGiven: cbConsent
        })
      });
      setMyRequests((prev) => [res.request, ...prev]);
      setFeedback(`Callback scheduled (${res.request.id}) for ${cbTime}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Callback validation failed.');
    }
  };

  const waUrl = `https://wa.me/?text=${encodeURIComponent(
    'Namaste ANVESHA Support! I would like guidance on skill-gap analysis and career roles.'
  )}`;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-[#8062D9]">WhatsApp · Email · Callback · FAQ</p>
        <h2 className="text-2xl font-bold tracking-tight mt-0.5">Help, Support & Integrations Hub</h2>
        <p className="text-sm text-[var(--text-secondary)]">
          Transparent communication channels backed by honest integration status reporting.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-400/50 bg-red-500/10 p-3.5 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 text-xs text-emerald-700 dark:text-emerald-300">
          {feedback}
        </div>
      )}

      {/* Integration Status Cards */}
      {statusInfo && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          {[
            {
              label: statusInfo.gemini.label,
              val: statusInfo.gemini.configured ? 'Live (Configured)' : 'Needs GEMINI_API_KEY',
              ok: statusInfo.gemini.configured
            },
            {
              label: 'Transactional Email',
              val: `${statusInfo.email.provider}${statusInfo.email.configured ? ' (Live)' : ' (Sandbox)'}`,
              ok: statusInfo.email.configured
            },
            {
              label: 'WhatsApp Integration',
              val: statusInfo.whatsapp.configured ? 'Meta Cloud Live' : 'Click-to-Chat + Sandbox',
              ok: statusInfo.whatsapp.configured
            },
            {
              label: 'Callback Queue',
              val: statusInfo.telephony.provider,
              ok: statusInfo.telephony.configured
            }
          ].map((item) => (
            <div key={item.label} className="anvesha-card rounded-2xl p-4 space-y-1">
              <div className="text-[var(--text-secondary)]">{item.label}</div>
              <div className="font-semibold flex items-center gap-1.5">
                <CheckCircle2
                  className={`w-3.5 h-3.5 shrink-0 ${item.ok ? 'text-emerald-600' : 'text-[#8062D9]'}`}
                />
                <span>{item.val}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Support Ticket Form */}
        <form onSubmit={submitSupport} className="anvesha-card rounded-2xl p-6 space-y-3 text-xs">
          <h3 className="text-base font-bold flex items-center gap-2">
            <Mail className="w-4 h-4 text-[#C7A76C]" />
            Email & Support Enquiry
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your Name"
              className="px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] outline-none"
            />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email Address"
              className="px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] outline-none"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] outline-none"
          >
            <option>Skill Analysis Support</option>
            <option>Recruiter Verification</option>
            <option>ZIVA Career Advice Feedback</option>
            <option>Account & Security</option>
          </select>
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Subject"
            className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] outline-none"
          />
          <textarea
            rows={4}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="How can our team help you?"
            className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] outline-none"
          />
          <label className="flex items-start gap-2 text-[var(--text-secondary)]">
            <input
              type="checkbox"
              checked={contactConsent}
              onChange={(e) => setContactConsent(e.target.checked)}
              className="mt-0.5 accent-[#8062D9]"
            />
            <span>I consent to ANVESHA storing this support enquiry to respond to me.</span>
          </label>
          <button
            type="submit"
            className="btn-sweep px-5 py-2.5 rounded-xl bg-[#0C1930] dark:bg-[#C7A76C] text-[#FAF8F2] dark:text-[#0C1930] font-semibold cursor-pointer"
          >
            Submit Support Request
          </button>
        </form>

        {/* Callback & WhatsApp */}
        <div className="space-y-6">
          <form onSubmit={submitCallback} className="anvesha-card rounded-2xl p-6 space-y-3 text-xs">
            <h3 className="text-base font-bold flex items-center gap-2">
              <Phone className="w-4 h-4 text-[#8062D9]" />
              Request a Career / Recruiter Callback
            </h3>
            <p className="text-[var(--text-secondary)]">
              Enter your +91 Indian mobile number and preferred IST slot.
            </p>
            <input
              type="tel"
              required
              value={cbPhone}
              onChange={(e) => setCbPhone(e.target.value)}
              placeholder="+91 9876543210"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] outline-none"
            />
            <select
              value={cbTime}
              onChange={(e) => setCbTime(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] outline-none"
            >
              <option>11:00 AM – 2:00 PM IST</option>
              <option>2:00 PM – 5:00 PM IST</option>
              <option>5:00 PM – 7:30 PM IST</option>
            </select>
            <label className="flex items-start gap-2 text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={cbConsent}
                onChange={(e) => setCbConsent(e.target.checked)}
                className="mt-0.5 accent-[#8062D9]"
              />
              <span>I explicitly agree to receive a scheduled callback regarding my ANVESHA request.</span>
            </label>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#8062D9] text-white font-semibold cursor-pointer"
            >
              Schedule Callback
            </button>
          </form>

          <div className="anvesha-card rounded-2xl p-6 space-y-3 text-xs">
            <h3 className="text-base font-bold flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-emerald-600" />
              Direct WhatsApp, Phone & Demo AI Screening Call
            </h3>
            <p className="text-[var(--text-secondary)]">
              Connect instantly via WhatsApp, your email app, phone dialler, or pick up a live interactive AI Screening Call right now.
            </p>
            <div className="flex flex-wrap gap-2">
              <a
                href={waUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
              >
                <MessageCircle className="w-4 h-4" />
                Open WhatsApp
              </a>
              <a
                href={`mailto:${encodeURIComponent(user?.email || 'akhilaanish8764@gmail.com')}?subject=${encodeURIComponent('ANVESHA Career Support Enquiry')}`}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[var(--border-hairline)] font-semibold hover:border-[#C7A76C]"
              >
                <Mail className="w-4 h-4 text-[#C7A76C]" />
                Mail Client
              </a>
              {cbPhone.replace(/\D/g, '').length >= 8 && (
                <a
                  href={`tel:${cbPhone.replace(/[^\d+]/g, '')}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[var(--border-hairline)] font-semibold hover:border-[#8062D9]"
                >
                  <Phone className="w-4 h-4 text-[#8062D9]" />
                  Dial {cbPhone.trim()}
                </a>
              )}
              {onStartDemoCall && (
                <button
                  type="button"
                  onClick={() =>
                    onStartDemoCall({
                      id: `screening-${Date.now()}`,
                      ownerId: user?.uid || 'guest',
                      candidateName: user?.displayName || 'Candidate',
                      jobTitle:
                        candidateProfile?.preferredRoles?.[0] || 'Data Analyst & AI Associate',
                      weightedMatchScore: 85,
                      formulaExplanation: 'Interactive ZIVA voice screening session based on your profile skills.',
                      matchedRequiredSkills:
                        candidateProfile?.skills?.length
                          ? candidateProfile.skills.slice(0, 4)
                          : ['Python', 'SQL', 'Problem Solving', 'Communication'],
                      matchedPreferredSkills: ['Git'],
                      missingRequiredSkills:
                        candidateProfile?.skillsToImprove?.length
                          ? candidateProfile.skillsToImprove.slice(0, 2)
                          : ['System Design'],
                      missingPreferredSkills: [],
                      additionalSkills: [],
                      partialMatches: [],
                      experienceComparison: {
                        requiredYears: 2,
                        candidateYears: candidateProfile?.experienceYears || 2,
                        gapYears: 0,
                        summary: 'Profile experience evaluated for screening call'
                      },
                      educationComparison:
                        candidateProfile?.highestEducation || 'Relevant analytical background',
                      aiObservations: 'Matched for live interactive voice interview screening call.',
                      learningRoadmap: [],
                      humanReviewStatus: 'pending',
                      createdAt: new Date().toISOString(),
                      updatedAt: new Date().toISOString()
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#8062D9] text-white font-semibold hover:bg-[#7152CE] cursor-pointer"
                >
                  <PhoneCall className="w-4 h-4" />
                  Start Live ZIVA Screening Call
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Sent & Outbox Emails Viewer */}
      {myOutbox.length > 0 && (
        <div className="anvesha-card rounded-2xl p-6 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#C7A76C]" />
              Your Sent & Outbox Emails ({myOutbox.length})
            </h3>
            {previewEmailHtml && (
              <button
                type="button"
                onClick={() => setPreviewEmailHtml(null)}
                className="text-xs font-semibold text-[#8062D9] cursor-pointer"
              >
                Close Preview
              </button>
            )}
          </div>
          <div className="space-y-2">
            {myOutbox.map((mail) => (
              <div
                key={mail.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2.5"
              >
                <div className="min-w-0">
                  <div className="font-semibold truncate">{mail.subject}</div>
                  <div className="text-[11px] text-[var(--text-secondary)]">
                    To: {mail.to} · Mode: {mail.deliveryMode} ·{' '}
                    {new Date(mail.sentAt).toLocaleString('en-IN')}
                  </div>
                </div>
                {mail.htmlContent && (
                  <button
                    type="button"
                    onClick={() => setPreviewEmailHtml(mail.htmlContent || null)}
                    className="px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] font-semibold hover:border-[#C7A76C] cursor-pointer"
                  >
                    View Email
                  </button>
                )}
              </div>
            ))}
          </div>
          {previewEmailHtml && (
            <iframe
              title="ANVESHA Email Preview"
              srcDoc={previewEmailHtml}
              sandbox=""
              className="w-full h-80 rounded-xl border border-[var(--border-hairline)] bg-white"
            />
          )}
        </div>
      )}

      {/* FAQ Accordion */}
      <div className="anvesha-card rounded-2xl p-6 space-y-3">
        <h3 className="text-base font-bold flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-[#C7A76C]" />
          Frequently Asked Questions
        </h3>
        {[
          {
            q: 'Does ANVESHA automatically reject candidates?',
            a: 'No. Following Case Study 49 Responsible AI principles, ANVESHA only maps evidenced skills, gaps, and experience comparisons for human review.'
          },
          {
            q: 'Why does a skill appear in Missing Skills when I know it?',
            a: 'AI can only verify skills stated in your submitted resume. Absence from a resume does not mean lack of ability—you can edit your verified skill list anytime on the Dashboard.'
          },
          {
            q: 'How do Biometric Passkeys differ from Profile Photos?',
            a: 'Your optional profile photo is only a visual avatar. Fingerprint and Face ID login use cryptographic FIDO2/WebAuthn passkeys verified locally by your device.'
          }
        ].map((faq) => (
          <details key={faq.q} className="rounded-xl border border-[var(--border-hairline)] p-3.5 text-xs">
            <summary className="font-semibold cursor-pointer">{faq.q}</summary>
            <p className="mt-2 text-[var(--text-secondary)] leading-relaxed">{faq.a}</p>
          </details>
        ))}
      </div>

      {myRequests.length > 0 && (
        <div className="anvesha-card rounded-2xl p-5 space-y-2 text-xs">
          <h4 className="font-bold">Your Recent Requests</h4>
          {myRequests.map((r) => (
            <div key={r.id} className="flex items-center justify-between py-1.5 border-b border-[var(--border-hairline)] last:border-0">
              <span>
                <strong className="uppercase">{r.requestType}</strong> · {r.subject || r.phone}
              </span>
              <span className="capitalize text-[#8062D9] font-semibold">{r.status}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminDashboardView() {
  const [data, setData] = useState<{
    metrics: {
      totalUsers: number;
      totalCandidates: number;
      totalRecruiters: number;
      totalJobs: number;
      totalReports: number;
      aiCallsCount: number;
      openSupportCount: number;
    };
    recruiters: Array<{ uid: string; companyName: string; companyWebsite?: string; verificationStatus: string }>;
    supportRequests: Array<{ id: string; requestType: string; name: string; phone?: string; subject?: string; status: string }>;
    emailOutbox: Array<{ id: string; to: string; subject: string; deliveryMode: string; sentAt: string }>;
    auditLogs: Array<{ id: string; action: string; details: string; timestamp: string }>;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = async () => {
    try {
      const res = await apiRequest<NonNullable<typeof data>>('/api/admin/overview');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin access required.');
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  if (error) {
    return (
      <div className="anvesha-card rounded-2xl p-6 text-sm text-red-600 dark:text-red-400">
        {error}
      </div>
    );
  }

  if (!data) {
    return <div className="anvesha-card rounded-2xl p-6 text-sm">Loading admin metrics...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-[#8062D9]">ANVESHA Governance Console</p>
        <h2 className="text-2xl font-bold tracking-tight mt-0.5 flex items-center gap-2">
          <Shield className="w-5 h-5 text-[#C7A76C]" />
          Platform Administration
        </h2>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
        {[
          { label: 'Total Users', val: data.metrics.totalUsers },
          { label: 'Reports Generated', val: data.metrics.totalReports },
          { label: 'AI Calls', val: data.metrics.aiCallsCount },
          { label: 'Open Support Queue', val: data.metrics.openSupportCount }
        ].map((m) => (
          <div key={m.label} className="anvesha-card rounded-2xl p-4">
            <div className="text-[var(--text-secondary)]">{m.label}</div>
            <div className="text-2xl font-bold font-mono-tabular mt-1">{m.val}</div>
          </div>
        ))}
      </div>

      {/* Recruiter Verification Queue */}
      <div className="anvesha-card rounded-2xl p-5 space-y-3 text-xs">
        <h3 className="text-sm font-bold">Recruiter Company Verifications</h3>
        {data.recruiters.length === 0 ? (
          <p className="text-[var(--text-secondary)]">No recruiter profiles yet.</p>
        ) : (
          data.recruiters.map((r) => (
            <div
              key={r.uid}
              className="flex flex-wrap items-center justify-between gap-2 py-2 border-b border-[var(--border-hairline)] last:border-0"
            >
              <div>
                <strong>{r.companyName || 'Unnamed Organisation'}</strong> ·{' '}
                {r.companyWebsite || 'No website'} · Status:{' '}
                <span className="text-[#8062D9] font-semibold">{r.verificationStatus}</span>
              </div>
              <div className="flex gap-2">
                {(['verified', 'pending', 'unverified'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={async () => {
                      await apiRequest(`/api/admin/recruiter/${r.uid}/verify`, {
                        method: 'PATCH',
                        body: JSON.stringify({ verificationStatus: st })
                      });
                      loadOverview();
                    }}
                    className={`px-2.5 py-1 rounded-lg border cursor-pointer capitalize ${
                      r.verificationStatus === st ? 'bg-[#8062D9] text-white border-[#8062D9]' : ''
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Support Queue */}
      <div className="anvesha-card rounded-2xl p-5 space-y-3 text-xs">
        <h3 className="text-sm font-bold">Support & Callback Queue</h3>
        {data.supportRequests.length === 0 ? (
          <p className="text-[var(--text-secondary)]">No requests queued.</p>
        ) : (
          data.supportRequests.map((sr) => (
            <div
              key={sr.id}
              className="flex flex-wrap items-center justify-between gap-2 py-2 border-b border-[var(--border-hairline)] last:border-0"
            >
              <span>
                <strong className="uppercase">{sr.requestType}</strong> · {sr.name} ·{' '}
                {sr.subject || sr.phone} ({sr.status})
              </span>
              <button
                type="button"
                onClick={async () => {
                  await apiRequest(`/api/admin/support/${sr.id}`, {
                    method: 'PATCH',
                    body: JSON.stringify({ status: 'resolved' })
                  });
                  loadOverview();
                }}
                className="px-2.5 py-1 rounded-lg border border-emerald-500/40 text-emerald-600 cursor-pointer"
              >
                Mark Resolved
              </button>
            </div>
          ))
        )}
      </div>

      {/* Audit Logs */}
      <div className="anvesha-card rounded-2xl p-5 space-y-2 text-xs">
        <h3 className="text-sm font-bold">Recent Audit Logs</h3>
        <div className="max-h-60 overflow-y-auto space-y-1.5 font-mono-tabular">
          {data.auditLogs.map((log) => (
            <div key={log.id} className="text-[var(--text-secondary)]">
              [{new Date(log.timestamp).toLocaleTimeString('en-IN')}] <strong>{log.action}</strong>{' '}
              — {log.details}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function PrivacyPolicyView() {
  return (
    <div className="anvesha-card rounded-2xl p-6 sm:p-8 max-w-3xl space-y-4 text-sm leading-relaxed">
      <h2 className="text-2xl font-bold">ANVESHA Privacy Policy & Responsible AI Terms</h2>
      <p className="text-[var(--text-secondary)]">
        ANVESHA is built with strict privacy-first and human-in-the-loop guarantees:
      </p>
      <ul className="list-disc pl-5 space-y-2 text-[var(--text-secondary)] text-xs">
        <li>
          <strong>User-Owned Profiles & Deletion:</strong> Candidates and recruiters may inspect, edit, or delete their profile and generated reports at any time in Settings.
        </li>
        <li>
          <strong>Separation of Profile Photos & Biometrics:</strong> Optional camera photos are used strictly for visual avatars, whereas Fingerprint / Face ID login uses device-bound cryptographic WebAuthn passkeys.
        </li>
        <li>
          <strong>Human Review Mandate:</strong> All AI skill analyses assist human decision-making and never auto-reject applicants. Missing skills from a resume denote missing documentation, not proof of inability.
        </li>
        <li>
          <strong>Google Maps Platform Terms:</strong> ANVESHA integrates Google Maps Platform features to visualise real job locations and is subject to the Google Maps End User Additional Terms of Service and Google Privacy Policy.
        </li>
      </ul>
    </div>
  );
}

export function AboutAppView({
  onNavigate,
  onOpenZiva
}: {
  onNavigate?: (view: string) => void;
  onOpenZiva?: () => void;
}) {
  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <p className="text-xs font-medium text-[#C7A76C]">
          Case Study 49 · Multi-Stage AI Skill Intelligence Platform
        </p>
        <h2 className="text-2xl font-bold tracking-tight mt-0.5 flex items-center gap-2">
          <Info className="w-6 h-6 text-[#8062D9]" />
          About ANVESHA
        </h2>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          Discover. Connect. Grow. — Transparent AI career and recruitment intelligence crafted for India's talent ecosystem.
        </p>
      </div>

      <div className="anvesha-card rounded-2xl p-6 space-y-4 text-sm leading-relaxed">
        <h3 className="text-base font-bold">Our Mission & Case Study 49 Solution</h3>
        <p className="text-[var(--text-secondary)] text-xs sm:text-sm">
          ANVESHA solves the manual bottleneck of comparing heterogeneous job descriptions against PDF, DOCX, TXT, and scanned resumes. Instead of opaque black-box scoring, ANVESHA executes a 4-stage pipeline that separates mandatory vs preferred requirements, grounds every extracted skill in verbatim resume evidence, compares semantic equivalents honestly, and outputs audit-ready PDF & JSON reports for human review.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2">
          {[
            {
              title: 'Stage 01 — JD Requirement Extractor',
              desc: 'Parses mandatory skills, preferred tools, minimum experience, and education without inventing unlisted demands.'
            },
            {
              title: 'Stage 02 — Evidence-Backed Resume Agent',
              desc: 'Extracts skills strictly from submitted text with verbatim snippets and zero pedigree or demographic bias.'
            },
            {
              title: 'Stage 03 — Semantic Skill Comparison',
              desc: 'Matches exact terms and verified equivalents (e.g., NLP ↔ Natural Language Processing) while surfacing transferable gaps.'
            },
            {
              title: 'Stage 04 — Live Jobs, Maps & ZIVA Coach',
              desc: 'Connects users to live Indian market roles via Naukri/LinkedIn, Google Maps office pins, WhatsApp/Email alerts, and ZIVA voice screening.'
            }
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 space-y-1"
            >
              <div className="font-bold text-[var(--text-primary)]">{item.title}</div>
              <p className="text-[var(--text-secondary)]">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="anvesha-card ai-glow-surface rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-semibold text-[#8062D9]">Built With Purpose</div>
          <h3 className="text-base font-bold">Created by Akhilaa · 2026</h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Designed with Ivory, Navy & Champagne Gold editorial craft + ZIVA AI career support in English, Hindi, and Hinglish.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          {onOpenZiva && (
            <button
              type="button"
              onClick={onOpenZiva}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#8062D9] text-white text-xs font-semibold cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Chat with ZIVA
            </button>
          )}
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('explore-jobs')}
              className="px-4 py-2 rounded-xl border border-[var(--border-hairline)] text-xs font-semibold hover:border-[#C7A76C] cursor-pointer"
            >
              Explore Live Jobs
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

