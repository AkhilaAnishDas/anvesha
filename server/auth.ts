import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { Request, Response, NextFunction } from 'express';
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse
} from '@simplewebauthn/server';
import type {
  RegistrationResponseJSON,
  AuthenticationResponseJSON
} from '@simplewebauthn/server';
import { readDb, writeDb, appendAuditLog, type StoredUser } from './storage.ts';
import { sendTransactionalEmail } from './integrations.ts';

function resolveSessionSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16) {
    return process.env.SESSION_SECRET.trim();
  }
  const dataDir = path.resolve(process.cwd(), 'data');
  const secretFile = path.resolve(dataDir, '.session_secret');
  try {
    if (fs.existsSync(secretFile)) {
      const existing = fs.readFileSync(secretFile, 'utf-8').trim();
      if (existing.length >= 32) return existing;
    }
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(secretFile, generated, { encoding: 'utf-8', mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

function loadFirebaseRuntimeConfig(): { apiKey?: string; projectId?: string } {
  const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  try {
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as {
        apiKey?: string;
        projectId?: string;
      };
      return {
        apiKey: parsed.apiKey || process.env.FIREBASE_API_KEY || process.env.VITE_FIREBASE_API_KEY,
        projectId: parsed.projectId || process.env.FIREBASE_PROJECT_ID
      };
    }
  } catch {
    // Fallback to env vars below
  }
  return {
    apiKey: process.env.FIREBASE_API_KEY || process.env.VITE_FIREBASE_API_KEY,
    projectId: process.env.FIREBASE_PROJECT_ID
  };
}

const SESSION_SECRET = resolveSessionSecret();
const OTP_EXPIRY_MS = 10 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 30 * 1000;
const MAX_OTP_ATTEMPTS = 5;

const pendingWebAuthnChallenges = new Map<
  string,
  { challenge: string; userId?: string; expiresAt: number }
>();

export interface AuthenticatedRequest extends Request {
  user?: StoredUser;
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const target = Buffer.from(storedHash, 'hex');
  if (derived.length !== target.length) return false;
  return crypto.timingSafeEqual(derived, target);
}

function hashOtp(otp: string, salt: string): string {
  return crypto.createHash('sha256').update(`${salt}:${otp}`).digest('hex');
}

export function signSessionToken(uid: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      uid,
      iat: Date.now(),
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string): { uid: string } | null {
  try {
    const [payload, sig] = token.split('.');
    if (!payload || !sig) return null;
    const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      uid: string;
      exp: number;
    };
    if (!decoded.uid || Date.now() > decoded.exp) return null;
    return { uid: decoded.uid };
  } catch {
    return null;
  }
}

export function sanitizeUser(user: StoredUser): Omit<StoredUser, 'passwordHash' | 'passwordSalt'> {
  const { passwordHash: _ph, passwordSalt: _ps, ...safe } = user;
  return safe;
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const verified = verifySessionToken(token);
  if (!verified) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  const db = readDb();
  const user = db.users.find((u) => u.uid === verified.uid);
  if (!user) {
    res.status(401).json({ error: 'Account not found.' });
    return;
  }
  req.user = user;
  next();
}

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const isOwnerAdmin =
    req.user.accountType === 'admin' || req.user.email.toLowerCase() === 'akhilaanish8764@gmail.com';
  if (!isOwnerAdmin) {
    res.status(403).json({ error: 'Administrator privileges required.' });
    return;
  }
  next();
}

function getRpContext(req: Request): { rpID: string; expectedOrigins: string[] } {
  const hostHeader = (req.headers['x-forwarded-host'] as string) || req.headers.host || 'localhost:3000';
  const cleanHost = hostHeader.split(',')[0].trim();
  const rpID = cleanHost.split(':')[0];
  const protoHeader = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
  const proto = protoHeader.split(',')[0].trim();
  const originHeader = req.headers.origin;
  const derivedOrigin = `${proto}://${cleanHost}`;
  const expectedOrigins = Array.from(
    new Set(
      [
        originHeader && /^https?:\/\//i.test(originHeader) ? originHeader : null,
        derivedOrigin,
        `https://${cleanHost}`,
        `http://${cleanHost}`
      ].filter((v): v is string => Boolean(v))
    )
  );
  return { rpID, expectedOrigins };
}

export async function registerWithEmail(req: Request, res: Response): Promise<void> {
  const { email, password, displayName } = req.body as {
    email?: string;
    password?: string;
    displayName?: string;
  };
  const cleanEmail = (email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (!password || password.length < 8) {
    res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    return;
  }

  const db = readDb();
  const existing = db.users.find((u) => u.email === cleanEmail);
  if (existing && existing.emailVerified) {
    res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
    return;
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const passwordHash = hashPassword(password, salt);
  const now = new Date().toISOString();
  const uid = existing?.uid || `usr_${crypto.randomBytes(10).toString('hex')}`;
  const isAdminEmail = cleanEmail === 'akhilaanish8764@gmail.com';

  const userRecord: StoredUser = {
    uid,
    email: cleanEmail,
    displayName: (displayName || cleanEmail.split('@')[0]).trim().slice(0, 80),
    passwordHash,
    passwordSalt: salt,
    emailVerified: false,
    authProvider: 'email',
    accountType: isAdminEmail ? 'admin' : 'candidate',
    onboardingComplete: false,
    profileCompletion: 15,
    preferredLanguage: 'English',
    createdAt: existing?.createdAt || now,
    updatedAt: now
  };

  if (existing) {
    const idx = db.users.findIndex((u) => u.uid === existing.uid);
    db.users[idx] = userRecord;
  } else {
    db.users.push(userRecord);
  }

  // Generate real random 6-digit OTP
  const otpCode = String(crypto.randomInt(100000, 1000000));
  const otpSalt = crypto.randomBytes(12).toString('hex');
  db.otps = db.otps.filter((o) => !(o.email === cleanEmail && o.purpose === 'verify_email'));
  db.otps.push({
    email: cleanEmail,
    purpose: 'verify_email',
    otpHash: hashOtp(otpCode, otpSalt),
    salt: otpSalt,
    expiresAt: Date.now() + OTP_EXPIRY_MS,
    attempts: 0,
    lastSentAt: Date.now()
  });

  writeDb(db);
  appendAuditLog(uid, 'REGISTER_EMAIL', cleanEmail, 'Account created; verification OTP issued.');

  const emailResult = await sendTransactionalEmail({
    to: cleanEmail,
    subject: 'Verify your ANVESHA account — One-Time Verification Code',
    category: 'email_verification',
    recipientName: userRecord.displayName,
    headline: 'Verify Your Email Address',
    bodyText: `Use the 6-digit verification code below to verify your ANVESHA account. This code expires in 10 minutes.`,
    otpCode
  });

  res.status(201).json({
    message: 'Verification OTP generated and dispatched.',
    email: cleanEmail,
    deliveryMode: emailResult.deliveryMode,
    sandboxNotice:
      emailResult.deliveryMode === 'sandbox_preview'
        ? 'Sandbox Outbox preview active: click "Use Code" below to verify immediately, even with test emails.'
        : undefined
  });
}

export async function resendOtp(req: Request, res: Response): Promise<void> {
  const { email, purpose } = req.body as { email?: string; purpose?: 'verify_email' | 'password_reset' };
  const cleanEmail = (email || '').trim().toLowerCase();
  const targetPurpose = purpose === 'password_reset' ? 'password_reset' : 'verify_email';
  const db = readDb();
  const user = db.users.find((u) => u.email === cleanEmail);
  if (!user) {
    res.status(404).json({ error: 'No account found for this email address.' });
    return;
  }

  const prev = db.otps.find((o) => o.email === cleanEmail && o.purpose === targetPurpose);
  if (prev && Date.now() - prev.lastSentAt < OTP_RESEND_COOLDOWN_MS) {
    const waitSec = Math.ceil((OTP_RESEND_COOLDOWN_MS - (Date.now() - prev.lastSentAt)) / 1000);
    res.status(429).json({ error: `Please wait ${waitSec}s before requesting a new code.` });
    return;
  }

  const otpCode = String(crypto.randomInt(100000, 1000000));
  const otpSalt = crypto.randomBytes(12).toString('hex');
  db.otps = db.otps.filter((o) => !(o.email === cleanEmail && o.purpose === targetPurpose));
  db.otps.push({
    email: cleanEmail,
    purpose: targetPurpose,
    otpHash: hashOtp(otpCode, otpSalt),
    salt: otpSalt,
    expiresAt: Date.now() + OTP_EXPIRY_MS,
    attempts: 0,
    lastSentAt: Date.now()
  });
  writeDb(db);

  const emailResult = await sendTransactionalEmail({
    to: cleanEmail,
    subject:
      targetPurpose === 'password_reset'
        ? 'ANVESHA Password Reset Code'
        : 'ANVESHA Verification Code (Resent)',
    category: targetPurpose,
    recipientName: user.displayName,
    headline: targetPurpose === 'password_reset' ? 'Reset Your Password' : 'Verify Your Email Address',
    bodyText: `Your 6-digit ANVESHA security code is shown below. It expires in 10 minutes.`,
    otpCode
  });

  res.json({
    message: 'New verification code sent.',
    deliveryMode: emailResult.deliveryMode
  });
}

export function verifyEmailOtp(req: Request, res: Response): void {
  const { email, otp } = req.body as { email?: string; otp?: string };
  const cleanEmail = (email || '').trim().toLowerCase();
  const cleanOtp = (otp || '').trim();
  if (!cleanEmail || !/^\d{6}$/.test(cleanOtp)) {
    res.status(400).json({ error: 'Enter a valid 6-digit OTP code.' });
    return;
  }

  const db = readDb();
  const record = db.otps.find((o) => o.email === cleanEmail && o.purpose === 'verify_email');
  if (!record) {
    res.status(400).json({ error: 'No active verification code found. Request a new code.' });
    return;
  }
  if (Date.now() > record.expiresAt) {
    res.status(400).json({ error: 'This verification code has expired. Please request a new one.' });
    return;
  }
  if (record.attempts >= MAX_OTP_ATTEMPTS) {
    res.status(429).json({ error: 'Maximum verification attempts exceeded. Please request a new code.' });
    return;
  }

  const candidateHash = hashOtp(cleanOtp, record.salt);
  if (candidateHash !== record.otpHash) {
    record.attempts += 1;
    writeDb(db);
    res.status(400).json({
      error: `Invalid OTP code. ${MAX_OTP_ATTEMPTS - record.attempts} attempt(s) remaining.`
    });
    return;
  }

  const user = db.users.find((u) => u.email === cleanEmail);
  if (!user) {
    res.status(404).json({ error: 'User account not found.' });
    return;
  }

  user.emailVerified = true;
  user.updatedAt = new Date().toISOString();
  db.otps = db.otps.filter((o) => !(o.email === cleanEmail && o.purpose === 'verify_email'));
  writeDb(db);
  appendAuditLog(user.uid, 'VERIFY_EMAIL_OTP', cleanEmail, 'Email verified via OTP.');

  const token = signSessionToken(user.uid);
  res.json({ token, user: sanitizeUser(user) });
}

export function loginWithEmail(req: Request, res: Response): void {
  const { email, password } = req.body as { email?: string; password?: string };
  const cleanEmail = (email || '').trim().toLowerCase();
  if (!cleanEmail || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const db = readDb();
  const user = db.users.find((u) => u.email === cleanEmail);
  if (!user || !user.passwordHash || !user.passwordSalt) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  if (!verifyPassword(password, user.passwordSalt, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  if (!user.emailVerified) {
    res.status(403).json({
      error: 'Email address not yet verified. Please verify using your OTP.',
      needsVerification: true,
      email: cleanEmail
    });
    return;
  }

  appendAuditLog(user.uid, 'LOGIN_EMAIL', cleanEmail, 'Signed in with email and password.');
  const token = signSessionToken(user.uid);
  res.json({ token, user: sanitizeUser(user) });
}

export async function requestPasswordReset(req: Request, res: Response): Promise<void> {
  const { email } = req.body as { email?: string };
  const cleanEmail = (email || '').trim().toLowerCase();
  const db = readDb();
  const user = db.users.find((u) => u.email === cleanEmail);
  if (!user) {
    res.json({
      message: 'If an account matches this email, a password reset OTP has been issued.'
    });
    return;
  }

  const otpCode = String(crypto.randomInt(100000, 1000000));
  const otpSalt = crypto.randomBytes(12).toString('hex');
  db.otps = db.otps.filter((o) => !(o.email === cleanEmail && o.purpose === 'password_reset'));
  db.otps.push({
    email: cleanEmail,
    purpose: 'password_reset',
    otpHash: hashOtp(otpCode, otpSalt),
    salt: otpSalt,
    expiresAt: Date.now() + OTP_EXPIRY_MS,
    attempts: 0,
    lastSentAt: Date.now()
  });
  writeDb(db);

  const emailResult = await sendTransactionalEmail({
    to: cleanEmail,
    subject: 'ANVESHA Password Reset Verification Code',
    category: 'password_reset',
    recipientName: user.displayName,
    headline: 'Password Reset Request',
    bodyText: 'Use this 6-digit code to set a new password for your ANVESHA account.',
    otpCode
  });

  res.json({
    message: 'Password reset code dispatched.',
    deliveryMode: emailResult.deliveryMode
  });
}

export function confirmPasswordReset(req: Request, res: Response): void {
  const { email, otp, newPassword } = req.body as {
    email?: string;
    otp?: string;
    newPassword?: string;
  };
  const cleanEmail = (email || '').trim().toLowerCase();
  const cleanOtp = (otp || '').trim();
  if (!newPassword || newPassword.length < 8) {
    res.status(400).json({ error: 'New password must be at least 8 characters.' });
    return;
  }
  const db = readDb();
  const record = db.otps.find((o) => o.email === cleanEmail && o.purpose === 'password_reset');
  if (!record || Date.now() > record.expiresAt || record.attempts >= MAX_OTP_ATTEMPTS) {
    res.status(400).json({ error: 'Reset code is invalid or expired.' });
    return;
  }
  if (hashOtp(cleanOtp, record.salt) !== record.otpHash) {
    record.attempts += 1;
    writeDb(db);
    res.status(400).json({ error: 'Incorrect reset OTP code.' });
    return;
  }
  const user = db.users.find((u) => u.email === cleanEmail);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  const salt = crypto.randomBytes(16).toString('hex');
  user.passwordSalt = salt;
  user.passwordHash = hashPassword(newPassword, salt);
  user.emailVerified = true;
  user.updatedAt = new Date().toISOString();
  db.otps = db.otps.filter((o) => !(o.email === cleanEmail && o.purpose === 'password_reset'));
  writeDb(db);
  appendAuditLog(user.uid, 'PASSWORD_RESET', cleanEmail, 'Password updated via verified OTP.');
  res.json({ message: 'Password updated successfully. You may now sign in.' });
}

// Verify Firebase ID token via Google Identity Toolkit REST API and issue app Bearer token
export async function syncFirebaseSession(req: Request, res: Response): Promise<void> {
  const { idToken } = req.body as { idToken?: string };
  if (!idToken) {
    res.status(400).json({ error: 'Firebase ID token is required.' });
    return;
  }

  try {
    const firebaseConfig = loadFirebaseRuntimeConfig();
    if (!firebaseConfig.apiKey) {
      res.status(503).json({
        error: 'Firebase Web API key is not configured on this instance. Use Email + OTP Sign-In or add firebase-applet-config.json.'
      });
      return;
    }
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${firebaseConfig.apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken })
      }
    );
    if (!lookupRes.ok) {
      res.status(401).json({ error: 'Could not verify Firebase session token.' });
      return;
    }
    const data = (await lookupRes.json()) as {
      users?: Array<{
        localId: string;
        email?: string;
        emailVerified?: boolean;
        displayName?: string;
        photoUrl?: string;
        providerUserInfo?: Array<{ providerId?: string }>;
      }>;
    };
    const fbUser = data.users?.[0];
    if (!fbUser || !fbUser.email) {
      res.status(401).json({ error: 'Invalid Firebase account payload.' });
      return;
    }

    const cleanEmail = fbUser.email.toLowerCase();
    const providerId = fbUser.providerUserInfo?.[0]?.providerId || 'google.com';
    const mappedProvider: StoredUser['authProvider'] =
      providerId.includes('github')
        ? 'github'
        : providerId.includes('apple')
        ? 'apple'
        : 'google';

    const db = readDb();
    let user = db.users.find((u) => u.uid === fbUser.localId || u.email === cleanEmail);
    const now = new Date().toISOString();
    const isAdminEmail = cleanEmail === 'akhilaanish8764@gmail.com';

    if (!user) {
      user = {
        uid: fbUser.localId,
        email: cleanEmail,
        displayName: fbUser.displayName || cleanEmail.split('@')[0],
        emailVerified: Boolean(fbUser.emailVerified),
        authProvider: mappedProvider,
        accountType: isAdminEmail ? 'admin' : 'candidate',
        onboardingComplete: false,
        profileCompletion: 20,
        avatarUrl: fbUser.photoUrl,
        preferredLanguage: 'English',
        createdAt: now,
        updatedAt: now
      };
      db.users.push(user);
    } else {
      user.emailVerified = user.emailVerified || Boolean(fbUser.emailVerified);
      user.updatedAt = now;
      if (!user.avatarUrl && fbUser.photoUrl) user.avatarUrl = fbUser.photoUrl;
    }

    writeDb(db);
    appendAuditLog(user.uid, 'LOGIN_OAUTH', cleanEmail, `Authenticated via ${mappedProvider}`);
    const token = signSessionToken(user.uid);
    res.json({ token, user: sanitizeUser(user) });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Firebase verification failed';
    res.status(500).json({ error: msg });
  }
}

// --- WebAuthn / Passkeys (Fingerprint / Face ID / Device Authenticators) ---
export async function getWebAuthnRegisterOptions(req: AuthenticatedRequest, res: Response): Promise<void> {
  const user = req.user!;
  const { rpID } = getRpContext(req);
  const db = readDb();
  const userPasskeys = db.passkeys.filter((p) => p.userId === user.uid);

  const options = await generateRegistrationOptions({
    rpName: 'ANVESHA Career Intelligence',
    rpID,
    userName: user.email,
    userDisplayName: user.displayName,
    attestationType: 'none',
    authenticatorSelection: {
      residentKey: 'preferred',
      userVerification: 'preferred'
    },
    excludeCredentials: userPasskeys.map((pk) => ({
      id: pk.credentialID,
      transports: pk.transports as AuthenticatorTransport[] | undefined
    }))
  });

  pendingWebAuthnChallenges.set(`reg:${user.uid}`, {
    challenge: options.challenge,
    userId: user.uid,
    expiresAt: Date.now() + 5 * 60 * 1000
  });

  res.json(options);
}

export async function verifyWebAuthnRegister(req: AuthenticatedRequest, res: Response): Promise<void> {
  const user = req.user!;
  const { rpID, expectedOrigins } = getRpContext(req);
  const { response, deviceName } = req.body as {
    response?: RegistrationResponseJSON;
    deviceName?: string;
  };
  if (!response) {
    res.status(400).json({ error: 'Missing WebAuthn registration response.' });
    return;
  }

  const saved = pendingWebAuthnChallenges.get(`reg:${user.uid}`);
  if (!saved || Date.now() > saved.expiresAt) {
    res.status(400).json({ error: 'Passkey registration challenge expired. Please try again.' });
    return;
  }

  try {
    const verification = await verifyRegistrationResponse({
      response,
      expectedChallenge: saved.challenge,
      expectedOrigin: expectedOrigins,
      expectedRPID: rpID,
      requireUserVerification: false
    });

    if (!verification.verified || !verification.registrationInfo) {
      res.status(400).json({ error: 'Device biometric verification failed.' });
      return;
    }

    const { credential } = verification.registrationInfo;
    const db = readDb();
    db.passkeys.push({
      id: `pk_${crypto.randomBytes(8).toString('hex')}`,
      userId: user.uid,
      credentialID: credential.id,
      publicKeyBase64: Buffer.from(credential.publicKey).toString('base64url'),
      counter: credential.counter,
      transports: credential.transports,
      deviceName: (deviceName || 'Device Biometric Passkey').slice(0, 80),
      createdAt: new Date().toISOString()
    });
    writeDb(db);
    pendingWebAuthnChallenges.delete(`reg:${user.uid}`);
    appendAuditLog(user.uid, 'PASSKEY_ENROLLED', user.email, 'WebAuthn biometric passkey enrolled.');

    res.json({ verified: true, passkeys: db.passkeys.filter((p) => p.userId === user.uid) });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Passkey enrollment failed.'
    });
  }
}

export async function getWebAuthnLoginOptions(req: Request, res: Response): Promise<void> {
  const { email } = req.body as { email?: string };
  const cleanEmail = (email || '').trim().toLowerCase();
  const { rpID } = getRpContext(req);
  const db = readDb();

  let allowCredentials: Array<{ id: string; transports?: AuthenticatorTransport[] }> | undefined;
  let userId: string | undefined;

  if (cleanEmail) {
    const user = db.users.find((u) => u.email === cleanEmail);
    if (!user) {
      res.status(404).json({ error: 'No account found with that email.' });
      return;
    }
    const keys = db.passkeys.filter((p) => p.userId === user.uid);
    if (keys.length === 0) {
      res.status(404).json({
        error: 'No biometric passkey is enrolled for this account yet. Sign in with Email or Google first, then enrol your passkey in Settings.'
      });
      return;
    }
    userId = user.uid;
    allowCredentials = keys.map((k) => ({
      id: k.credentialID,
      transports: k.transports as AuthenticatorTransport[] | undefined
    }));
  } else if (db.passkeys.length === 0) {
    res.status(404).json({
      error: 'No biometric passkey is enrolled on this server yet. Sign in first and register a passkey in Settings.'
    });
    return;
  }

  const options = await generateAuthenticationOptions({
    rpID,
    userVerification: 'preferred',
    allowCredentials
  });

  const challengeKey = `auth:${options.challenge}`;
  pendingWebAuthnChallenges.set(challengeKey, {
    challenge: options.challenge,
    userId,
    expiresAt: Date.now() + 5 * 60 * 1000
  });

  res.json(options);
}

export async function verifyWebAuthnLogin(req: Request, res: Response): Promise<void> {
  const { response, challenge } = req.body as {
    response?: AuthenticationResponseJSON;
    challenge?: string;
  };
  if (!response || !challenge) {
    res.status(400).json({ error: 'Missing authentication assertion.' });
    return;
  }

  const saved = pendingWebAuthnChallenges.get(`auth:${challenge}`);
  if (!saved || Date.now() > saved.expiresAt) {
    res.status(400).json({ error: 'Biometric authentication challenge expired.' });
    return;
  }

  const db = readDb();
  const passkey = db.passkeys.find((p) => p.credentialID === response.id);
  if (!passkey) {
    res.status(404).json({ error: 'Unrecognized passkey credential.' });
    return;
  }

  const user = db.users.find((u) => u.uid === passkey.userId);
  if (!user) {
    res.status(404).json({ error: 'Account associated with passkey not found.' });
    return;
  }

  const { rpID, expectedOrigins } = getRpContext(req);
  try {
    const verification = await verifyAuthenticationResponse({
      response,
      expectedChallenge: saved.challenge,
      expectedOrigin: expectedOrigins,
      expectedRPID: rpID,
      credential: {
        id: passkey.credentialID,
        publicKey: new Uint8Array(Buffer.from(passkey.publicKeyBase64, 'base64url')),
        counter: passkey.counter,
        transports: passkey.transports as AuthenticatorTransport[] | undefined
      },
      requireUserVerification: false
    });

    if (!verification.verified) {
      res.status(401).json({ error: 'Passkey biometric verification failed.' });
      return;
    }

    passkey.counter = verification.authenticationInfo.newCounter;
    writeDb(db);
    pendingWebAuthnChallenges.delete(`auth:${challenge}`);
    appendAuditLog(user.uid, 'LOGIN_PASSKEY', user.email, 'Authenticated via WebAuthn biometric passkey.');

    const token = signSessionToken(user.uid);
    res.json({ token, user: sanitizeUser(user) });
  } catch (err) {
    res.status(401).json({
      error: err instanceof Error ? err.message : 'Passkey verification failed.'
    });
  }
}

export function getOAuthConfigurationStatus(): Record<string, { configured: boolean; details: string }> {
  const firebaseConfig = loadFirebaseRuntimeConfig();
  return {
    google: {
      configured: Boolean(firebaseConfig.apiKey && firebaseConfig.projectId),
      details: 'Configured via Firebase Google Sign-In.'
    },
    github: {
      configured: Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET),
      details: process.env.GITHUB_CLIENT_ID
        ? 'GitHub OAuth configured.'
        : 'Requires GITHUB_CLIENT_ID & GITHUB_CLIENT_SECRET or Firebase Console GitHub provider.'
    },
    apple: {
      configured: Boolean(process.env.APPLE_CLIENT_ID),
      details: process.env.APPLE_CLIENT_ID
        ? 'Apple OAuth configured.'
        : 'Requires Apple Developer Service ID (APPLE_CLIENT_ID) or Firebase Console Apple provider.'
    }
  };
}
