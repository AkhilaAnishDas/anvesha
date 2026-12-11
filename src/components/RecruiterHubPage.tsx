import React, { useEffect, useState } from 'react';
import { BarChart3, Briefcase, Plus, Sparkles, Trash2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { StoredAnalysisReport } from './SkillAnalysisPage';

export interface StoredJobItem {
  id: string;
  ownerId: string;
  title: string;
  companyName: string;
  department?: string;
  location: string;
  workMode: 'Remote' | 'Hybrid' | 'On-site';
  employmentType: 'Full-time' | 'Part-time' | 'Internship' | 'Contract' | 'Freelance';
  experienceRequired: number;
  salaryRange?: string;
  rawText: string;
  requiredSkills: string[];
  preferredSkills: string[];
  source: string;
  officialApplyUrl?: string;
  coordinates?: { lat: number; lng: number } | null;
  groundingSources?: Array<{ title: string; uri: string }>;
  lastVerifiedDate: string;
  isSample?: boolean;
  status: string;
}

interface RecruiterHubPageProps {
  mode: 'hub' | 'compare';
  onAnalyseJob: (job: StoredJobItem) => void;
}

export function RecruiterHubPage({ mode, onAnalyseJob }: RecruiterHubPageProps) {
  const { user, recruiterProfile } = useAuth();
  const [jobs, setJobs] = useState<StoredJobItem[]>([]);
  const [reports, setReports] = useState<StoredAnalysisReport[]>([]);
  const [title, setTitle] = useState('');
  const [companyName, setCompanyName] = useState(recruiterProfile?.companyName || '');
  const [location, setLocation] = useState(recruiterProfile?.companyLocation || 'Bengaluru, Karnataka');
  const [workMode, setWorkMode] = useState<'Remote' | 'Hybrid' | 'On-site'>('Hybrid');
  const [employmentType, setEmploymentType] = useState<'Full-time' | 'Part-time' | 'Internship' | 'Contract' | 'Freelance'>('Full-time');
  const [experienceRequired, setExperienceRequired] = useState(1);
  const [requiredSkillsText, setRequiredSkillsText] = useState('Python, SQL, Communication');
  const [preferredSkillsText, setPreferredSkillsText] = useState('Power BI, Git');
  const [rawText, setRawText] = useState('');
  const [creating, setCreating] = useState(false);
  const [generatingJd, setGeneratingJd] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    apiRequest<{ jobs: StoredJobItem[] }>('/api/jobs')
      .then((res) => setJobs(res.jobs || []))
      .catch(() => {});
    apiRequest<{ reports: StoredAnalysisReport[] }>('/api/reports')
      .then((res) => {
        const list = res.reports || [];
        setReports(list);
        setSelectedIds(list.slice(0, 3).map((r) => r.id));
      })
      .catch(() => {});
  }, []);

  const handleGenerateJd = async () => {
    if (!title.trim()) {
      setMessage('Enter a Job Title first so ZIVA can draft the JD.');
      return;
    }
    setGeneratingJd(true);
    setMessage(null);
    try {
      const res = await apiRequest<{ jobDescription: string }>('/api/ai/generate-jd', {
        method: 'POST',
        body: JSON.stringify({
          position: title,
          experienceLevel: `${experienceRequired} years`,
          mandatorySkills: requiredSkillsText.split(',').map((s) => s.trim()).filter(Boolean),
          preferredSkills: preferredSkillsText.split(',').map((s) => s.trim()).filter(Boolean),
          location,
          employmentType
        })
      });
      setRawText(res.jobDescription);
      setMessage('ZIVA generated an inclusive Job Description draft.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'JD draft failed.');
    } finally {
      setGeneratingJd(false);
    }
  };

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !rawText.trim()) return;
    setCreating(true);
    setMessage(null);
    try {
      const res = await apiRequest<{ job: StoredJobItem }>('/api/jobs', {
        method: 'POST',
        body: JSON.stringify({
          title,
          companyName: companyName || 'Hiring Organisation',
          location,
          workMode,
          employmentType,
          experienceRequired,
          rawText,
          requiredSkills: requiredSkillsText.split(',').map((s) => s.trim()).filter(Boolean),
          preferredSkills: preferredSkillsText.split(',').map((s) => s.trim()).filter(Boolean)
        })
      });
      setJobs((prev) => [res.job, ...prev]);
      setTitle('');
      setRawText('');
      setMessage('Job description published to ANVESHA.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Failed to create job.');
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteJob = async (id: string) => {
    try {
      await apiRequest(`/api/jobs/${id}`, { method: 'DELETE' });
      setJobs((prev) => prev.filter((j) => j.id !== id));
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const toggleCompare = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id].slice(0, 4)
    );
  };

  const comparedReports = reports.filter((r) => selectedIds.includes(r.id));

  if (mode === 'compare') {
    return (
      <div className="space-y-6">
        <div>
          <p className="text-xs font-medium text-[#8062D9]">Side-by-Side Candidate Evaluation</p>
          <h2 className="text-2xl font-bold tracking-tight mt-0.5">Candidate Comparison</h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Select up to 4 generated reports to compare required skill coverage, experience gaps, and review notes without automatic rejection.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {reports.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => toggleCompare(r.id)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer ${
                selectedIds.includes(r.id)
                  ? 'border-[#8062D9] bg-[#8062D9]/15 text-[#8062D9]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
              }`}
            >
              {r.candidateName} ({r.weightedMatchScore}%)
            </button>
          ))}
        </div>

        {comparedReports.length === 0 ? (
          <div className="anvesha-card rounded-2xl p-8 text-center text-sm text-[var(--text-secondary)]">
            <BarChart3 className="w-8 h-8 text-[#C7A76C] mx-auto mb-2" />
            Run skill analyses (or the 5-Candidate Benchmark) first to compare candidates side-by-side.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {comparedReports.map((r) => (
              <div key={r.id} className="anvesha-card rounded-2xl p-5 space-y-3 text-xs">
                <div className="border-b border-[var(--border-hairline)] pb-3">
                  <div className="font-bold text-sm">{r.candidateName}</div>
                  <div className="text-[var(--text-secondary)]">{r.jobTitle}</div>
                  <div className="text-2xl font-bold font-mono-tabular text-[#8062D9] mt-1">
                    {r.weightedMatchScore}%
                  </div>
                </div>
                <div>
                  <div className="font-semibold text-emerald-600 dark:text-emerald-400">
                    Matched Required ({r.matchedRequiredSkills.length})
                  </div>
                  <p className="text-[var(--text-secondary)]">
                    {r.matchedRequiredSkills.join(', ') || 'None'}
                  </p>
                </div>
                <div>
                  <div className="font-semibold text-red-600 dark:text-red-400">
                    Missing Required ({r.missingRequiredSkills.length})
                  </div>
                  <p className="text-[var(--text-secondary)]">
                    {r.missingRequiredSkills.join(', ') || 'None'}
                  </p>
                </div>
                <div>
                  <div className="font-semibold">Experience</div>
                  <p className="text-[var(--text-secondary)]">
                    {r.experienceComparison.candidateYears ?? 'N/A'} yrs (Req:{' '}
                    {r.experienceComparison.requiredYears ?? 'N/A'})
                  </p>
                </div>
                <div>
                  <div className="font-semibold">Human Review</div>
                  <p className="capitalize text-[#C7A76C]">{r.humanReviewStatus}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-[#C7A76C]">Recruiter Workspace</p>
        <h2 className="text-2xl font-bold tracking-tight mt-0.5">Recruitment Hub & Job Postings</h2>
        <p className="text-sm text-[var(--text-secondary)]">
          Publish structured job descriptions, draft inclusive roles with ZIVA, and launch skill-gap analysis directly.
        </p>
      </div>

      {message && (
        <div className="rounded-xl border border-[#8062D9]/35 bg-[#8062D9]/10 px-4 py-3 text-xs font-medium">
          {message}
        </div>
      )}

      <form onSubmit={handleCreateJob} className="anvesha-card rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#C7A76C]" />
            Create Job Description
          </h3>
          <button
            type="button"
            onClick={handleGenerateJd}
            disabled={generatingJd}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#8062D9] text-white text-xs font-semibold hover:bg-[#7152CE] cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {generatingJd ? 'Drafting with ZIVA...' : 'Draft JD with ZIVA'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Job Title (e.g., Data Analyst)"
            className="px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] outline-none focus:border-[#C7A76C]"
          />
          <input
            type="text"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder="Company / Organisation Name"
            className="px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] outline-none focus:border-[#C7A76C]"
          />
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="City / Location"
            className="px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] outline-none focus:border-[#C7A76C]"
          />
          <select
            value={workMode}
            onChange={(e) => setWorkMode(e.target.value as 'Remote' | 'Hybrid' | 'On-site')}
            className="px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] outline-none"
          >
            <option value="Hybrid">Hybrid</option>
            <option value="Remote">Remote</option>
            <option value="On-site">On-site</option>
          </select>
          <select
            value={employmentType}
            onChange={(e) =>
              setEmploymentType(
                e.target.value as 'Full-time' | 'Part-time' | 'Internship' | 'Contract' | 'Freelance'
              )
            }
            className="px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] outline-none"
          >
            <option value="Full-time">Full-time</option>
            <option value="Part-time">Part-time</option>
            <option value="Internship">Internship</option>
            <option value="Contract">Contract</option>
            <option value="Freelance">Freelance</option>
          </select>
          <input
            type="number"
            min={0}
            max={30}
            value={experienceRequired}
            onChange={(e) => setExperienceRequired(Number(e.target.value))}
            placeholder="Min years experience"
            className="px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] outline-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <input
            type="text"
            value={requiredSkillsText}
            onChange={(e) => setRequiredSkillsText(e.target.value)}
            placeholder="Required skills (comma-separated)"
            className="px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] outline-none"
          />
          <input
            type="text"
            value={preferredSkillsText}
            onChange={(e) => setPreferredSkillsText(e.target.value)}
            placeholder="Preferred skills (comma-separated)"
            className="px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] outline-none"
          />
        </div>

        <textarea
          required
          rows={5}
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          placeholder="Full job description text..."
          className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs outline-none focus:border-[#C7A76C]"
        />

        <button
          type="submit"
          disabled={creating}
          className="btn-sweep px-5 py-2.5 rounded-xl bg-[#0C1930] dark:bg-[#C7A76C] text-[#FAF8F2] dark:text-[#0C1930] text-xs font-semibold cursor-pointer"
        >
          {creating ? 'Publishing...' : 'Publish Job Posting'}
        </button>
      </form>

      {/* Active Jobs List */}
      <div className="space-y-3">
        <h3 className="text-base font-bold">Active Job Descriptions ({jobs.length})</h3>
        {jobs.map((job) => (
          <div
            key={job.id}
            className="anvesha-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-1">
              <div className="text-xs text-[var(--text-secondary)]">
                {job.companyName} · {job.location} · {job.workMode} · {job.employmentType}
                {job.isSample ? ' · Sample Listing' : ''}
              </div>
              <h4 className="font-bold flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-[#C7A76C]" />
                {job.title}
              </h4>
              <p className="text-xs text-[var(--text-secondary)]">
                Required: {job.requiredSkills.join(', ')}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onAnalyseJob(job)}
                className="px-3.5 py-2 rounded-xl bg-[#8062D9] text-white text-xs font-semibold cursor-pointer"
              >
                Analyse Candidate Fit
              </button>
              {(job.ownerId === user?.uid || user?.accountType === 'admin') && !job.isSample && (
                <button
                  type="button"
                  onClick={() => handleDeleteJob(job.id)}
                  className="p-2 rounded-xl border border-[var(--border-hairline)] text-red-500 hover:bg-red-500/10 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
