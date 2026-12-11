import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BrainCircuit,
  Briefcase,
  CheckCircle2,
  Download,
  FileJson,
  FileText,
  Mail,
  MessageCircle,
  Phone,
  PhoneCall,
  Play,
  Scale,
  Sliders,
  Sparkles,
  Upload,
  UserCheck,
  X
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { CASE_STUDY_49_CANDIDATES, CASE_STUDY_49_SAMPLE_JD } from '../lib/constants';
import { downloadAnalysisReportPdf, downloadReportJson, type ReportPdfInput } from '../lib/pdfGenerator';
import { useAuth } from '../context/AuthContext';

export interface StoredAnalysisReport extends ReportPdfInput {
  ownerId: string;
  jobId?: string;
  learningRoadmap: Array<{
    skill: string;
    priority: 'High' | 'Medium' | 'Low';
    level: string;
    objective: string;
    projectIdea: string;
  }>;
  reviewedBy?: string;
  isSample?: boolean;
  updatedAt: string;
}

interface SkillAnalysisPageProps {
  prefillJob?: { title: string; rawText: string; requiredSkills?: string[]; preferredSkills?: string[]; experienceRequired?: number; id?: string } | null;
  onReportGenerated?: (report: StoredAnalysisReport) => void;
  onStartInterviewCall?: (report: StoredAnalysisReport) => void;
  onNavigate?: (view: string) => void;
}

export function SkillAnalysisPage({
  prefillJob,
  onReportGenerated,
  onStartInterviewCall,
  onNavigate
}: SkillAnalysisPageProps) {
  const { user, candidateProfile } = useAuth();

  const [jobTitle, setJobTitle] = useState(prefillJob?.title || '');
  const [jobDescription, setJobDescription] = useState(prefillJob?.rawText || '');
  const [requiredSkillsText, setRequiredSkillsText] = useState(
    prefillJob?.requiredSkills?.join(', ') || ''
  );
  const [preferredSkillsText, setPreferredSkillsText] = useState(
    prefillJob?.preferredSkills?.join(', ') || ''
  );
  const [experienceRequired, setExperienceRequired] = useState<string>(
    prefillJob?.experienceRequired !== undefined ? String(prefillJob.experienceRequired) : ''
  );
  const [roleRequirements, setRoleRequirements] = useState('');

  const [candidateName, setCandidateName] = useState(
    candidateProfile?.fullName || user?.displayName || ''
  );
  const [resumeText, setResumeText] = useState(candidateProfile?.resumeText || '');
  const [candidateSkillsText, setCandidateSkillsText] = useState(
    candidateProfile?.skills?.join(', ') || ''
  );
  const [candidateExperience, setCandidateExperience] = useState<string>(
    candidateProfile?.experienceYears !== undefined ? String(candidateProfile.experienceYears) : ''
  );

  const [requiredWeight, setRequiredWeight] = useState<number>(80);
  const [extractingJd, setExtractingJd] = useState(false);
  const [extractingResume, setExtractingResume] = useState(false);
  const [jdFileName, setJdFileName] = useState<string | null>(null);
  const [resumeFileName, setResumeFileName] = useState<string | null>(null);
  const [dragTarget, setDragTarget] = useState<'jd' | 'resume' | null>(null);
  const [running, setRunning] = useState(false);
  const [activeStageIndex, setActiveStageIndex] = useState(0);
  const [activeStageLabel, setActiveStageLabel] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [resultStages, setResultStages] = useState<{
    jobRequirements: Record<string, unknown>;
    candidateProfile: Record<string, unknown>;
    comparison: Record<string, unknown>;
  } | null>(null);
  const [report, setReport] = useState<StoredAnalysisReport | null>(null);
  const [notifyPhone, setNotifyPhone] = useState(user?.phone || '');
  const [sendingEmail, setSendingEmail] = useState(false);
  const [sendingWa, setSendingWa] = useState(false);
  const [waLaunchUrl, setWaLaunchUrl] = useState<string | null>(null);

  useEffect(() => {
    if (prefillJob) {
      setJobTitle(prefillJob.title);
      setJobDescription(prefillJob.rawText);
      setRequiredSkillsText((prefillJob.requiredSkills || []).join(', '));
      setPreferredSkillsText((prefillJob.preferredSkills || []).join(', '));
      setExperienceRequired(
        prefillJob.experienceRequired !== undefined ? String(prefillJob.experienceRequired) : ''
      );
      setJdFileName(null);
    }
  }, [prefillJob]);

  const parseCsv = (val: string) =>
    val
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  const handleFileUpload = async (
    file: File,
    target: 'jd' | 'resume'
  ) => {
    setError(null);
    setStatusMessage(null);
    if (file.size > 8 * 1024 * 1024) {
      setError(`"${file.name}" exceeds the 8 MB upload limit. Please select a smaller PDF, DOCX, TXT, or image.`);
      return;
    }

    if (target === 'jd') setExtractingJd(true);
    else setExtractingResume(true);

    try {
      let extractedText = '';
      let methodLabel = 'plain_text_utf8';
      if (/\.txt$/i.test(file.name) && !file.type.includes('pdf')) {
        extractedText = (await file.text()).replace(/\0/g, '').trim();
        if (!extractedText) {
          throw new Error(`"${file.name}" contains no readable text.`);
        }
      } else {
        const form = new FormData();
        form.append('file', file);
        const res = await apiRequest<{ fileName: string; method: string; text: string }>(
          '/api/files/extract',
          { method: 'POST', body: form }
        );
        extractedText = res.text;
        methodLabel = res.method;
      }

      if (target === 'jd') {
        setJobDescription(extractedText);
        setJdFileName(file.name);
        setStatusMessage(`Extracted Job Description from ${file.name} (${methodLabel}).`);
      } else {
        setResumeText(extractedText);
        setResumeFileName(file.name);
        setStatusMessage(`Extracted Resume from ${file.name} (${methodLabel}).`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Document extraction failed.');
    } finally {
      if (target === 'jd') setExtractingJd(false);
      else setExtractingResume(false);
    }
  };

  const loadSampleData = (candidateIdx = 0) => {
    const sampleCand = CASE_STUDY_49_CANDIDATES[candidateIdx] || CASE_STUDY_49_CANDIDATES[0];
    setJobTitle(CASE_STUDY_49_SAMPLE_JD.jobTitle);
    setJobDescription(CASE_STUDY_49_SAMPLE_JD.rawText);
    setRequiredSkillsText(CASE_STUDY_49_SAMPLE_JD.requiredSkills.join(', '));
    setPreferredSkillsText(CASE_STUDY_49_SAMPLE_JD.preferredSkills.join(', '));
    setExperienceRequired(String(CASE_STUDY_49_SAMPLE_JD.experienceRequired));
    setRoleRequirements('B.Tech / B.E. / B.Sc / BCA or quantitative project portfolio · Hybrid Bengaluru');
    setJdFileName(null);
    setCandidateName(sampleCand.name);
    setResumeText(sampleCand.resumeText);
    setResumeFileName(null);
    setCandidateSkillsText('');
    setCandidateExperience(String(sampleCand.experienceYears));
    setStatusMessage(`Loaded Case Study 49 evaluation benchmark: ${sampleCand.name}`);
    setError(null);
  };

  const runAnalysisWorkflow = async () => {
    const reqSkills = parseCsv(requiredSkillsText);
    const prefSkills = parseCsv(preferredSkillsText);
    const candSkills = parseCsv(candidateSkillsText);

    if (!jobDescription.trim() && reqSkills.length === 0 && !roleRequirements.trim()) {
      setError('Please upload or paste a Job Description (or enter Required Skills / Role Requirements) before running analysis.');
      return;
    }
    if (!resumeText.trim() && candSkills.length === 0) {
      setError('Please upload or paste a Candidate Resume (or enter Candidate Skills) before running analysis.');
      return;
    }

    setError(null);
    setStatusMessage(null);
    setRunning(true);
    setActiveStageIndex(1);
    setActiveStageLabel('Stage 1/3 · Agent 1 extracting job requirements...');

    const stageTimer1 = window.setTimeout(() => {
      setActiveStageIndex(2);
      setActiveStageLabel('Stage 2/3 · Agent 2 verifying resume evidence...');
    }, 1800);
    const stageTimer2 = window.setTimeout(() => {
      setActiveStageIndex(3);
      setActiveStageLabel('Stage 3/3 · Agents 3 & 4 identifying skill matches, gaps & roadmap...');
    }, 3600);

    try {
      const reqSkills = parseCsv(requiredSkillsText);
      const prefSkills = parseCsv(preferredSkillsText);
      const candSkills = parseCsv(candidateSkillsText);

      const res = await apiRequest<{
        stages: {
          jobRequirements: Record<string, unknown>;
          candidateProfile: Record<string, unknown>;
          comparison: Record<string, unknown>;
        };
        report: StoredAnalysisReport;
      }>('/api/ai/analyze-workflow', {
        method: 'POST',
        body: JSON.stringify({
          jobId: prefillJob?.id,
          jobTitle: jobTitle.trim() || undefined,
          jobDescription: jobDescription.trim() || undefined,
          requiredSkillsOverride: reqSkills.length > 0 ? reqSkills : undefined,
          preferredSkillsOverride: prefSkills.length > 0 ? prefSkills : undefined,
          experienceRequiredOverride:
            experienceRequired !== '' ? Number(experienceRequired) : undefined,
          roleRequirementsOverride: roleRequirements.trim() || undefined,
          resumeText: resumeText.trim() || undefined,
          candidateNameOverride: candidateName.trim() || undefined,
          candidateSkillsOverride: candSkills.length > 0 ? candSkills : undefined,
          candidateExperienceOverride:
            candidateExperience !== '' ? Number(candidateExperience) : undefined,
          requiredWeight: requiredWeight / 100
        })
      });

      setResultStages(res.stages);
      setReport(res.report);
      onReportGenerated?.(res.report);
      if (res.report.weightedMatchScore >= 50) {
        setStatusMessage(
          `Job matched (${res.report.weightedMatchScore}%)! Incoming AI Screening Call triggered — pick up to complete your interview.`
        );
        onStartInterviewCall?.(res.report);
      } else {
        setStatusMessage('Skill-gap report generated, validated, and saved to Reports Archive.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI analysis workflow failed.');
    } finally {
      window.clearTimeout(stageTimer1);
      window.clearTimeout(stageTimer2);
      setRunning(false);
      setActiveStageIndex(0);
      setActiveStageLabel('');
    }
  };

  const handleSendReportEmail = async () => {
    if (!report) return;
    setSendingEmail(true);
    setError(null);
    try {
      const res = await apiRequest<{ deliveryMode: string }>('/api/integrations/email/send-report', {
        method: 'POST',
        body: JSON.stringify({
          to: user?.email,
          candidateName: report.candidateName,
          jobTitle: report.jobTitle,
          matchedCount: report.matchedRequiredSkills.length,
          missingCount: report.missingRequiredSkills.length,
          score: report.weightedMatchScore
        })
      });
      setStatusMessage(
        res.deliveryMode === 'sandbox_preview'
          ? `Report notification recorded in sandbox outbox for ${user?.email}.`
          : `Report summary email sent to ${user?.email}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send report email.');
    } finally {
      setSendingEmail(false);
    }
  };

  const handleWhatsAppNotify = async () => {
    if (!report) return;
    setSendingWa(true);
    setError(null);
    try {
      const res = await apiRequest<{
        sentViaCloudApi: boolean;
        clickToChatUrl: string;
        messagePreview: string;
        statusMessage: string;
      }>('/api/integrations/whatsapp/notify', {
        method: 'POST',
        body: JSON.stringify({
          phoneNumber: notifyPhone || user?.phone || '',
          candidateName: report.candidateName,
          jobTitle: report.jobTitle
        })
      });
      setWaLaunchUrl(res.clickToChatUrl);
      setStatusMessage(
        res.sentViaCloudApi
          ? 'WhatsApp notification sent via Meta Cloud API.'
          : `${res.statusMessage} Click "Open WhatsApp" below to message directly.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'WhatsApp dispatch failed.');
    } finally {
      setSendingWa(false);
    }
  };

  const extractedCandTech = (
    (resultStages?.candidateProfile?.technical_skills as Array<{
      skill: string;
      evidence: string;
      verification_status: string;
    }>) || []
  );

  // Recalculate live transparent formula when user moves the weight slider after report load
  const liveFormulaScore = (() => {
    if (!report) return null;
    const reqTotal =
      report.matchedRequiredSkills.length + report.missingRequiredSkills.length;
    const prefTotal =
      report.matchedPreferredSkills.length + report.missingPreferredSkills.length;
    const rw = requiredWeight / 100;
    const pw = 1 - rw;
    const reqPct = reqTotal > 0 ? report.matchedRequiredSkills.length / reqTotal : 1;
    const prefPct = prefTotal > 0 ? report.matchedPreferredSkills.length / prefTotal : 1;
    const effRw = prefTotal > 0 ? rw : 1;
    const effPw = prefTotal > 0 ? pw : 0;
    return Math.round((reqPct * effRw + prefPct * effPw) * 1000) / 10;
  })();

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#8062D9] dark:text-[#9A80EE]">
            Case Study 49 · Multi-Stage AI Orchestrator
          </p>
          <h2 className="text-2xl font-bold tracking-tight mt-0.5">
            JD to Candidate Skill Intelligence
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Extract structured requirements, verify resume evidence without hallucination, and generate an auditable skill-gap report.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => loadSampleData(0)}
            className="px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-semibold hover:border-[#C7A76C] transition-colors cursor-pointer"
          >
            Benchmark: Aarav Sharma
          </button>
          <button
            type="button"
            onClick={() => loadSampleData(1)}
            className="px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-semibold hover:border-[#C7A76C] transition-colors cursor-pointer"
          >
            Benchmark: Priya Nair (Gap)
          </button>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('testing-module')}
              className="px-3.5 py-2 rounded-xl border border-[#8062D9]/40 bg-[#8062D9]/10 text-[#8062D9] dark:text-[#9A80EE] text-xs font-semibold cursor-pointer"
            >
              5-Candidate Test Suite
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-400/50 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}
      {statusMessage && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
          {statusMessage}
        </div>
      )}

      {/* Dual Input Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Job Description Input */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragTarget('jd');
          }}
          onDragLeave={() => setDragTarget((prev) => (prev === 'jd' ? null : prev))}
          onDrop={(e) => {
            e.preventDefault();
            setDragTarget(null);
            const f = e.dataTransfer.files?.[0];
            if (f) handleFileUpload(f, 'jd');
          }}
          className={`anvesha-card rounded-2xl p-5 sm:p-6 space-y-4 transition-colors ${
            dragTarget === 'jd' ? 'border-[#C7A76C] ring-2 ring-[#C7A76C]/30' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-[#0C1930] text-[#C7A76C] flex items-center justify-center">
                <Briefcase className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-semibold">1. Target Job Description</h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  Drop or upload PDF / DOCX / TXT / Image, or paste below
                </p>
              </div>
            </div>

            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs font-semibold hover:border-[#C7A76C] cursor-pointer shrink-0">
              <Upload className="w-3.5 h-3.5" />
              {extractingJd ? 'Extracting...' : 'Upload JD'}
              <input
                type="file"
                accept=".pdf,.docx,.txt,.png,.jpg,.jpeg,.webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) handleFileUpload(f, 'jd');
                }}
              />
            </label>
          </div>

          {jdFileName && (
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] text-xs">
              <span className="truncate font-medium">
                Uploaded: {jdFileName} · {jobDescription.length.toLocaleString()} chars
              </span>
              <button
                type="button"
                onClick={() => {
                  setJdFileName(null);
                  setJobDescription('');
                }}
                aria-label="Clear uploaded job description"
                className="text-[var(--text-secondary)] hover:text-red-500 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="Job title override (optional)"
              className="px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm outline-none focus:border-[#C7A76C]"
            />
            <input
              type="number"
              min={0}
              max={40}
              value={experienceRequired}
              onChange={(e) => setExperienceRequired(e.target.value)}
              placeholder="Min years experience (optional)"
              className="px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm outline-none focus:border-[#C7A76C]"
            />
          </div>

          <textarea
            rows={7}
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            placeholder="Paste complete Job Description here (responsibilities, mandatory skills, preferred skills, experience, education)..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm outline-none focus:border-[#C7A76C]"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={requiredSkillsText}
              onChange={(e) => setRequiredSkillsText(e.target.value)}
              placeholder="Required skills override (comma-separated)"
              className="px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs outline-none focus:border-[#C7A76C]"
            />
            <input
              type="text"
              value={preferredSkillsText}
              onChange={(e) => setPreferredSkillsText(e.target.value)}
              placeholder="Preferred skills override (comma-separated)"
              className="px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs outline-none focus:border-[#C7A76C]"
            />
          </div>

          <input
            type="text"
            value={roleRequirements}
            onChange={(e) => setRoleRequirements(e.target.value)}
            placeholder="Role & education requirements (optional, e.g. B.Tech/MCA, Hybrid Bengaluru, domain knowledge)"
            className="w-full px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs outline-none focus:border-[#C7A76C]"
          />
        </div>

        {/* Right: Candidate Resume & Profile Input */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragTarget('resume');
          }}
          onDragLeave={() => setDragTarget((prev) => (prev === 'resume' ? null : prev))}
          onDrop={(e) => {
            e.preventDefault();
            setDragTarget(null);
            const f = e.dataTransfer.files?.[0];
            if (f) handleFileUpload(f, 'resume');
          }}
          className={`anvesha-card rounded-2xl p-5 sm:p-6 space-y-4 transition-colors ${
            dragTarget === 'resume' ? 'border-[#8062D9] ring-2 ring-[#8062D9]/30' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-[#8062D9]/15 text-[#8062D9] flex items-center justify-center">
                <UserCheck className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-semibold">2. Candidate Resume & Profile</h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  Drop or upload PDF / DOCX / Image OCR / TXT, or paste text
                </p>
              </div>
            </div>

            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs font-semibold hover:border-[#8062D9] cursor-pointer shrink-0">
              <Upload className="w-3.5 h-3.5" />
              {extractingResume ? 'Reading...' : 'Upload Resume'}
              <input
                type="file"
                accept=".pdf,.docx,.txt,.png,.jpg,.jpeg,.webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) handleFileUpload(f, 'resume');
                }}
              />
            </label>
          </div>

          {resumeFileName && (
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] text-xs">
              <span className="truncate font-medium">
                Uploaded: {resumeFileName} · {resumeText.length.toLocaleString()} chars
              </span>
              <button
                type="button"
                onClick={() => {
                  setResumeFileName(null);
                  setResumeText('');
                }}
                aria-label="Clear uploaded resume"
                className="text-[var(--text-secondary)] hover:text-red-500 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={candidateName}
              onChange={(e) => setCandidateName(e.target.value)}
              placeholder="Candidate name (optional)"
              className="px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm outline-none focus:border-[#8062D9]"
            />
            <input
              type="number"
              min={0}
              max={45}
              value={candidateExperience}
              onChange={(e) => setCandidateExperience(e.target.value)}
              placeholder="Years of experience (optional)"
              className="px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm outline-none focus:border-[#8062D9]"
            />
          </div>

          <textarea
            rows={7}
            value={resumeText}
            onChange={(e) => setResumeText(e.target.value)}
            placeholder="Paste candidate resume text here (skills, projects, internships, work experience, education)..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm outline-none focus:border-[#8062D9]"
          />

          <input
            type="text"
            value={candidateSkillsText}
            onChange={(e) => setCandidateSkillsText(e.target.value)}
            placeholder="Manual skills supplement (comma-separated, optional if resume text is present)"
            className="w-full px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs outline-none focus:border-[#8062D9]"
          />
        </div>
      </div>

      {/* Formula Weight Control + Run CTA */}
      <div className="anvesha-card ai-glow-surface rounded-2xl p-5 space-y-3">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1 flex-1 w-full">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Sliders className="w-4 h-4 text-[#8062D9]" />
              <span className="tabular-nums">
                Transparent Formula Weights: Required {requiredWeight}% · Preferred{' '}
                {100 - requiredWeight}%
              </span>
            </div>
            <input
              type="range"
              min={50}
              max={100}
              step={5}
              value={requiredWeight}
              onChange={(e) => setRequiredWeight(Number(e.target.value))}
              className="w-full max-w-md accent-[#8062D9]"
            />
            <p className="text-xs text-[var(--text-secondary)]">
              {running && activeStageLabel
                ? activeStageLabel
                : 'Runs Agent 1 (JD Extraction) → Agent 2 (Resume Evidence) → Agents 3 & 4 (Semantic Match & Gap Report).'}
            </p>
          </div>

          <button
            type="button"
            onClick={runAnalysisWorkflow}
            disabled={running || extractingJd || extractingResume}
            className="btn-sweep inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#8062D9] text-white font-semibold text-sm hover:bg-[#7152CE] disabled:opacity-60 cursor-pointer shrink-0"
          >
            <Play className="w-4 h-4" />
            {running ? 'Running AI Pipeline...' : 'Run Skill-Gap Analysis'}
          </button>
        </div>

        {running && (
          <div className="grid grid-cols-3 gap-2 pt-1">
            {[
              { idx: 1, label: '01. JD Extraction' },
              { idx: 2, label: '02. Evidence Check' },
              { idx: 3, label: '03. Skill-Gap Match' }
            ].map((st) => (
              <div
                key={st.idx}
                className={`rounded-lg px-3 py-1.5 text-[11px] font-medium border transition-colors ${
                  activeStageIndex >= st.idx
                    ? 'border-[#8062D9]/60 bg-[#8062D9]/15 text-[#8062D9] dark:text-[#9A80EE]'
                    : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                }`}
              >
                {st.label}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Structured 10-Section Report Output */}
      {report && (
        <div className="space-y-6">
          {/* Header Metric Summary */}
          <div className="anvesha-card rounded-2xl p-6 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-5">
              <div>
                <p className="text-xs font-medium text-[#8062D9] dark:text-[#9A80EE]">
                  Generated Report · {report.id}
                </p>
                <h3 className="text-xl font-bold mt-1">
                  {report.candidateName} — {report.jobTitle}
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-1">
                  Human Review Status: <strong className="uppercase">{report.humanReviewStatus}</strong>
                </p>
              </div>

              <div className="flex items-center gap-4">
                <div className="px-5 py-3 rounded-xl bg-[#8062D9]/12 border border-[#8062D9]/30 text-center">
                  <div className="text-[11px] font-semibold text-[#8062D9] dark:text-[#9A80EE]">
                    Documented Alignment
                  </div>
                  <div className="text-3xl font-bold font-mono-tabular text-[#8062D9] dark:text-[#9A80EE]">
                    {liveFormulaScore ?? report.weightedMatchScore}%
                  </div>
                </div>

                <div className="flex flex-wrap sm:flex-col gap-2">
                  {onStartInterviewCall && (
                    <button
                      type="button"
                      onClick={() => onStartInterviewCall(report)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      <PhoneCall className="w-3.5 h-3.5" />
                      AI Screening Call
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      downloadAnalysisReportPdf({
                        ...report,
                        weightedMatchScore: liveFormulaScore ?? report.weightedMatchScore
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0C1930] dark:bg-[#C7A76C] text-[#FAF8F2] dark:text-[#0C1930] text-xs font-semibold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadReportJson(report)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] text-xs font-semibold hover:border-[#C7A76C] cursor-pointer"
                  >
                    <FileJson className="w-3.5 h-3.5" />
                    Export JSON
                  </button>
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-[var(--bg-elevated)] p-3.5 text-xs text-[var(--text-secondary)] flex items-start gap-2.5">
              <Scale className="w-4 h-4 text-[#C7A76C] shrink-0 mt-0.5" />
              <span>{report.formulaExplanation}</span>
            </div>

            {/* Visual Skill Comparison Coverage Bars */}
            {(() => {
              const reqTotal = report.matchedRequiredSkills.length + report.missingRequiredSkills.length;
              const prefTotal = report.matchedPreferredSkills.length + report.missingPreferredSkills.length;
              const reqRatio = reqTotal > 0 ? Math.round((report.matchedRequiredSkills.length / reqTotal) * 100) : 100;
              const prefRatio = prefTotal > 0 ? Math.round((report.matchedPreferredSkills.length / prefTotal) * 100) : 100;
              const reqExp = report.experienceComparison.requiredYears;
              const candExp = report.experienceComparison.candidateYears;
              const expRatio =
                reqExp && reqExp > 0
                  ? candExp !== null
                    ? Math.min(100, Math.round((candExp / reqExp) * 100))
                    : 0
                  : 100;

              return (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span>Required Skill Coverage</span>
                      <span className="font-mono-tabular text-emerald-600 dark:text-emerald-400">
                        {report.matchedRequiredSkills.length}/{reqTotal} ({reqRatio}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 transition-all duration-500"
                        style={{ width: `${reqRatio}%` }}
                      />
                    </div>
                  </div>

                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span>Preferred Skill Coverage</span>
                      <span className="font-mono-tabular text-[#C7A76C]">
                        {report.matchedPreferredSkills.length}/{prefTotal} ({prefRatio}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                      <div
                        className="h-full bg-[#C7A76C] transition-all duration-500"
                        style={{ width: `${prefRatio}%` }}
                      />
                    </div>
                  </div>

                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span>Experience Alignment</span>
                      <span className="font-mono-tabular text-[#8062D9]">
                        {candExp ?? 'N/A'} / {reqExp ?? 0} yrs ({expRatio}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                      <div
                        className="h-full bg-[#8062D9] transition-all duration-500"
                        style={{ width: `${expRatio}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Skill Breakdown Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/8 p-4 space-y-2">
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  Matched Required ({report.matchedRequiredSkills.length})
                </div>
                <ul className="text-sm space-y-1">
                  {report.matchedRequiredSkills.length === 0 ? (
                    <li className="text-xs text-[var(--text-secondary)]">None demonstrated</li>
                  ) : (
                    report.matchedRequiredSkills.map((s) => (
                      <li key={s} className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>{s}</span>
                      </li>
                    ))
                  )}
                </ul>
              </div>

              <div className="rounded-xl border border-red-500/30 bg-red-500/8 p-4 space-y-2">
                <div className="text-xs font-semibold text-red-700 dark:text-red-300">
                  Missing Required ({report.missingRequiredSkills.length})
                </div>
                <ul className="text-sm space-y-1">
                  {report.missingRequiredSkills.length === 0 ? (
                    <li className="text-xs text-[var(--text-secondary)]">All required skills evidenced</li>
                  ) : (
                    report.missingRequiredSkills.map((s) => (
                      <li key={s} className="flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 text-red-500 shrink-0" />
                        <span>{s}</span>
                      </li>
                    ))
                  )}
                </ul>
              </div>

              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 space-y-2">
                <div className="text-xs font-semibold text-[#C7A76C]">
                  Matched Preferred ({report.matchedPreferredSkills.length})
                </div>
                <p className="text-sm">
                  {report.matchedPreferredSkills.join(', ') || 'None demonstrated'}
                </p>
                <div className="text-xs text-[var(--text-secondary)] pt-1">
                  Missing preferred: {report.missingPreferredSkills.join(', ') || 'None'}
                </div>
              </div>

              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 space-y-2">
                <div className="text-xs font-semibold text-[#8062D9]">
                  Additional Skills ({report.additionalSkills.length})
                </div>
                <p className="text-sm">
                  {report.additionalSkills.join(', ') || 'No extra skills listed'}
                </p>
              </div>
            </div>

            {/* Partial Matches & Experience/Education */}
            {report.partialMatches.length > 0 && (
              <div className="rounded-xl border border-[var(--border-hairline)] p-4 space-y-2">
                <h4 className="text-sm font-semibold">Partial / Transferable Matches</h4>
                <div className="space-y-1.5 text-sm">
                  {report.partialMatches.map((p, idx) => (
                    <p key={idx} className="text-[var(--text-secondary)]">
                      <strong className="text-[var(--text-primary)]">{p.requiredSkill}</strong>{' '}
                      ↔ {p.candidateEvidence}: {p.reason}
                    </p>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl border border-[var(--border-hairline)] p-4 space-y-1.5">
                <h4 className="text-sm font-semibold">Experience Comparison</h4>
                <p className="text-xs text-[var(--text-secondary)] font-mono-tabular">
                  Required: {report.experienceComparison.requiredYears ?? 'Not specified'} yrs ·
                  Candidate: {report.experienceComparison.candidateYears ?? 'Not specified'} yrs
                </p>
                <p className="text-sm text-[var(--text-secondary)]">
                  {report.experienceComparison.summary}
                </p>
              </div>

              <div className="rounded-xl border border-[var(--border-hairline)] p-4 space-y-1.5">
                <h4 className="text-sm font-semibold">Education Comparison</h4>
                <p className="text-sm text-[var(--text-secondary)]">{report.educationComparison}</p>
              </div>
            </div>

            {/* Resume Evidence Table */}
            {extractedCandTech.length > 0 && (
              <div className="rounded-xl border border-[var(--border-hairline)] p-4 space-y-3">
                <h4 className="text-sm font-semibold flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#8062D9]" />
                  Verified Resume Evidence (No Hallucination Check)
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                  {extractedCandTech.map((item, i) => (
                    <div
                      key={`${item.skill}-${i}`}
                      className="rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-3"
                    >
                      <div className="font-semibold text-[var(--text-primary)]">
                        {item.skill} ·{' '}
                        <span className="text-[#8062D9]">{item.verification_status}</span>
                      </div>
                      <p className="text-[var(--text-secondary)] mt-1">"{item.evidence}"</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* AI Observations & Bias Check */}
            <div className="rounded-xl border border-[var(--border-hairline)] p-4 space-y-2">
              <h4 className="text-sm font-semibold flex items-center gap-2">
                <BrainCircuit className="w-4 h-4 text-[#8062D9]" />
                AI Observations & Fairness Notes
              </h4>
              <p className="text-sm text-[var(--text-secondary)] whitespace-pre-line">
                {report.aiObservations}
              </p>
            </div>

            {/* Learning Roadmap */}
            {report.learningRoadmap.length > 0 && (
              <div className="space-y-2.5">
                <h4 className="text-sm font-semibold flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#8062D9]" />
                  Recommended Skill-Gap Upskilling Roadmap
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {report.learningRoadmap.map((step, i) => (
                    <div
                      key={`${step.skill}-${i}`}
                      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="text-[var(--text-primary)]">{step.skill}</span>
                        <span className="text-[#8062D9]">
                          {step.priority} Priority · {step.level}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--text-secondary)]">{step.objective}</p>
                      <p className="text-xs text-[#C7A76C] font-medium">
                        Project idea: {step.projectIdea}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Dispatch via Email, WhatsApp, or Phone Call */}
            <div className="pt-3 border-t border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleSendReportEmail}
                  disabled={sendingEmail}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] text-xs font-semibold hover:border-[#C7A76C] cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5 text-[#C7A76C]" />
                  {sendingEmail ? 'Sending...' : 'Email Report'}
                </button>
                <a
                  href={`mailto:${encodeURIComponent(user?.email || '')}?subject=${encodeURIComponent(
                    `ANVESHA Report: ${report.jobTitle} (${report.weightedMatchScore}%)`
                  )}&body=${encodeURIComponent(
                    `Candidate: ${report.candidateName}\nRole: ${report.jobTitle}\nMatched: ${report.matchedRequiredSkills.join(', ')}\nMissing: ${report.missingRequiredSkills.join(', ')}`
                  )}`}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--border-hairline)] text-xs font-semibold hover:border-[#C7A76C]"
                >
                  <Mail className="w-3.5 h-3.5" />
                  Mail App
                </a>
                <div className="flex items-center gap-1.5">
                  <input
                    type="tel"
                    value={notifyPhone}
                    onChange={(e) => setNotifyPhone(e.target.value)}
                    placeholder="+91 phone for WhatsApp"
                    className="px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs w-40 outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleWhatsAppNotify}
                    disabled={sendingWa}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold hover:bg-emerald-500/10 cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    {sendingWa ? 'Sending...' : 'WhatsApp'}
                  </button>
                  {waLaunchUrl && (
                    <a
                      href={waLaunchUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                    >
                      Open WhatsApp →
                    </a>
                  )}
                  {notifyPhone.replace(/\D/g, '').length >= 8 && (
                    <a
                      href={`tel:${notifyPhone.replace(/[^\d+]/g, '')}`}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[var(--border-hairline)] text-xs font-semibold hover:border-[#8062D9]"
                    >
                      <Phone className="w-3.5 h-3.5 text-[#8062D9]" />
                      Dial
                    </a>
                  )}
                </div>
              </div>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('reports')}
                  className="text-xs font-semibold text-[#8062D9] hover:underline cursor-pointer"
                >
                  Open in Reports Archive & Human Review →
                </button>
              )}
            </div>

            {/* Mandatory Responsible AI Disclaimer */}
            <div className="rounded-xl border border-[#8062D9]/35 bg-[#8062D9]/10 p-4 text-xs text-[var(--text-primary)]">
              <strong>Responsible AI & Human Review Notice:</strong> AI-generated analysis is provided for decision support only. It may contain errors and must be reviewed by a human. Absence of a skill from a resume does not prove that the candidate lacks that skill.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
