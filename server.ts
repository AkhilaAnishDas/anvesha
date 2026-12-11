import './server/env.ts';
import http from 'http';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import express from 'express';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import { getConfiguredGeminiKey, getConfiguredMapsKey } from './server/env.ts';
import {
  readDb,
  writeDb,
  appendAuditLog,
  type AccountRole,
  type StoredAnalysisReport,
  type StoredJobDescription,
  type StoredRecruiterProfile
} from './server/storage.ts';
import {
  requireAuth,
  requireAdmin,
  sanitizeUser,
  registerWithEmail,
  resendOtp,
  verifyEmailOtp,
  loginWithEmail,
  requestPasswordReset,
  confirmPasswordReset,
  syncFirebaseSession,
  getWebAuthnRegisterOptions,
  verifyWebAuthnRegister,
  getWebAuthnLoginOptions,
  verifyWebAuthnLogin,
  getOAuthConfigurationStatus,
  type AuthenticatedRequest
} from './server/auth.ts';
import {
  ACADEMIC_PROMPTS,
  extractJobRequirements,
  analyzeResume,
  compareSkillsAndGaps,
  computeTransparentMatchScore,
  runPromptLabComparison,
  chatWithZiva,
  generateJobDescriptionWithZiva,
  conductInterviewCallTurn,
  synthesizeVoiceWav,
  searchRealWorldJobsWithGemini,
  matchesJobLocation,
  generateRealCareerGuidance,
  generateSkillGapRoadmap
} from './server/ai.ts';
import {
  extractDocumentText,
  dispatchWhatsAppTemplate,
  sendTransactionalEmail,
  getIntegrationsStatus
} from './server/integrations.ts';

const PORT = 3000;
const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/plain',
      'image/png',
      'image/jpeg',
      'image/webp'
    ];
    const extOk = /\.(pdf|docx|txt|png|jpg|jpeg|webp)$/i.test(file.originalname);
    if (allowed.includes(file.mimetype) || extOk) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF, DOCX, TXT, PNG, JPG, or WEBP files are accepted.'));
    }
  }
});

// --- Health & Public Metadata ---
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'ANVESHA', timestamp: new Date().toISOString() });
});

app.get('/api/auth/oauth-status', (_req, res) => {
  res.json(getOAuthConfigurationStatus());
});

app.get('/api/integrations/status', (_req, res) => {
  res.json(getIntegrationsStatus());
});

// --- Authentication & Email OTP ---
app.post('/api/auth/register', registerWithEmail);
app.post('/api/auth/resend-otp', resendOtp);
app.post('/api/auth/verify-otp', verifyEmailOtp);
app.post('/api/auth/login', loginWithEmail);
app.post('/api/auth/forgot-password', requestPasswordReset);
app.post('/api/auth/reset-password', confirmPasswordReset);
app.post('/api/auth/firebase-sync', syncFirebaseSession);

app.get('/api/auth/outbox', (req, res) => {
  const email = String(req.query.email || '').trim().toLowerCase();
  if (!email) {
    res.json({ items: [] });
    return;
  }
  const db = readDb();
  const items = db.emailOutbox.filter((item) => item.to.toLowerCase() === email).slice(0, 5);
  res.json({ items });
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = readDb();
  const user = req.user!;
  const candidateProfile = db.candidateProfiles.find((c) => c.uid === user.uid) || null;
  const recruiterProfile = db.recruiterProfiles.find((r) => r.uid === user.uid) || null;
  const passkeys = db.passkeys
    .filter((p) => p.userId === user.uid)
    .map(({ id, deviceName, createdAt }) => ({ id, deviceName, createdAt }));
  res.json({
    user: sanitizeUser(user),
    candidateProfile,
    recruiterProfile,
    passkeys
  });
});

app.delete('/api/auth/account', requireAuth, (req: AuthenticatedRequest, res) => {
  const uid = req.user!.uid;
  const db = readDb();
  db.users = db.users.filter((u) => u.uid !== uid);
  db.candidateProfiles = db.candidateProfiles.filter((c) => c.uid !== uid);
  db.recruiterProfiles = db.recruiterProfiles.filter((r) => r.uid !== uid);
  db.passkeys = db.passkeys.filter((p) => p.userId !== uid);
  db.savedJobs = db.savedJobs.filter((s) => s.userId !== uid);
  db.reports = db.reports.filter((r) => r.ownerId !== uid);
  writeDb(db);
  appendAuditLog(uid, 'ACCOUNT_DELETED', uid, 'User deleted their ANVESHA account and profile data.');
  res.json({ deleted: true });
});

// --- WebAuthn Passkeys (Fingerprint / Face ID) ---
app.get('/api/webauthn/credentials', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = readDb();
  const list = db.passkeys
    .filter((p) => p.userId === req.user!.uid)
    .map(({ id, deviceName, createdAt }) => ({ id, deviceName, createdAt }));
  res.json({ passkeys: list });
});

app.delete('/api/webauthn/credentials/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = readDb();
  db.passkeys = db.passkeys.filter(
    (p) => !(p.id === req.params.id && p.userId === req.user!.uid)
  );
  writeDb(db);
  res.json({ removed: true });
});

app.post('/api/webauthn/register-options', requireAuth, getWebAuthnRegisterOptions);
app.post('/api/webauthn/register-verify', requireAuth, verifyWebAuthnRegister);
app.post('/api/webauthn/login-options', getWebAuthnLoginOptions);
app.post('/api/webauthn/login-verify', verifyWebAuthnLogin);

// --- Onboarding & Profile Completion ---
function calculateProfileCompletion(
  role: AccountRole,
  user: { displayName?: string; phone?: string; city?: string; avatarUrl?: string },
  candidate?: Record<string, unknown>,
  recruiter?: Record<string, unknown>
): number {
  let points = 20; // Verified email & account created
  if (user.displayName) points += 10;
  if (user.city) points += 10;
  if (user.phone) points += 5;
  if (user.avatarUrl) points += 5;

  if (role === 'candidate' || role === 'both') {
    if (candidate?.careerStage) points += 10;
    if (candidate?.highestEducation) points += 10;
    if (Array.isArray(candidate?.skills) && candidate.skills.length > 0) points += 10;
    if (candidate?.hasNoExperience === true || Number(candidate?.experienceYears || 0) > 0 || (Array.isArray(candidate?.projects) && candidate.projects.length > 0)) {
      points += 10;
    }
    if (candidate?.resumeText || (Array.isArray(candidate?.preferredRoles) && candidate.preferredRoles.length > 0)) {
      points += 10;
    }
  } else if (role === 'recruiter') {
    if (recruiter?.recruiterRole) points += 10;
    if (recruiter?.companyName) points += 15;
    if (recruiter?.industry && recruiter?.companyLocation) points += 15;
    if (recruiter?.companyWebsite) points += 10;
  }
  return Math.min(100, points);
}

app.post('/api/onboarding/save', requireAuth, (req: AuthenticatedRequest, res) => {
  const uid = req.user!.uid;
  const {
    accountType,
    displayName,
    phone,
    city,
    country,
    preferredLanguage,
    avatarUrl,
    onboardingComplete,
    candidateProfile,
    recruiterProfile
  } = req.body as {
    accountType?: AccountRole;
    displayName?: string;
    phone?: string;
    city?: string;
    country?: string;
    preferredLanguage?: 'English' | 'Hindi' | 'Hinglish';
    avatarUrl?: string;
    onboardingComplete?: boolean;
    candidateProfile?: Record<string, unknown>;
    recruiterProfile?: Record<string, unknown>;
  };

  if (avatarUrl && avatarUrl.length > 250000) {
    res.status(400).json({ error: 'Profile photo size is too large. Please keep it under 200KB.' });
    return;
  }

  const db = readDb();
  const userIdx = db.users.findIndex((u) => u.uid === uid);
  if (userIdx === -1) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const user = db.users[userIdx];
  const nextRole: AccountRole =
    user.accountType === 'admin'
      ? 'admin'
      : accountType && ['candidate', 'recruiter', 'both'].includes(accountType)
      ? accountType
      : user.accountType;

  const now = new Date().toISOString();
  user.accountType = nextRole;
  if (displayName) user.displayName = displayName.trim().slice(0, 120);
  if (phone !== undefined) user.phone = phone.trim().slice(0, 24);
  if (city !== undefined) user.city = city.trim().slice(0, 100);
  if (country !== undefined) user.country = country.trim().slice(0, 100);
  if (preferredLanguage && ['English', 'Hindi', 'Hinglish'].includes(preferredLanguage)) {
    user.preferredLanguage = preferredLanguage;
  }
  if (avatarUrl !== undefined) user.avatarUrl = avatarUrl;
  if (typeof onboardingComplete === 'boolean') {
    user.onboardingComplete = onboardingComplete;
  }
  user.updatedAt = now;

  let savedCandidate = db.candidateProfiles.find((c) => c.uid === uid) || null;
  if (candidateProfile) {
    const mergedCandidate = {
      ...(savedCandidate || {
        uid,
        careerStage: 'Student',
        fullName: user.displayName,
        skills: [],
        strongestSkills: [],
        skillsToImprove: [],
        hasNoExperience: true,
        experienceYears: 0,
        preferredRoles: [],
        preferredIndustries: []
      }),
      ...candidateProfile,
      uid,
      updatedAt: now
    };
    const cIdx = db.candidateProfiles.findIndex((c) => c.uid === uid);
    if (cIdx >= 0) db.candidateProfiles[cIdx] = mergedCandidate;
    else db.candidateProfiles.push(mergedCandidate);
    savedCandidate = mergedCandidate;
  }

  let savedRecruiter = db.recruiterProfiles.find((r) => r.uid === uid) || null;
  if (recruiterProfile) {
    const mergedRecruiter: StoredRecruiterProfile = {
      ...(savedRecruiter || {
        uid,
        recruiterRole: 'Recruiter',
        companyName: '',
        verificationStatus: 'unverified' as const
      }),
      ...recruiterProfile,
      uid,
      // Prevent self-verifying company status from client payload
      verificationStatus: savedRecruiter?.verificationStatus || ('unverified' as const),
      updatedAt: now
    };
    if (mergedRecruiter.verificationStatus === 'unverified' && mergedRecruiter.companyWebsite) {
      mergedRecruiter.verificationStatus = 'pending';
    }
    const rIdx = db.recruiterProfiles.findIndex((r) => r.uid === uid);
    if (rIdx >= 0) db.recruiterProfiles[rIdx] = mergedRecruiter;
    else db.recruiterProfiles.push(mergedRecruiter);
    savedRecruiter = mergedRecruiter;
  }

  user.profileCompletion = calculateProfileCompletion(
    nextRole,
    user,
    savedCandidate as unknown as Record<string, unknown> | undefined,
    savedRecruiter as unknown as Record<string, unknown> | undefined
  );
  db.users[userIdx] = user;
  writeDb(db);
  appendAuditLog(uid, 'ONBOARDING_UPDATED', uid, `Profile completion: ${user.profileCompletion}%`);

  res.json({
    user: sanitizeUser(user),
    candidateProfile: savedCandidate,
    recruiterProfile: savedRecruiter
  });
});

// --- File Extraction (PDF / DOCX / TXT / Scanned OCR) ---
app.post('/api/files/extract', requireAuth, (req: AuthenticatedRequest, res) => {
  upload.single('file')(req, res, async (err) => {
    if (err) {
      const code = (err as { code?: string }).code;
      res.status(400).json({
        error:
          code === 'LIMIT_FILE_SIZE'
            ? 'File exceeds the 8 MB limit. Please upload a smaller PDF, DOCX, TXT, or image.'
            : err.message
      });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'No file uploaded.' });
      return;
    }
    try {
      const extracted = await extractDocumentText(
        req.file.buffer,
        req.file.originalname,
        req.file.mimetype
      );
      if (!extracted.text || !extracted.text.trim()) {
        res.status(422).json({
          error: `No readable text was found inside "${req.file.originalname}". Try uploading a text-based PDF, DOCX, TXT, or clear PNG/JPG screenshot.`
        });
        return;
      }
      res.json({
        fileName: req.file.originalname,
        method: extracted.method,
        text: extracted.text
      });

} catch (extractErr) {
  console.error(
    '[ANVESHA FILE EXTRACTION ERROR]',
    extractErr
  );

  res.status(500).json({
    error:
      extractErr instanceof Error
        ? extractErr.message
        : 'Failed to extract document text.'
  });
}

  });
});

// --- AI Agentic Workflow Routes ---
app.get('/api/ai/prompts', (_req, res) => {
  res.json(ACADEMIC_PROMPTS);
});

app.post('/api/ai/extract-job', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { jobDescription } = req.body as { jobDescription?: string };
  if (!jobDescription || jobDescription.trim().length < 10) {
    res.status(400).json({ error: 'Please provide a job description (at least 10 characters).' });
    return;
  }
  try {
    const result = await extractJobRequirements(jobDescription);
    res.json({ result });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Job extraction agent failed.'
    });
  }
});

app.post('/api/ai/analyze-resume', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { resumeText } = req.body as { resumeText?: string };
  if (!resumeText || resumeText.trim().length < 10) {
    res.status(400).json({ error: 'Please provide resume text (at least 10 characters).' });
    return;
  }
  try {
    const result = await analyzeResume(resumeText);
    res.json({ result });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Resume intelligence agent failed.'
    });
  }
});

app.post('/api/ai/analyze-workflow', requireAuth, async (req: AuthenticatedRequest, res) => {
  const {
    jobTitle,
    jobDescription,
    requiredSkillsOverride,
    preferredSkillsOverride,
    experienceRequiredOverride,
    roleRequirementsOverride,
    resumeText,
    candidateNameOverride,
    candidateSkillsOverride,
    candidateExperienceOverride,
    jobId,
    isSample,
    requiredWeight = 0.8
  } = req.body as {
    jobTitle?: string;
    jobDescription?: string;
    requiredSkillsOverride?: string[];
    preferredSkillsOverride?: string[];
    experienceRequiredOverride?: number;
    roleRequirementsOverride?: string;
    resumeText?: string;
    candidateNameOverride?: string;
    candidateSkillsOverride?: string[];
    candidateExperienceOverride?: number;
    jobId?: string;
    isSample?: boolean;
    requiredWeight?: number;
  };

  if (
    !jobDescription?.trim() &&
    (!requiredSkillsOverride || requiredSkillsOverride.length === 0) &&
    !roleRequirementsOverride?.trim()
  ) {
    res.status(400).json({ error: 'Provide a job description, required skills, or role requirements.' });
    return;
  }
  if (!resumeText?.trim() && (!candidateSkillsOverride || candidateSkillsOverride.length === 0)) {
    res.status(400).json({ error: 'Provide a candidate resume or candidate skills.' });
    return;
  }

  try {
    const jdParts: string[] = [];
    if (jobTitle?.trim()) jdParts.push(`Job Title: ${jobTitle.trim()}`);
    if (jobDescription?.trim()) jdParts.push(jobDescription.trim());
    if (requiredSkillsOverride && requiredSkillsOverride.length > 0) {
      jdParts.push(`Explicit Required Skills: ${requiredSkillsOverride.join(', ')}`);
    }
    if (preferredSkillsOverride && preferredSkillsOverride.length > 0) {
      jdParts.push(`Explicit Preferred Skills: ${preferredSkillsOverride.join(', ')}`);
    }
    if (typeof experienceRequiredOverride === 'number' && !Number.isNaN(experienceRequiredOverride)) {
      jdParts.push(`Minimum Required Experience: ${experienceRequiredOverride} years`);
    }
    if (roleRequirementsOverride?.trim()) {
      jdParts.push(`Role & Education Requirements: ${roleRequirementsOverride.trim()}`);
    }
    const jdInput = jdParts.join('\n\n');

    const resumeParts: string[] = [];
    if (candidateNameOverride?.trim()) resumeParts.push(`Candidate Name: ${candidateNameOverride.trim()}`);
    if (resumeText?.trim()) resumeParts.push(resumeText.trim());
    if (candidateSkillsOverride && candidateSkillsOverride.length > 0) {
      resumeParts.push(`Candidate Declared Skills: ${candidateSkillsOverride.join(', ')}`);
    }
    if (typeof candidateExperienceOverride === 'number' && !Number.isNaN(candidateExperienceOverride)) {
      resumeParts.push(`Candidate Total Experience: ${candidateExperienceOverride} years`);
    }
    const resumeInput = resumeParts.join('\n\n');

    // Stage 1 & Stage 2 concurrently: Job Extraction + Resume Intelligence
    const [extractedJob, extractedCandidate] = await Promise.all([
      extractJobRequirements(jdInput),
      analyzeResume(resumeInput)
    ]);
    if (jobTitle?.trim()) extractedJob.job_title = jobTitle.trim();
    if (requiredSkillsOverride && requiredSkillsOverride.length > 0) {
      extractedJob.required_skills = requiredSkillsOverride;
    }
    if (preferredSkillsOverride && preferredSkillsOverride.length > 0) {
      extractedJob.preferred_skills = preferredSkillsOverride;
    }
    if (typeof experienceRequiredOverride === 'number' && !Number.isNaN(experienceRequiredOverride)) {
      extractedJob.experience_required_years = experienceRequiredOverride;
    }
    if (roleRequirementsOverride?.trim()) {
      extractedJob.education = extractedJob.education
        ? `${extractedJob.education} | ${roleRequirementsOverride.trim()}`
        : roleRequirementsOverride.trim();
    }
    if (candidateNameOverride?.trim()) extractedCandidate.candidate_name = candidateNameOverride.trim();
    if (
      typeof candidateExperienceOverride === 'number' &&
      !Number.isNaN(candidateExperienceOverride) &&
      extractedCandidate.experience_years === null
    ) {
      extractedCandidate.experience_years = candidateExperienceOverride;
    }

    // Stage 3 & 4: Skill Matching + Skill Gap Agent
    const comparison = await compareSkillsAndGaps(extractedJob, extractedCandidate);

    const reqTotal =
      extractedJob.required_skills.length > 0
        ? extractedJob.required_skills.length
        : extractedJob.technical_skills.length;
    const prefTotal = extractedJob.preferred_skills.length;

    const { score, formulaExplanation } = computeTransparentMatchScore(
      reqTotal,
      comparison.matched_required_skills.length,
      prefTotal,
      comparison.matched_preferred_skills.length,
      requiredWeight,
      1 - requiredWeight
    );

    const now = new Date().toISOString();
    const reportId = `rpt_${crypto.randomBytes(8).toString('hex')}`;
    const report: StoredAnalysisReport = {
      id: reportId,
      ownerId: req.user!.uid,
      jobId,
      candidateName: extractedCandidate.candidate_name || candidateNameOverride || 'Candidate',
      jobTitle: extractedJob.job_title || jobTitle || 'Target Role',
      jobRequirements: extractedJob as unknown as Record<string, unknown>,
      candidateProfile: extractedCandidate as unknown as Record<string, unknown>,
      matchedRequiredSkills: comparison.matched_required_skills.map((m) => m.skill),
      matchedPreferredSkills: comparison.matched_preferred_skills.map((m) => m.skill),
      missingRequiredSkills: comparison.missing_required_skills,
      missingPreferredSkills: comparison.missing_preferred_skills,
      partialMatches: comparison.partial_matches.map((p) => ({
        requiredSkill: p.required_skill,
        candidateEvidence: p.candidate_evidence,
        reason: p.reason
      })),
      additionalSkills: comparison.additional_skills,
      experienceComparison: {
        requiredYears: comparison.experience_comparison.required_years ?? null,
        candidateYears: comparison.experience_comparison.candidate_years ?? null,
        gapYears: comparison.experience_comparison.gap_years ?? null,
        summary: comparison.experience_comparison.summary
      },
      educationComparison: comparison.education_comparison,
      weightedMatchScore: score,
      formulaExplanation,
      aiObservations: `${comparison.ai_observations}\n\nBias & Limitation Check: ${comparison.bias_and_limitations_note}`,
      learningRoadmap: comparison.learning_roadmap.map((item) => ({
        skill: item.skill,
        priority: (['High', 'Medium', 'Low'].includes(item.priority)
          ? item.priority
          : 'Medium') as 'High' | 'Medium' | 'Low',
        level: item.level,
        objective: item.objective,
        projectIdea: item.project_idea
      })),
      humanReviewStatus: 'pending',
      isSample: Boolean(isSample),
      createdAt: now,
      updatedAt: now
    };

    const db = readDb();
    db.reports.unshift(report);
    writeDb(db);
    appendAuditLog(
      req.user!.uid,
      'ANALYSIS_REPORT_GENERATED',
      reportId,
      `${report.candidateName} vs ${report.jobTitle} (${score}%)`
    );

    res.json({
      stages: {
        jobRequirements: extractedJob,
        candidateProfile: extractedCandidate,
        comparison
      },
      report
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'AI orchestration workflow failed.'
    });
  }
});

app.post('/api/ai/prompt-lab', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { stage, inputText } = req.body as {
    stage?: 'prompt1' | 'prompt2' | 'prompt3';
    inputText?: string;
  };
  if (!stage || !['prompt1', 'prompt2', 'prompt3'].includes(stage)) {
    res.status(400).json({ error: 'Select prompt1, prompt2, or prompt3.' });
    return;
  }
  if (!inputText || inputText.trim().length < 10) {
    res.status(400).json({ error: 'Provide sample input text.' });
    return;
  }
  try {
    const result = await runPromptLabComparison(stage, inputText);
    res.json(result);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Prompt Lab run failed.'
    });
  }
});

app.post('/api/ai/ziva-chat', async (req, res) => {
  const { message, history = [], language = 'English', userContext } = req.body as {
    message?: string;
    history?: Array<{ role: 'user' | 'model'; text: string }>;
    language?: 'English' | 'Hindi' | 'Hinglish';
    userContext?: Record<string, unknown>;
  };

  if (!message || !message.trim()) {
    res.status(400).json({ error: 'Please enter a message for ZIVA.' });
    return;
  }

  try {
    const reply = await chatWithZiva({
      message: message.trim(),
      history,
      language,
      userContext
    });
    res.json({ reply });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'ZIVA encountered an error.'
    });
  }
});

app.post('/api/ai/generate-jd', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { position, department, experienceLevel, mandatorySkills, preferredSkills, location, employmentType } =
    req.body as {
      position?: string;
      department?: string;
      experienceLevel?: string;
      mandatorySkills?: string[];
      preferredSkills?: string[];
      location?: string;
      employmentType?: string;
    };

  if (!position || !position.trim()) {
    res.status(400).json({ error: 'Position title is required.' });
    return;
  }
  try {
    const text = await generateJobDescriptionWithZiva({
      position,
      department,
      experienceLevel,
      mandatorySkills,
      preferredSkills,
      location,
      employmentType
    });
    res.json({ jobDescription: text });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Could not generate job description.'
    });
  }
});

// --- AI Demo Screening Interview Call (Voice + Selection Flow) ---
app.post('/api/ai/interview-call/turn', requireAuth, async (req: AuthenticatedRequest, res) => {
  const {
    candidateName,
    jobTitle,
    matchedSkills = [],
    missingSkills = [],
    matchScore = 0,
    language = 'English',
    history = [],
    candidateAnswer
  } = req.body as {
    candidateName?: string;
    jobTitle?: string;
    matchedSkills?: string[];
    missingSkills?: string[];
    matchScore?: number;
    language?: 'English' | 'Hindi' | 'Hinglish';
    history?: Array<{ role: 'agent' | 'candidate'; text: string }>;
    candidateAnswer?: string;
  };

  try {
    const turn = await conductInterviewCallTurn({
      candidateName: candidateName || req.user!.displayName,
      jobTitle: jobTitle || 'Matched Role',
      matchedSkills,
      missingSkills,
      matchScore,
      language,
      history,
      candidateAnswer
    });
    const audioBase64 = await synthesizeVoiceWav(turn.spoken_reply);
    res.json({ turn, audioBase64 });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'AI interview call agent failed.'
    });
  }
});

app.post('/api/ai/interview-call/complete', requireAuth, async (req: AuthenticatedRequest, res) => {
  const {
    reportId,
    candidateName,
    jobTitle,
    matchScore = 0,
    phoneNumber,
    email,
    evaluationSummary
  } = req.body as {
    reportId?: string;
    candidateName?: string;
    jobTitle?: string;
    matchScore?: number;
    phoneNumber?: string;
    email?: string;
    evaluationSummary?: string;
  };

  const targetName = candidateName || req.user!.displayName;
  const targetRole = jobTitle || 'Target Role';
  const targetEmail = (email || req.user!.email).trim().toLowerCase();
  const targetPhone = phoneNumber || req.user!.phone || '';

  const db = readDb();
  if (reportId) {
    const idx = db.reports.findIndex((r) => r.id === reportId);
    if (idx >= 0 && (db.reports[idx].ownerId === req.user!.uid || req.user!.accountType === 'admin')) {
      const existingNotes = db.reports[idx].humanReviewNotes || '';
      const interviewNote = `[AI Screening Call Passed · Shortlisted for Final Human Review] ${evaluationSummary || 'Candidate completed interactive ZIVA AI screening call.'}`;
      db.reports[idx].humanReviewNotes = existingNotes
        ? `${existingNotes}\n${interviewNote}`
        : interviewNote;
      db.reports[idx].updatedAt = new Date().toISOString();
      writeDb(db);
    }
  }

  let emailDelivery: { deliveryMode: string; id: string } | null = null;
  try {
    emailDelivery = await sendTransactionalEmail({
      to: targetEmail,
      subject: `Congratulations! You Passed the ANVESHA Screening Call — ${targetRole}`,
      category: 'interview_selection',
      recipientName: targetName,
      headline: `Screening Passed & Shortlisted for ${targetRole}`,
      bodyText: `Congratulations ${targetName}! Following your ${matchScore}% skill match and interactive ZIVA AI screening call on ANVESHA, you have been shortlisted for the final human recruiter review for "${targetRole}". Summary: ${evaluationSummary || 'Strong technical alignment and clear communication.'}`
    });
  } catch {
    emailDelivery = null;
  }

  const selectionMessage = `Namaste ${targetName}! Congratulations! You passed your ANVESHA AI Screening Call for "${targetRole}" (${matchScore}% match) and are shortlisted for the final human recruiter round.`;
  const waResult = await dispatchWhatsAppTemplate({
    phoneNumber: targetPhone,
    candidateName: targetName,
    jobTitle: targetRole,
    customMessage: selectionMessage
  }).catch(() => ({
    sentViaCloudApi: false,
    clickToChatUrl: `https://wa.me/?text=${encodeURIComponent(selectionMessage)}`,
    messagePreview: selectionMessage,
    statusMessage: 'WhatsApp Click-to-Chat link ready.'
  }));

  appendAuditLog(
    req.user!.uid,
    'INTERVIEW_SCREENING_PASSED',
    reportId || targetRole,
    `${targetName} selected in AI screening call for ${targetRole}`
  );

  res.json({
    selected: true,
    emailDelivery,
    whatsapp: waResult,
    selectionSummary: selectionMessage
  });
});

// --- Jobs, Real-World Search Grounding, Maps Geocode & Saved Jobs ---
const realJobsResponseCache = new Map<string, { expiresAt: number; payload: unknown }>();
const geocodeCache = new Map<string, { expiresAt: number; data: { lat: number; lng: number; formattedAddress: string } }>();

app.get('/api/jobs', (req, res) => {
  const db = readDb();
  res.json({ jobs: db.jobDescriptions });
});

app.get('/api/jobs/real-search', async (req, res) => {
  const query = String(req.query.q || 'Data Analyst Software Engineer AI Engineer').trim();
  const location = String(req.query.location || 'India').trim();
  const workMode = String(req.query.workMode || 'All').trim();
  const employmentType = String(req.query.employmentType || 'All').trim();

  const cacheKey = `v2|${query.toLowerCase()}|${location.toLowerCase()}|${workMode}|${employmentType}`;
  const db = readDb();
  const qTokens = query
    .toLowerCase()
    .split(/[\s,/-]+/)
    .filter((t) => t.length >= 2);
  const isGenericDefault =
    query.toLowerCase() === 'data analyst software engineer ai engineer' ||
    query.toLowerCase() === 'data analyst software developer';

  const recruiterJobs = db.jobDescriptions.filter((j) => {
    const hay = `${j.title} ${j.companyName} ${j.requiredSkills.join(' ')}`.toLowerCase();
    const matchesQ =
      !query || isGenericDefault || qTokens.length === 0 || qTokens.some((tok) => hay.includes(tok));
    const matchesLoc = matchesJobLocation(j.location, j.workMode, location);
    const matchesWork = workMode === 'All' || j.workMode === workMode;
    const matchesType = employmentType === 'All' || j.employmentType === employmentType;
    return matchesQ && matchesLoc && matchesWork && matchesType;
  });

  const cached = realJobsResponseCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    const cachedData = cached.payload as {
      jobs: Array<{ officialApplyUrl?: string; title?: string; companyName?: string }>;
      groundingSources: unknown[];
      note?: string;
    };
    const merged = [...recruiterJobs, ...(cachedData.jobs || [])];
    res.json({
      jobs: merged,
      groundingSources: cachedData.groundingSources,
      warning: cachedData.note,
      cached: true
    });
    return;
  }

  try {
    const liveResult = await searchRealWorldJobsWithGemini({
      query,
      location,
      workMode,
      employmentType
    });
    if (liveResult.jobs.length > 0) {
      realJobsResponseCache.set(cacheKey, {
        expiresAt: Date.now() + 5 * 60_000,
        payload: liveResult
      });
    }
    res.json({
      jobs: [...recruiterJobs, ...liveResult.jobs],
      groundingSources: liveResult.groundingSources,
      warning: liveResult.note
    });
  } catch (err) {
    // If search hits transient error, still return real recruiter jobs if any
    if (recruiterJobs.length > 0) {
      res.json({
        jobs: recruiterJobs,
        groundingSources: [],
        warning: err instanceof Error ? err.message : 'Live web search temporarily unavailable.'
      });
      return;
    }
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Real-world job search failed.'
    });
  }
});

app.get('/api/maps/geocode', async (req, res) => {
  const address = String(req.query.address || '').trim();
  if (!address) {
    res.status(400).json({ error: 'address query parameter is required.' });
    return;
  }
  const cacheKey = address.toLowerCase();
  const cached = geocodeCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    res.json(cached.data);
    return;
  }

  const mapsKey = getConfiguredMapsKey();
  if (!mapsKey) {
    res.json({ fallbackToClientPlaces: true, reason: 'Maps key not set on server.' });
    return;
  }

  try {
    const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
      address
    )}&key=${encodeURIComponent(mapsKey)}`;
    const resp = await fetch(url);
    if (resp.status === 429) {
      res.status(429).json({ error: { status: 'RESOURCE_EXHAUSTED', message: 'Maps quota exceeded.' } });
      return;
    }
    const data = (await resp.json()) as {
      status?: string;
      error_message?: string;
      results?: Array<{
        formatted_address?: string;
        geometry?: { location?: { lat: number; lng: number } };
      }>;
    };

    if (data.status === 'OVER_QUERY_LIMIT' || data.status === 'OVER_DAILY_LIMIT') {
      res.status(429).json({
        error: { status: 'RESOURCE_EXHAUSTED', message: data.error_message || data.status }
      });
      return;
    }

    if (data.status === 'REQUEST_DENIED') {
      // HTTP-referrer restricted keys must resolve places in-browser via JS SDK Places API
      res.json({ fallbackToClientPlaces: true, status: data.status });
      return;
    }

    const first = data.results?.[0];
    const loc = first?.geometry?.location;
    if (!loc) {
      res.json({ fallbackToClientPlaces: true, status: data.status || 'ZERO_RESULTS' });
      return;
    }

    const payload = {
      lat: loc.lat,
      lng: loc.lng,
      formattedAddress: first?.formatted_address || address
    };
    geocodeCache.set(cacheKey, {
      expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000, // 30-day ToS-compliant cache
      data: payload
    });
    res.json(payload);
  } catch {
    res.json({ fallbackToClientPlaces: true });
  }
});

app.post('/api/ai/career-guidance', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { skills = [], experienceYears = 0, city, education, careerGoals } = req.body as {
    skills?: string[];
    experienceYears?: number;
    city?: string;
    education?: string;
    careerGoals?: string;
  };
  try {
    const guidance = await generateRealCareerGuidance({
      skills,
      experienceYears: Number(experienceYears || 0),
      city: city || req.user!.city,
      education,
      careerGoals
    });
    res.json(guidance);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Career guidance generation failed.'
    });
  }
});

app.post('/api/ai/roadmap', requireAuth, async (req: AuthenticatedRequest, res) => {
  const {
    targetRole = 'Data Analyst',
    timeframeWeeks = 8,
    learningStyle = 'Hands-on Projects & Official Docs',
    currentSkills = [],
    missingSkills = []
  } = req.body as {
    targetRole?: string;
    timeframeWeeks?: number;
    learningStyle?: string;
    currentSkills?: string[];
    missingSkills?: string[];
  };
  try {
    const roadmap = await generateSkillGapRoadmap({
      targetRole,
      timeframeWeeks: Math.min(24, Math.max(2, Number(timeframeWeeks || 8))),
      learningStyle,
      currentSkills,
      missingSkills
    });
    res.json(roadmap);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Skill-gap roadmap generation failed.'
    });
  }
});

app.post('/api/jobs', requireAuth, (req: AuthenticatedRequest, res) => {
  const body = req.body as Partial<StoredJobDescription>;
  if (!body.title || !body.rawText) {
    res.status(400).json({ error: 'Job title and description are required.' });
    return;
  }
  const now = new Date().toISOString();
  const job: StoredJobDescription = {
    id: `job_${crypto.randomBytes(6).toString('hex')}`,
    ownerId: req.user!.uid,
    title: body.title.trim().slice(0, 140),
    companyName: (body.companyName || 'Hiring Organisation').trim().slice(0, 160),
    department: body.department,
    location: body.location || 'India',
    workMode: body.workMode || 'Hybrid',
    employmentType: body.employmentType || 'Full-time',
    experienceRequired: Number(body.experienceRequired || 0),
    educationRequired: body.educationRequired,
    salaryRange: body.salaryRange,
    rawText: body.rawText,
    requiredSkills: body.requiredSkills || [],
    preferredSkills: body.preferredSkills || [],
    softSkills: body.softSkills || [],
    responsibilities: body.responsibilities || [],
    source: body.source || 'Recruiter Posted on ANVESHA',
    officialApplyUrl: body.officialApplyUrl,
    coordinates: body.coordinates,
    groundingSources: body.groundingSources,
    lastVerifiedDate: now.slice(0, 10),
    status: body.status || 'active',
    createdAt: now,
    updatedAt: now
  };
  const db = readDb();
  db.jobDescriptions.unshift(job);
  writeDb(db);
  appendAuditLog(req.user!.uid, 'JOB_CREATED', job.id, job.title);
  res.status(201).json({ job });
});

app.delete('/api/jobs/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = readDb();
  const target = db.jobDescriptions.find((j) => j.id === req.params.id);
  if (!target) {
    res.status(404).json({ error: 'Job not found.' });
    return;
  }
  if (target.ownerId !== req.user!.uid && req.user!.accountType !== 'admin') {
    res.status(403).json({ error: 'You can only delete jobs you created.' });
    return;
  }
  db.jobDescriptions = db.jobDescriptions.filter((j) => j.id !== req.params.id);
  writeDb(db);
  res.json({ deleted: true });
});

app.get('/api/saved-jobs', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = readDb();
  res.json({ savedJobs: db.savedJobs.filter((s) => s.userId === req.user!.uid) });
});

app.post('/api/saved-jobs', requireAuth, (req: AuthenticatedRequest, res) => {
  const { jobId, jobTitle, companyName, location, officialApplyUrl, source } = req.body as {
    jobId?: string;
    jobTitle?: string;
    companyName?: string;
    location?: string;
    officialApplyUrl?: string;
    source?: string;
  };
  if (!jobId || !jobTitle) {
    res.status(400).json({ error: 'Job details required.' });
    return;
  }
  const db = readDb();
  const exists = db.savedJobs.find((s) => s.userId === req.user!.uid && s.jobId === jobId);
  if (exists) {
    res.json({ savedJob: exists });
    return;
  }
  const saved = {
    id: `sav_${crypto.randomBytes(6).toString('hex')}`,
    userId: req.user!.uid,
    jobId,
    jobTitle,
    companyName: companyName || 'Employer',
    location: location || 'India',
    officialApplyUrl,
    source,
    createdAt: new Date().toISOString()
  };
  db.savedJobs.unshift(saved);
  writeDb(db);
  res.status(201).json({ savedJob: saved });
});

app.delete('/api/saved-jobs/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = readDb();
  db.savedJobs = db.savedJobs.filter(
    (s) => !(s.id === req.params.id && s.userId === req.user!.uid)
  );
  writeDb(db);
  res.json({ deleted: true });
});

// --- Analysis Reports ---
app.get('/api/reports', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = readDb();
  const isAdmin =
    req.user!.accountType === 'admin' ||
    req.user!.email.toLowerCase() === 'akhilaanish8764@gmail.com';
  const reports = isAdmin
    ? db.reports
    : db.reports.filter((r) => r.ownerId === req.user!.uid);
  res.json({ reports });
});

app.patch('/api/reports/:id/review', requireAuth, (req: AuthenticatedRequest, res) => {
  const { humanReviewStatus, humanReviewNotes } = req.body as {
    humanReviewStatus?: 'pending' | 'reviewed' | 'needs_clarification';
    humanReviewNotes?: string;
  };
  const db = readDb();
  const idx = db.reports.findIndex((r) => r.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Report not found.' });
    return;
  }
  const report = db.reports[idx];
  const isAdmin =
    req.user!.accountType === 'admin' ||
    req.user!.email.toLowerCase() === 'akhilaanish8764@gmail.com';
  if (report.ownerId !== req.user!.uid && !isAdmin) {
    res.status(403).json({ error: 'Access denied.' });
    return;
  }
  if (humanReviewStatus && ['pending', 'reviewed', 'needs_clarification'].includes(humanReviewStatus)) {
    report.humanReviewStatus = humanReviewStatus;
  }
  if (humanReviewNotes !== undefined) {
    report.humanReviewNotes = humanReviewNotes.slice(0, 2000);
  }
  report.reviewedBy = req.user!.displayName;
  report.updatedAt = new Date().toISOString();
  db.reports[idx] = report;
  writeDb(db);
  appendAuditLog(req.user!.uid, 'REPORT_HUMAN_REVIEWED', report.id, `Status: ${report.humanReviewStatus}`);
  res.json({ report });
});

app.delete('/api/reports/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = readDb();
  const report = db.reports.find((r) => r.id === req.params.id);
  if (!report) {
    res.status(404).json({ error: 'Report not found.' });
    return;
  }
  if (report.ownerId !== req.user!.uid && req.user!.accountType !== 'admin') {
    res.status(403).json({ error: 'Access denied.' });
    return;
  }
  db.reports = db.reports.filter((r) => r.id !== req.params.id);
  writeDb(db);
  res.json({ deleted: true });
});

// --- WhatsApp, Email, Callback & Support ---
app.post('/api/integrations/whatsapp/notify', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { phoneNumber, candidateName, jobTitle, customMessage } = req.body as {
    phoneNumber?: string;
    candidateName?: string;
    jobTitle?: string;
    customMessage?: string;
  };
  try {
    const result = await dispatchWhatsAppTemplate({
      phoneNumber: phoneNumber || req.user!.phone || '',
      candidateName: candidateName || req.user!.displayName,
      jobTitle: jobTitle || 'Skill Analysis Report',
      customMessage
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'WhatsApp dispatch failed.'
    });
  }
});

app.get('/api/integrations/my-outbox', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = readDb();
  const userEmail = req.user!.email.toLowerCase();
  const items = db.emailOutbox
    .filter((m) => m.to.toLowerCase() === userEmail)
    .slice(0, 15);
  res.json({ items });
});

app.get('/api/webhooks/whatsapp', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  const expected = process.env.WHATSAPP_VERIFY_TOKEN;
  if (mode === 'subscribe' && expected && token === expected) {
    res.status(200).send(challenge);
    return;
  }
  res.sendStatus(403);
});

app.post('/api/webhooks/whatsapp', (req, res) => {
  appendAuditLog('whatsapp-webhook', 'WHATSAPP_WEBHOOK_EVENT', 'meta', JSON.stringify(req.body).slice(0, 200));
  res.sendStatus(200);
});

app.post('/api/integrations/email/send-report', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { to, candidateName, jobTitle, matchedCount, missingCount, score } = req.body as {
    to?: string;
    candidateName?: string;
    jobTitle?: string;
    matchedCount?: number;
    missingCount?: number;
    score?: number;
  };
  const targetEmail = (to || req.user!.email).trim().toLowerCase();
  try {
    const result = await sendTransactionalEmail({
      to: targetEmail,
      subject: `Your ANVESHA Skill Analysis Report Is Ready — ${jobTitle || 'Role Analysis'}`,
      category: 'report_delivery',
      recipientName: candidateName || req.user!.displayName,
      headline: 'Your ANVESHA Skill Analysis Report Is Ready',
      bodyText: `Your AI skill analysis for "${jobTitle || 'Target Role'}" is complete. Documented alignment: ${score ?? 0}% (${matchedCount ?? 0} matched skills, ${missingCount ?? 0} skill gaps identified). Log in to your ANVESHA dashboard to review the full report and human-review guidance.`
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Email delivery failed.'
    });
  }
});

app.post('/api/support/request', (req, res) => {
  const { requestType, name, email, phone, preferredTime, subject, category, message, consentGiven, userId } =
    req.body as {
      requestType?: 'support' | 'callback' | 'feedback';
      name?: string;
      email?: string;
      phone?: string;
      preferredTime?: string;
      subject?: string;
      category?: string;
      message?: string;
      consentGiven?: boolean;
      userId?: string;
    };

  if (!name?.trim()) {
    res.status(400).json({ error: 'Name is required.' });
    return;
  }
  if (!consentGiven) {
    res.status(400).json({ error: 'Explicit consent is required before submitting.' });
    return;
  }
  if (requestType === 'callback') {
    const cleanPhone = (phone || '').replace(/[\s-]/g, '');
    if (!/^(\+91)?[6-9]\d{9}$|^\+\d{8,15}$/.test(cleanPhone)) {
      res.status(400).json({ error: 'Enter a valid +91 Indian mobile number or international number.' });
      return;
    }
  }

  const db = readDb();
  const item = {
    id: `sup_${crypto.randomBytes(6).toString('hex')}`,
    userId: userId || 'guest',
    requestType: requestType || 'support',
    name: name.trim().slice(0, 120),
    email: email?.trim().slice(0, 254),
    phone: phone?.trim().slice(0, 24),
    preferredTime: preferredTime?.trim().slice(0, 80),
    subject: subject?.trim().slice(0, 200),
    category: category?.trim().slice(0, 80),
    message: message?.trim().slice(0, 3000),
    consentGiven: true,
    status: requestType === 'callback' ? ('scheduled' as const) : ('open' as const),
    createdAt: new Date().toISOString()
  };
  db.supportRequests.unshift(item);
  writeDb(db);
  appendAuditLog(item.userId, 'SUPPORT_REQUEST_CREATED', item.id, `${item.requestType}: ${item.subject || item.phone || 'enquiry'}`);
  res.status(201).json({ request: item });
});

app.get('/api/support/my-requests', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = readDb();
  res.json({
    requests: db.supportRequests.filter(
      (r) => r.userId === req.user!.uid || r.email === req.user!.email
    )
  });
});

// --- Admin Overview & Management ---
app.get('/api/admin/overview', requireAuth, requireAdmin, (_req, res) => {
  const db = readDb();
  res.json({
    metrics: {
      totalUsers: db.users.length,
      totalCandidates: db.candidateProfiles.length,
      totalRecruiters: db.recruiterProfiles.length,
      totalJobs: db.jobDescriptions.length,
      totalReports: db.reports.length,
      aiCallsCount: db.aiCallsCount,
      openSupportCount: db.supportRequests.filter((s) => s.status !== 'resolved').length
    },
    users: db.users.map(sanitizeUser),
    recruiters: db.recruiterProfiles,
    reports: db.reports.slice(0, 25),
    supportRequests: db.supportRequests.slice(0, 30),
    auditLogs: db.auditLogs.slice(0, 40),
    emailOutbox: db.emailOutbox.slice(0, 20),
    integrations: getIntegrationsStatus()
  });
});

app.patch('/api/admin/support/:id', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  const { status } = req.body as { status?: 'open' | 'scheduled' | 'resolved' };
  const db = readDb();
  const item = db.supportRequests.find((s) => s.id === req.params.id);
  if (!item) {
    res.status(404).json({ error: 'Support request not found.' });
    return;
  }
  if (status && ['open', 'scheduled', 'resolved'].includes(status)) {
    item.status = status;
  }
  writeDb(db);
  appendAuditLog(req.user!.uid, 'ADMIN_SUPPORT_UPDATED', item.id, `Status: ${item.status}`);
  res.json({ request: item });
});

app.patch('/api/admin/recruiter/:uid/verify', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  const { verificationStatus } = req.body as {
    verificationStatus?: 'unverified' | 'pending' | 'verified';
  };
  const db = readDb();
  const rec = db.recruiterProfiles.find((r) => r.uid === req.params.uid);
  if (!rec) {
    res.status(404).json({ error: 'Recruiter profile not found.' });
    return;
  }
  if (verificationStatus && ['unverified', 'pending', 'verified'].includes(verificationStatus)) {
    rec.verificationStatus = verificationStatus;
    rec.updatedAt = new Date().toISOString();
  }
  writeDb(db);
  appendAuditLog(req.user!.uid, 'ADMIN_RECRUITER_VERIFY', rec.uid, `Status: ${rec.verificationStatus}`);
  res.json({ recruiter: rec });
});

async function startServer() {
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        watch: null
      },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (req, res) => {
        if (req.path.startsWith('/api/')) {
          res.status(404).json({ error: `API route not found: ${req.method} ${req.path}` });
          return;
        }
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`ANVESHA server running on http://localhost:${PORT}`);
    if (!getConfiguredGeminiKey()) {
      console.warn(
        '[ANVESHA] Notice: GEMINI_API_KEY is not configured yet. Copy .env.example to .env and add your Gemini API key from https://aistudio.google.com/apikey for AI analysis and ZIVA chat.'
      );
    }
  });
}

startServer();
