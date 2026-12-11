import fs from 'fs';
import path from 'path';

export type AccountRole = 'candidate' | 'recruiter' | 'both' | 'admin';

export interface StoredUser {
  uid: string;
  email: string;
  displayName: string;
  passwordHash?: string;
  passwordSalt?: string;
  emailVerified: boolean;
  authProvider: 'email' | 'google' | 'github' | 'apple' | 'passkey';
  accountType: AccountRole;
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

export interface StoredOtp {
  email: string;
  purpose: 'verify_email' | 'password_reset';
  otpHash: string;
  salt: string;
  expiresAt: number;
  attempts: number;
  lastSentAt: number;
}

export interface StoredPasskey {
  id: string;
  userId: string;
  credentialID: string;
  publicKeyBase64: string;
  counter: number;
  transports?: string[];
  deviceName: string;
  createdAt: string;
}

export interface StoredCandidateProfile {
  uid: string;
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
  updatedAt: string;
}

export interface StoredRecruiterProfile {
  uid: string;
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
  updatedAt: string;
}

export interface StoredJobDescription {
  id: string;
  ownerId: string;
  title: string;
  companyName: string;
  department?: string;
  location: string;
  workMode: 'Remote' | 'Hybrid' | 'On-site';
  employmentType: 'Full-time' | 'Part-time' | 'Internship' | 'Contract' | 'Freelance';
  experienceRequired: number;
  educationRequired?: string;
  salaryRange?: string;
  rawText: string;
  requiredSkills: string[];
  preferredSkills: string[];
  softSkills: string[];
  responsibilities?: string[];
  source: string;
  officialApplyUrl?: string;
  lastVerifiedDate: string;
  coordinates?: { lat: number; lng: number };
  groundingSources?: Array<{ title: string; uri: string }>;
  status: 'active' | 'closed' | 'draft';
  createdAt: string;
  updatedAt: string;
}

export interface StoredAnalysisReport {
  id: string;
  ownerId: string;
  jobId?: string;
  candidateName: string;
  jobTitle: string;
  jobRequirements: Record<string, unknown>;
  candidateProfile: Record<string, unknown>;
  matchedRequiredSkills: string[];
  matchedPreferredSkills: string[];
  missingRequiredSkills: string[];
  missingPreferredSkills: string[];
  partialMatches: Array<{ requiredSkill: string; candidateEvidence: string; reason: string }>;
  additionalSkills: string[];
  experienceComparison: {
    requiredYears: number | null;
    candidateYears: number | null;
    gapYears: number | null;
    summary: string;
  };
  educationComparison: string;
  weightedMatchScore: number;
  formulaExplanation: string;
  aiObservations: string;
  learningRoadmap: Array<{
    skill: string;
    priority: 'High' | 'Medium' | 'Low';
    level: string;
    objective: string;
    projectIdea: string;
  }>;
  humanReviewStatus: 'pending' | 'reviewed' | 'needs_clarification';
  humanReviewNotes?: string;
  reviewedBy?: string;
  isSample?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StoredSavedJob {
  id: string;
  userId: string;
  jobId: string;
  jobTitle: string;
  companyName: string;
  location: string;
  officialApplyUrl?: string;
  source?: string;
  createdAt: string;
}

export interface StoredSupportRequest {
  id: string;
  userId: string;
  requestType: 'support' | 'callback' | 'feedback';
  name: string;
  email?: string;
  phone?: string;
  preferredTime?: string;
  subject?: string;
  category?: string;
  message?: string;
  consentGiven: boolean;
  status: 'open' | 'scheduled' | 'resolved';
  createdAt: string;
}

export interface EmailOutboxEntry {
  id: string;
  to: string;
  subject: string;
  category: string;
  deliveryMode: 'live_resend' | 'live_smtp' | 'sandbox_preview';
  previewOtp?: string;
  htmlSnippet: string;
  htmlContent?: string;
  sentAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorUid: string;
  action: string;
  target: string;
  details: string;
  timestamp: string;
}

export interface DatabaseState {
  users: StoredUser[];
  otps: StoredOtp[];
  passkeys: StoredPasskey[];
  candidateProfiles: StoredCandidateProfile[];
  recruiterProfiles: StoredRecruiterProfile[];
  jobDescriptions: StoredJobDescription[];
  reports: StoredAnalysisReport[];
  savedJobs: StoredSavedJob[];
  supportRequests: StoredSupportRequest[];
  emailOutbox: EmailOutboxEntry[];
  auditLogs: AuditLogEntry[];
  aiCallsCount: number;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.resolve(DATA_DIR, 'anvesha_db.json');

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function defaultState(): DatabaseState {
  return {
    users: [],
    otps: [],
    passkeys: [],
    candidateProfiles: [],
    recruiterProfiles: [],
    jobDescriptions: [],
    reports: [],
    savedJobs: [],
    supportRequests: [],
    emailOutbox: [],
    auditLogs: [],
    aiCallsCount: 0
  };
}

let cachedState: DatabaseState | null = null;

export function readDb(): DatabaseState {
  if (cachedState) {
    return cachedState;
  }
  ensureDataDir();
  if (!fs.existsSync(DB_FILE)) {
    cachedState = defaultState();
    writeDb(cachedState);
    return cachedState;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<DatabaseState>;
    const def = defaultState();
    // Purge any legacy fictional seeded jobs
    const cleanedJobs = Array.isArray(parsed.jobDescriptions)
      ? parsed.jobDescriptions.filter(
          (j) =>
            j &&
            !String(j.id || '').startsWith('sample-jd-') &&
            !(j as unknown as { isSample?: boolean }).isSample
        )
      : [];
    cachedState = {
      ...def,
      ...parsed,
      jobDescriptions: cleanedJobs
    };
    return cachedState;
  } catch {
    cachedState = defaultState();
    writeDb(cachedState);
    return cachedState;
  }
}


export function writeDb(state: DatabaseState): void {
  ensureDataDir();
  // Verify confined path inside DATA_DIR
  const resolved = path.resolve(DB_FILE);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid database path');
  }
  cachedState = state;
  const tmpPath = `${resolved}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), 'utf-8');
  fs.renameSync(tmpPath, resolved);
}

export function appendAuditLog(actorUid: string, action: string, target: string, details: string): void {
  const db = readDb();
  db.auditLogs.unshift({
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    actorUid,
    action,
    target,
    details: details.slice(0, 400),
    timestamp: new Date().toISOString()
  });
  if (db.auditLogs.length > 250) {
    db.auditLogs = db.auditLogs.slice(0, 250);
  }
  writeDb(db);
}
