import React, { useState } from 'react';
import {
  ArrowRight,
  BrainCircuit,
  Briefcase,
  CheckCircle2,
  Compass,
  FileText,
  Plus,
  Sparkles,
  Users,
  X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { StoredAnalysisReport } from './SkillAnalysisPage';

interface DashboardPageProps {
  reportsCount: number;
  savedJobsCount: number;
  latestReport: StoredAnalysisReport | null;
  onNavigate: (view: string) => void;
  onOpenZiva: () => void;
}

export function DashboardPage({
  reportsCount,
  savedJobsCount,
  latestReport,
  onNavigate,
  onOpenZiva
}: DashboardPageProps) {
  const { user, candidateProfile, recruiterProfile, saveOnboarding } = useAuth();
  const [newSkill, setNewSkill] = useState('');
  const [savingSkills, setSavingSkills] = useState(false);
  const [skillSavedMsg, setSkillSavedMsg] = useState<string | null>(null);

  const isRecruiter = user?.accountType === 'recruiter';
  const completion = user?.profileCompletion ?? 20;

  const missingTasks: string[] = [];
  if (!user?.city) missingTasks.push('Add your city & country');
  if (!user?.avatarUrl) missingTasks.push('Add an optional profile photo');
  if (!isRecruiter) {
    if (!candidateProfile?.skills?.length) missingTasks.push('Select your core skills');
    if (!candidateProfile?.resumeText) missingTasks.push('Upload or paste your resume for AI analysis');
    if (!candidateProfile?.preferredRoles?.length) missingTasks.push('Set target job roles');
  } else {
    if (!recruiterProfile?.companyName) missingTasks.push('Complete company details');
    if (!recruiterProfile?.companyWebsite) missingTasks.push('Add company website for verification');
  }

  const removeCandidateSkill = async (skillToRemove: string) => {
    if (!candidateProfile) return;
    setSavingSkills(true);
    setSkillSavedMsg(null);
    try {
      const nextSkills = (candidateProfile.skills || []).filter((s) => s !== skillToRemove);
      await saveOnboarding({
        candidateProfile: {
          ...candidateProfile,
          skills: nextSkills
        }
      });
      setSkillSavedMsg('Updated your verified skill list.');
    } finally {
      setSavingSkills(false);
    }
  };

  const addCandidateSkill = async () => {
    const clean = newSkill.trim();
    if (!clean || !candidateProfile) return;
    setSavingSkills(true);
    setSkillSavedMsg(null);
    try {
      const current = candidateProfile.skills || [];
      if (!current.includes(clean)) {
        await saveOnboarding({
          candidateProfile: {
            ...candidateProfile,
            skills: [...current, clean]
          }
        });
      }
      setNewSkill('');
      setSkillSavedMsg('Added skill to your profile.');
    } finally {
      setSavingSkills(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="anvesha-card rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <p className="text-xs font-medium text-[#8062D9] dark:text-[#9A80EE]">
            ANVESHA Intelligent Workspace · {user?.preferredLanguage || 'English'}
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Welcome back, {candidateProfile?.preferredName || user?.displayName}!
          </h2>
          <p className="text-sm text-[var(--text-secondary)] max-w-2xl">
            {isRecruiter
              ? 'Manage hiring roles, compare candidate skill-gap reports side-by-side, and collaborate with human-reviewed AI insights.'
              : 'Track your verified skills, analyse fit against Indian industry job descriptions, and close skill gaps with ZIVA.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('skill-analysis')}
            className="btn-sweep inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0C1930] dark:bg-[#C7A76C] text-[#FAF8F2] dark:text-[#0C1930] text-xs font-semibold cursor-pointer"
          >
            <BrainCircuit className="w-4 h-4" />
            Run AI Skill Analysis
          </button>
          <button
            type="button"
            onClick={onOpenZiva}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#8062D9] text-white text-xs font-semibold hover:bg-[#7152CE] cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            Ask ZIVA
          </button>
        </div>
      </div>

      {/* Metrics & Profile Completion Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="anvesha-card rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>Profile Completion</span>
            <span className="font-mono-tabular font-bold text-[#C7A76C]">{completion}%</span>
          </div>
          <div className="h-2 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
            <div
              className="h-full bg-[#C7A76C] transition-all duration-300"
              style={{ width: `${completion}%` }}
            />
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {missingTasks[0] ? `Next: ${missingTasks[0]}` : 'Profile ready for matching'}
          </p>
        </div>

        <div className="anvesha-card rounded-2xl p-5 space-y-1">
          <p className="text-xs text-[var(--text-secondary)]">Generated Skill Reports</p>
          <p className="text-2xl font-bold font-mono-tabular">{reportsCount}</p>
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="text-xs font-semibold text-[#8062D9] hover:underline cursor-pointer"
          >
            View Reports Archive →
          </button>
        </div>

        <div className="anvesha-card rounded-2xl p-5 space-y-1">
          <p className="text-xs text-[var(--text-secondary)]">
            {isRecruiter ? 'Verification Status' : 'Saved Opportunities'}
          </p>
          <p className="text-2xl font-bold font-mono-tabular capitalize">
            {isRecruiter ? recruiterProfile?.verificationStatus || 'unverified' : savedJobsCount}
          </p>
          <button
            type="button"
            onClick={() => onNavigate(isRecruiter ? 'recruiter-hub' : 'explore-jobs')}
            className="text-xs font-semibold text-[#C7A76C] hover:underline cursor-pointer"
          >
            {isRecruiter ? 'Manage Hiring Roles →' : 'Explore Jobs →'}
          </button>
        </div>

        <div className="anvesha-card ai-glow-surface rounded-2xl p-5 space-y-1">
          <p className="text-xs text-[#8062D9] dark:text-[#9A80EE] font-medium">
            Latest AI Alignment
          </p>
          <p className="text-2xl font-bold font-mono-tabular">
            {latestReport ? `${latestReport.weightedMatchScore}%` : '—'}
          </p>
          <p className="text-xs text-[var(--text-secondary)] truncate">
            {latestReport ? latestReport.jobTitle : 'Run an analysis to preview alignment'}
          </p>
        </div>
      </div>

      {/* Candidate Skill Intelligence (Editable & User-Owned) */}
      {!isRecruiter && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 anvesha-card rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold">Your Verified Skill Inventory</h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  Inspect, add, or remove skills saved on your profile so AI reports stay accurate.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('profile')}
                className="text-xs font-semibold text-[#C7A76C] hover:underline cursor-pointer"
              >
                Edit Full Profile
              </button>
            </div>

            {skillSavedMsg && (
              <p className="text-xs text-emerald-600 dark:text-emerald-400">{skillSavedMsg}</p>
            )}

            <div className="flex flex-wrap gap-2">
              {(candidateProfile?.skills || []).length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)]">
                  No skills saved yet. Add your technical or professional skills below.
                </p>
              ) : (
                (candidateProfile?.skills || []).map((sk) => (
                  <span
                    key={sk}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-medium"
                  >
                    {sk}
                    <button
                      type="button"
                      disabled={savingSkills}
                      onClick={() => removeCandidateSkill(sk)}
                      aria-label={`Remove ${sk}`}
                      className="text-[var(--text-secondary)] hover:text-red-500 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))
              )}
            </div>

            <div className="flex gap-2 pt-1">
              <input
                type="text"
                value={newSkill}
                onChange={(e) => setNewSkill(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addCandidateSkill()}
                placeholder="Add a skill (e.g., Power BI, FastAPI, Communication)"
                className="flex-1 px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs outline-none focus:border-[#C7A76C]"
              />
              <button
                type="button"
                disabled={savingSkills}
                onClick={addCandidateSkill}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#0C1930] dark:bg-[#C7A76C] text-[#FAF8F2] dark:text-[#0C1930] text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 anvesha-card rounded-2xl p-6 space-y-4">
            <h3 className="text-base font-bold">Recommended Next Actions</h3>
            <div className="space-y-2.5 text-sm">
              {[
                {
                  title: 'Test Your Resume Against a JD',
                  desc: 'Compare required vs preferred skills and download PDF',
                  icon: FileText,
                  view: 'skill-analysis'
                },
                {
                  title: 'Explore Indian Opportunities',
                  desc: 'Filter Full-time, Internship, Remote & Hybrid roles',
                  icon: Briefcase,
                  view: 'explore-jobs'
                },
                {
                  title: 'Follow Skill Gap Roadmap',
                  desc: 'Build hands-on projects for missing technical skills',
                  icon: Compass,
                  view: 'skill-roadmap'
                },
                {
                  title: 'Run Case Study 49 Benchmark',
                  desc: 'Verify all 5 sample candidates & prompt comparisons',
                  icon: CheckCircle2,
                  view: 'testing-module'
                }
              ].map((action) => {
                const Icon = action.icon;
                return (
                  <button
                    key={action.title}
                    type="button"
                    onClick={() => onNavigate(action.view)}
                    className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 flex items-center justify-between gap-3 text-left hover:border-[#C7A76C] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Icon className="w-4 h-4 text-[#8062D9] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{action.title}</div>
                        <div className="text-[11px] text-[var(--text-secondary)] truncate">
                          {action.desc}
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Recruiter Quick Summary */}
      {isRecruiter && (
        <div className="anvesha-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-base font-bold flex items-center gap-2">
              <Users className="w-4 h-4 text-[#C7A76C]" />
              {recruiterProfile?.companyName || 'Your Hiring Workspace'}
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Create structured JDs with ZIVA, evaluate candidate resumes, and compare finalists side-by-side.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate('recruiter-hub')}
              className="px-4 py-2 rounded-xl bg-[#0C1930] dark:bg-[#C7A76C] text-[#FAF8F2] dark:text-[#0C1930] text-xs font-semibold cursor-pointer"
            >
              Open Recruitment Hub
            </button>
            <button
              type="button"
              onClick={() => onNavigate('candidate-compare')}
              className="px-4 py-2 rounded-xl border border-[var(--border-hairline)] text-xs font-semibold hover:border-[#8062D9] cursor-pointer"
            >
              Compare Candidates
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
