import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { signInWithPopup, signOut } from 'firebase/auth';
import { startRegistration, startAuthentication } from '@simplewebauthn/browser';
import type { PublicKeyCredentialCreationOptionsJSON, PublicKeyCredentialRequestOptionsJSON } from '@simplewebauthn/browser';
import { auth, googleProvider, githubProvider, appleProvider } from '../lib/firebase';
import { apiRequest, getAuthToken, setAuthToken } from '../lib/api';

export interface AuthUser {
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  authProvider: 'email' | 'google' | 'github' | 'apple' | 'passkey';
  accountType: 'candidate' | 'recruiter' | 'both' | 'admin';
  onboardingComplete: boolean;
  profileCompletion: number;
  avatarUrl?: string;
  phone?: string;
  city?: string;
  country?: string;
  preferredLanguage: 'English' | 'Hindi' | 'Hinglish';
  createdAt: string;
  updatedAt: string;
}

export interface CandidateProfileData {
  uid?: string;
  careerStage: string;
  fullName: string;
  preferredName?: string;
  ageRange?: string;
  city?: string;
  country?: string;
  preferredLanguage?: 'English' | 'Hindi' | 'Hinglish';
  highestEducation?: string;
  college?: string;
  degree?: string;
  specialisation?: string;
  currentYear?: string;
  graduationYear?: string;
  academicStatus?: string;
  skills: string[];
  strongestSkills: string[];
  tools?: string[];
  proficiencyLevel?: string;
  skillsToImprove: string[];
  certifications?: string[];
  hasNoExperience: boolean;
  experienceYears: number;
  internships?: Array<{ title: string; organisation: string; duration: string; responsibilities: string }>;
  projects?: Array<{ name: string; description: string; technologies: string }>;
  achievements?: string;
  employmentTypes?: string[];
  preferredRoles: string[];
  preferredIndustries: string[];
  preferredLocation?: string;
  workPreference?: string;
  expectedSalary?: string;
  availability?: string;
  careerGoals?: string;
  resumeFileName?: string;
  resumeText?: string;
  linkedinUrl?: string;
  githubUrl?: string;
  portfolioUrl?: string;
  extractedProfile?: Record<string, unknown>;
}

export interface RecruiterProfileData {
  uid?: string;
  recruiterRole: string;
  companyName: string;
  companyWebsite?: string;
  industry?: string;
  companySize?: string;
  companyLocation?: string;
  professionalEmail?: string;
  verificationStatus: 'unverified' | 'pending' | 'verified';
  hiringRequirements?: {
    position?: string;
    department?: string;
    headcount?: number;
    experienceLevel?: string;
    education?: string;
    mandatorySkills?: string[];
    preferredSkills?: string[];
    jobLocation?: string;
    salaryRange?: string;
    employmentType?: string;
  };
}

export interface PasskeySummary {
  id: string;
  deviceName: string;
  createdAt: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  candidateProfile: CandidateProfileData | null;
  recruiterProfile: RecruiterProfileData | null;
  passkeys: PasskeySummary[];
  loading: boolean;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (email: string, password: string, displayName: string) => Promise<{ deliveryMode: string; sandboxNotice?: string }>;
  verifyEmailOtp: (email: string, otp: string) => Promise<void>;
  resendOtp: (email: string, purpose?: 'verify_email' | 'password_reset') => Promise<{ deliveryMode: string }>;
  signInWithSocial: (provider: 'google' | 'github' | 'apple') => Promise<void>;
  signInWithPasskey: (email?: string) => Promise<void>;
  enrollPasskey: (deviceName?: string) => Promise<void>;
  removePasskey: (id: string) => Promise<void>;
  saveOnboarding: (payload: Record<string, unknown>) => Promise<void>;
  refreshProfile: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [candidateProfile, setCandidateProfile] = useState<CandidateProfileData | null>(null);
  const [recruiterProfile, setRecruiterProfile] = useState<RecruiterProfileData | null>(null);
  const [passkeys, setPasskeys] = useState<PasskeySummary[]>([]);
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    try {
      const data = await apiRequest<{
        user: AuthUser;
        candidateProfile: CandidateProfileData | null;
        recruiterProfile: RecruiterProfileData | null;
        passkeys: PasskeySummary[];
      }>('/api/auth/me');
      setUser(data.user);
      setCandidateProfile(data.candidateProfile);
      setRecruiterProfile(data.recruiterProfile);
      setPasskeys(data.passkeys || []);
    } catch {
      setAuthToken(null);
      setUser(null);
      setCandidateProfile(null);
      setRecruiterProfile(null);
      setPasskeys([]);
    }
  }, []);

  // Rehydrate persisted bearer session or Firebase Google/GitHub/Apple session once on mount
  useEffect(() => {
    let active = true;
    let initialResolved = false;

    const bootstrapStoredSession = async () => {
      const storedToken = getAuthToken();
      if (storedToken) {
        await refreshProfile();
      }
      initialResolved = true;
      if (active) setLoading(false);
    };

    bootstrapStoredSession();

    const unsubscribe = auth.onAuthStateChanged(async (fbUser) => {
      if (!active) return;
      if (fbUser && !getAuthToken()) {
        try {
          const idToken = await fbUser.getIdToken();
          const synced = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/firebase-sync', {
            method: 'POST',
            body: JSON.stringify({ idToken })
          });
          setAuthToken(synced.token);
          await refreshProfile();
        } catch {
          // Non-fatal
        }
      }
      if (active && initialResolved) setLoading(false);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [refreshProfile]);

  const loginWithEmail = async (email: string, password: string) => {
    const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    setAuthToken(res.token);
    await refreshProfile();
  };

  const registerWithEmail = async (email: string, password: string, displayName: string) => {
    return apiRequest<{ deliveryMode: string; sandboxNotice?: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, displayName })
    });
  };

  const verifyEmailOtp = async (email: string, otp: string) => {
    const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ email, otp })
    });
    setAuthToken(res.token);
    await refreshProfile();
  };

  const resendOtp = async (email: string, purpose: 'verify_email' | 'password_reset' = 'verify_email') => {
    return apiRequest<{ deliveryMode: string }>('/api/auth/resend-otp', {
      method: 'POST',
      body: JSON.stringify({ email, purpose })
    });
  };

  const signInWithSocial = async (providerName: 'google' | 'github' | 'apple') => {
    const provider =
      providerName === 'google'
        ? googleProvider
        : providerName === 'github'
        ? githubProvider
        : appleProvider;

    const cred = await signInWithPopup(auth, provider);
    const idToken = await cred.user.getIdToken();
    const synced = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/firebase-sync', {
      method: 'POST',
      body: JSON.stringify({ idToken })
    });
    setAuthToken(synced.token);
    await refreshProfile();
  };

  const signInWithPasskey = async (email?: string) => {
    const options = await apiRequest<PublicKeyCredentialRequestOptionsJSON>('/api/webauthn/login-options', {
      method: 'POST',
      body: JSON.stringify({ email: email || undefined })
    });
    const assertion = await startAuthentication({ optionsJSON: options });
    const res = await apiRequest<{ token: string; user: AuthUser }>('/api/webauthn/login-verify', {
      method: 'POST',
      body: JSON.stringify({ response: assertion, challenge: options.challenge })
    });
    setAuthToken(res.token);
    await refreshProfile();
  };

  const enrollPasskey = async (deviceName?: string) => {
    const options = await apiRequest<PublicKeyCredentialCreationOptionsJSON>('/api/webauthn/register-options', {
      method: 'POST'
    });
    const attestation = await startRegistration({ optionsJSON: options });
    const res = await apiRequest<{ verified: boolean; passkeys: PasskeySummary[] }>(
      '/api/webauthn/register-verify',
      {
        method: 'POST',
        body: JSON.stringify({ response: attestation, deviceName })
      }
    );
    setPasskeys(res.passkeys || []);
  };

  const removePasskey = async (id: string) => {
    await apiRequest(`/api/webauthn/credentials/${id}`, { method: 'DELETE' });
    setPasskeys((prev) => prev.filter((p) => p.id !== id));
  };

  const saveOnboarding = async (payload: Record<string, unknown>) => {
    const res = await apiRequest<{
      user: AuthUser;
      candidateProfile: CandidateProfileData | null;
      recruiterProfile: RecruiterProfileData | null;
    }>('/api/onboarding/save', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    setUser(res.user);
    setCandidateProfile(res.candidateProfile);
    setRecruiterProfile(res.recruiterProfile);
  };

  const logout = async () => {
    setAuthToken(null);
    setUser(null);
    setCandidateProfile(null);
    setRecruiterProfile(null);
    setPasskeys([]);
    try {
      await signOut(auth);
    } catch {
      // Ignore Firebase signout error if email session
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        candidateProfile,
        recruiterProfile,
        passkeys,
        loading,
        loginWithEmail,
        registerWithEmail,
        verifyEmailOtp,
        resendOtp,
        signInWithSocial,
        signInWithPasskey,
        enrollPasskey,
        removePasskey,
        saveOnboarding,
        refreshProfile,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
