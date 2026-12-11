import React, { useState } from 'react';
import { Award, CheckCircle2, Download, Play, ShieldCheck } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { CASE_STUDY_49_CANDIDATES, CASE_STUDY_49_SAMPLE_JD } from '../lib/constants';
import { downloadAnalysisReportPdf } from '../lib/pdfGenerator';
import type { StoredAnalysisReport } from './SkillAnalysisPage';

interface TestingModulePageProps {
  onReportGenerated?: (report: StoredAnalysisReport) => void;
}

export function TestingModulePage({ onReportGenerated }: TestingModulePageProps) {
  const [results, setResults] = useState<Record<string, StoredAnalysisReport>>({});
  const [verifiedMap, setVerifiedMap] = useState<Record<string, boolean>>({});
  const [runningId, setRunningId] = useState<string | null>(null);
  const [batchRunning, setBatchRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runCandidateTest = async (candidateId: string) => {
    const candidate = CASE_STUDY_49_CANDIDATES.find((c) => c.id === candidateId);
    if (!candidate) return;
    setRunningId(candidateId);
    setError(null);
    try {
      const res = await apiRequest<{ report: StoredAnalysisReport }>('/api/ai/analyze-workflow', {
        method: 'POST',
        body: JSON.stringify({
          jobTitle: CASE_STUDY_49_SAMPLE_JD.jobTitle,
          jobDescription: CASE_STUDY_49_SAMPLE_JD.rawText,
          requiredSkillsOverride: CASE_STUDY_49_SAMPLE_JD.requiredSkills,
          preferredSkillsOverride: CASE_STUDY_49_SAMPLE_JD.preferredSkills,
          experienceRequiredOverride: CASE_STUDY_49_SAMPLE_JD.experienceRequired,
          resumeText: candidate.resumeText,
          candidateNameOverride: candidate.name,
          candidateExperienceOverride: candidate.experienceYears,
          isSample: true
        })
      });
      setResults((prev) => ({ ...prev, [candidateId]: res.report }));
      onReportGenerated?.(res.report);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Test run failed.');
    } finally {
      setRunningId(null);
    }
  };

  const runAllTests = async () => {
    setBatchRunning(true);
    setError(null);
    for (const c of CASE_STUDY_49_CANDIDATES) {
      await runCandidateTest(c.id);
    }
    setBatchRunning(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#8062D9] dark:text-[#9A80EE]">
            Case Study 49 · Output Validation & Testing Deliverable
          </p>
          <h2 className="text-2xl font-bold tracking-tight mt-0.5">
            5-Candidate Validation Benchmark
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Structured candidate evaluation profiles tested against the Data Analyst benchmark JD (Python, SQL, Excel, Power BI, Communication · 2 yrs).
          </p>
        </div>

        <button
          type="button"
          onClick={runAllTests}
          disabled={batchRunning || runningId !== null}
          className="btn-sweep inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0C1930] dark:bg-[#C7A76C] text-[#FAF8F2] dark:text-[#0C1930] text-xs font-semibold disabled:opacity-60 cursor-pointer shrink-0"
        >
          <Play className="w-3.5 h-3.5" />
          {batchRunning
            ? `Running Cases (${Object.keys(results).length}/5)...`
            : 'Run All 5 Validation Cases'}
        </button>
      </div>

      {/* Benchmark JD Card */}
      <div className="anvesha-card rounded-2xl p-5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">
            Benchmark Job Description: {CASE_STUDY_49_SAMPLE_JD.jobTitle} (Case Study 49)
          </h3>
          <span className="text-xs text-[#C7A76C] font-medium font-mono-tabular">
            Min Experience: {CASE_STUDY_49_SAMPLE_JD.experienceRequired} yrs
          </span>
        </div>
        <p className="text-xs text-[var(--text-secondary)]">
          Required Skills: {CASE_STUDY_49_SAMPLE_JD.requiredSkills.join(' · ')} | Preferred:{' '}
          {CASE_STUDY_49_SAMPLE_JD.preferredSkills.join(' · ')}
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-400/50 bg-red-500/10 p-3.5 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {/* 5 Candidate Cards */}
      <div className="space-y-4">
        {CASE_STUDY_49_CANDIDATES.map((candidate) => {
          const report = results[candidate.id];
          const verified = Boolean(verifiedMap[candidate.id]);
          const isRunning = runningId === candidate.id;

          return (
            <div
              key={candidate.id}
              className={`anvesha-card rounded-2xl p-5 space-y-4 ${
                verified ? 'border-emerald-500/50' : ''
              }`}
            >
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-[#8062D9]">{candidate.scenarioTitle}</span>
                    <span>·</span>
                    <span className="text-[var(--text-secondary)]">Evaluation Benchmark Profile</span>
                  </div>
                  <h4 className="text-lg font-bold">{candidate.name}</h4>
                  <p className="text-xs text-[var(--text-secondary)]">
                    <strong>Expected Verification Result:</strong> {candidate.expectedOutcome}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => runCandidateTest(candidate.id)}
                    disabled={isRunning || batchRunning}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#8062D9] text-white text-xs font-semibold hover:bg-[#7152CE] disabled:opacity-60 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    {isRunning ? 'Analysing...' : report ? 'Re-Run Test' : 'Run Test'}
                  </button>

                  {report && (
                    <>
                      <button
                        type="button"
                        onClick={() => downloadAnalysisReportPdf(report)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-hairline)] text-xs font-semibold hover:border-[#C7A76C] cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        PDF
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setVerifiedMap((prev) => ({
                            ...prev,
                            [candidate.id]: !prev[candidate.id]
                          }))
                        }
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                          verified
                            ? 'bg-emerald-600 text-white'
                            : 'border border-[var(--border-hairline)] hover:border-emerald-500'
                        }`}
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        {verified ? 'Evaluator Verified' : 'Mark Test Verified'}
                      </button>
                    </>
                  )}
                </div>
              </div>

              <details className="text-xs text-[var(--text-secondary)]">
                <summary className="cursor-pointer font-medium hover:text-[var(--text-primary)]">
                  View Sample Resume Text ({candidate.experienceYears} yrs experience)
                </summary>
                <pre className="mt-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-3 whitespace-pre-wrap font-mono-tabular">
                  {candidate.resumeText}
                </pre>
              </details>

              {report && (
                <div className="rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-4 grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
                  <div>
                    <div className="text-[var(--text-secondary)]">Alignment Score</div>
                    <div className="text-xl font-bold font-mono-tabular text-[#8062D9]">
                      {report.weightedMatchScore}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[var(--text-secondary)]">Actual Matched Required</div>
                    <div className="font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">
                      {report.matchedRequiredSkills.join(', ') || 'None'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[var(--text-secondary)]">Actual Missing Required</div>
                    <div className="font-semibold text-red-600 dark:text-red-400 mt-0.5">
                      {report.missingRequiredSkills.join(', ') || 'None'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[var(--text-secondary)]">Experience & Additional</div>
                    <div className="mt-0.5">
                      {report.experienceComparison.candidateYears ?? 'N/A'} yrs (Extra:{' '}
                      {report.additionalSkills.join(', ') || 'None'})
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="anvesha-card rounded-2xl p-4 flex items-center justify-between text-xs text-[var(--text-secondary)]">
        <span className="flex items-center gap-2">
          <Award className="w-4 h-4 text-[#C7A76C]" />
          <span>
            Verified test cases:{' '}
            <strong className="font-mono-tabular text-[var(--text-primary)]">
              {Object.values(verifiedMap).filter(Boolean).length} / {CASE_STUDY_49_CANDIDATES.length}
            </strong>
          </span>
        </span>
        <span className="flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 text-[#8062D9]" />
          All outputs stored in Reports Archive for audit review
        </span>
      </div>
    </div>
  );
}
