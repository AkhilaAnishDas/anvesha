import React from 'react';
import {
  Activity,
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  Database,
  FileCheck2,
  FileText,
  Scale,
  ShieldCheck,
  Sparkles,
  UserCheck
} from 'lucide-react';
import type { StoredAnalysisReport } from './SkillAnalysisPage';

interface WorkflowVisualizerPageProps {
  latestReport: StoredAnalysisReport | null;
  onNavigate: (view: string) => void;
}

export function WorkflowVisualizerPage({ latestReport, onNavigate }: WorkflowVisualizerPageProps) {
  const stages = [
    {
      step: 'Stage 01',
      title: 'Multi-Format Input Ingestion',
      desc: 'Job Description & Candidate Resume (PDF, DOCX, TXT, Image OCR via Gemini multimodal or manual entry).',
      icon: FileText,
      status: latestReport ? 'Completed on latest run' : 'Ready for input'
    },
    {
      step: 'Stage 02',
      title: 'Agent 1: JD Requirement Extraction',
      desc: 'Separates required vs preferred skills, years of experience, education, and responsibilities inside <untrusted_job_description>.',
      icon: BrainCircuit,
      status: latestReport ? `Extracted role: ${latestReport.jobTitle}` : 'Awaiting JD'
    },
    {
      step: 'Stage 03',
      title: 'Agent 2: Resume Intelligence',
      desc: 'Extracts technical/soft skills strictly backed by verbatim evidence snippets—prevents skill hallucination.',
      icon: UserCheck,
      status: latestReport ? `Profile parsed: ${latestReport.candidateName}` : 'Awaiting Resume'
    },
    {
      step: 'Stage 04',
      title: 'Agents 3 & 4: Matching & Gap Engine',
      desc: 'Recognises true semantic equivalents (e.g., NLP ↔ Natural Language Processing), identifies gaps, partial matches, and learning roadmap.',
      icon: Activity,
      status: latestReport
        ? `${latestReport.matchedRequiredSkills.length} matched · ${latestReport.missingRequiredSkills.length} missing`
        : 'Ready'
    },
    {
      step: 'Stage 05',
      title: 'Transparent Formula & Schema Check',
      desc: 'Deterministic weighted calculation + strict JSON schema validation separating missing evidence from missing ability.',
      icon: Scale,
      status: latestReport ? `${latestReport.weightedMatchScore}% documented alignment` : 'Deterministic'
    },
    {
      step: 'Stage 06',
      title: 'Persistent Storage & PDF Export',
      desc: 'Reports archived for recruiters & candidates with downloadable Ivory/Navy PDF & JSON exports.',
      icon: Database,
      status: latestReport ? `Archived (${latestReport.id})` : 'Archive Ready'
    },
    {
      step: 'Stage 07',
      title: 'Mandatory Human Review',
      desc: 'Recruiters review evidence, add notes, and mark status (Pending / Reviewed / Needs Clarification). AI never auto-rejects.',
      icon: ShieldCheck,
      status: latestReport ? `Status: ${latestReport.humanReviewStatus}` : 'Human-in-the-loop'
    },
    {
      step: 'Stage 08',
      title: 'ZIVA Career Guidance Loop',
      desc: 'Translates gaps into actionable learning projects and interview preparation in English, Hindi, or Hinglish.',
      icon: Sparkles,
      status: 'Active Companion'
    }
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#8062D9] dark:text-[#9A80EE]">
            Architecture & Responsible AI Governance
          </p>
          <h2 className="text-2xl font-bold tracking-tight mt-0.5">
            Multi-Stage AI Pipeline Diagram
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            End-to-end agentic processing workflow solving Case Study 49 with transparent scoring and human review.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('skill-analysis')}
          className="btn-sweep inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#8062D9] text-white text-xs font-semibold hover:bg-[#7152CE] cursor-pointer shrink-0"
        >
          Run Live Workflow
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Visual Connected Pipeline Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {stages.map((st) => {
          const Icon = st.icon;
          return (
            <div
              key={st.step}
              className={`anvesha-card anvesha-card-interactive rounded-2xl p-5 flex flex-col justify-between space-y-4 ${
                latestReport ? 'border-[#C7A76C]/55' : ''
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono-tabular text-xs font-semibold text-[#C7A76C]">
                    {st.step}
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-[#8062D9]/12 text-[#8062D9] flex items-center justify-center">
                    <Icon className="w-4 h-4" />
                  </div>
                </div>
                <h3 className="text-sm font-bold">{st.title}</h3>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{st.desc}</p>
              </div>
              <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{st.status}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Bias & Limitations Governance Card */}
      <div className="anvesha-card rounded-2xl p-6 space-y-4">
        <h3 className="text-base font-bold flex items-center gap-2">
          <FileCheck2 className="w-4 h-4 text-[#8062D9]" />
          Built-in Bias & Limitations Safeguards (Case Study 49 Outcome 4)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-[var(--text-secondary)]">
          <div className="rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-4 space-y-1.5">
            <h4 className="font-semibold text-[var(--text-primary)]">
              1. Resume Formatting vs Actual Ability
            </h4>
            <p className="text-xs leading-relaxed">
              A candidate may know SQL or Communication from real projects without writing the exact keyword in a resume header. ANVESHA flags items as "not evidenced in submitted resume" rather than claiming inability.
            </p>
          </div>
          <div className="rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-4 space-y-1.5">
            <h4 className="font-semibold text-[var(--text-primary)]">
              2. Demographic & Pedigree Neutrality
            </h4>
            <p className="text-xs leading-relaxed">
              Prompts explicitly forbid weighting gender, caste, religion, age, regional accents, or Tier-1 vs Tier-2/Tier-3 college prestige. Evaluation centres strictly on demonstrated skills and projects.
            </p>
          </div>
          <div className="rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-4 space-y-1.5">
            <h4 className="font-semibold text-[var(--text-primary)]">
              3. Prompt Injection & Untrusted Text Isolation
            </h4>
            <p className="text-xs leading-relaxed">
              All external resume and JD uploads are wrapped in untrusted XML boundary tags so hidden white-text resume instructions cannot override evaluation rules.
            </p>
          </div>
          <div className="rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-4 space-y-1.5">
            <h4 className="font-semibold text-[var(--text-primary)]">
              4. Decision Support Only — Never Auto-Reject
            </h4>
            <p className="text-xs leading-relaxed">
              Every generated PDF and screen mandates human recruiter review before interviews or hiring decisions.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
