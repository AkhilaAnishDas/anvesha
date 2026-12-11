import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileJson,
  FileText,
  Mail,
  MessageCircle,
  PhoneCall,
  Search,
  Trash2,
  X
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { downloadAnalysisReportPdf, downloadReportJson } from '../lib/pdfGenerator';
import { useAuth } from '../context/AuthContext';
import type { StoredAnalysisReport } from './SkillAnalysisPage';

export function ReportsPage({
  onStartInterviewCall
}: {
  onStartInterviewCall?: (report: StoredAnalysisReport) => void;
}) {
  const { user } = useAuth();
  const [reports, setReports] = useState<StoredAnalysisReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'reviewed' | 'needs_clarification'>('all');
  const [selectedReport, setSelectedReport] = useState<StoredAnalysisReport | null>(null);
  const [reviewStatus, setReviewStatus] = useState<'pending' | 'reviewed' | 'needs_clarification'>('pending');
  const [reviewNotes, setReviewNotes] = useState('');
  const [savingReview, setSavingReview] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [waLaunchUrl, setWaLaunchUrl] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ reports: StoredAnalysisReport[] }>('/api/reports');
      setReports(res.reports || []);
    } catch {
      setReports([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const openInspector = (rpt: StoredAnalysisReport) => {
    setSelectedReport(rpt);
    setReviewStatus(
      (['pending', 'reviewed', 'needs_clarification'].includes(rpt.humanReviewStatus)
        ? rpt.humanReviewStatus
        : 'pending') as 'pending' | 'reviewed' | 'needs_clarification'
    );
    setReviewNotes(rpt.humanReviewNotes || '');
  };

  const handleSaveReview = async () => {
    if (!selectedReport) return;
    setSavingReview(true);
    setFeedbackMsg(null);
    try {
      const res = await apiRequest<{ report: StoredAnalysisReport }>(
        `/api/reports/${selectedReport.id}/review`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            humanReviewStatus: reviewStatus,
            humanReviewNotes: reviewNotes
          })
        }
      );
      setReports((prev) => prev.map((r) => (r.id === res.report.id ? res.report : r)));
      setSelectedReport(res.report);
      setFeedbackMsg('Human review status and notes saved.');
    } catch (err) {
      setFeedbackMsg(err instanceof Error ? err.message : 'Failed to save review.');
    } finally {
      setSavingReview(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiRequest(`/api/reports/${id}`, { method: 'DELETE' });
      setReports((prev) => prev.filter((r) => r.id !== id));
      if (selectedReport?.id === id) setSelectedReport(null);
      setConfirmDeleteId(null);
    } catch (err) {
      setFeedbackMsg(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleEmailReport = async (rpt: StoredAnalysisReport) => {
    try {
      const res = await apiRequest<{ deliveryMode: string }>('/api/integrations/email/send-report', {
        method: 'POST',
        body: JSON.stringify({
          to: user?.email,
          candidateName: rpt.candidateName,
          jobTitle: rpt.jobTitle,
          matchedCount: rpt.matchedRequiredSkills.length,
          missingCount: rpt.missingRequiredSkills.length,
          score: rpt.weightedMatchScore
        })
      });
      setFeedbackMsg(
        res.deliveryMode === 'sandbox_preview'
          ? `Report email saved to sandbox outbox for ${user?.email}.`
          : `Report summary sent to ${user?.email}.`
      );
    } catch (err) {
      setFeedbackMsg(err instanceof Error ? err.message : 'Email failed.');
    }
  };

  const handleWhatsAppReport = async (rpt: StoredAnalysisReport) => {
    try {
      const res = await apiRequest<{
        sentViaCloudApi: boolean;
        clickToChatUrl: string;
        messagePreview: string;
        statusMessage: string;
      }>('/api/integrations/whatsapp/notify', {
        method: 'POST',
        body: JSON.stringify({
          phoneNumber: user?.phone || '',
          candidateName: rpt.candidateName,
          jobTitle: rpt.jobTitle
        })
      });
      setWaLaunchUrl(res.clickToChatUrl);
      setFeedbackMsg(
        res.sentViaCloudApi
          ? 'WhatsApp alert dispatched via Meta Cloud API.'
          : `${res.statusMessage} Click Open WhatsApp below.`
      );
    } catch (err) {
      setFeedbackMsg(err instanceof Error ? err.message : 'WhatsApp dispatch failed.');
    }
  };

  const filtered = reports.filter((r) => {
    const q = search.trim().toLowerCase();
    const matchText =
      !q ||
      r.candidateName.toLowerCase().includes(q) ||
      r.jobTitle.toLowerCase().includes(q) ||
      r.id.toLowerCase().includes(q);
    const matchStatus = statusFilter === 'all' || r.humanReviewStatus === statusFilter;
    return matchText && matchStatus;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#C7A76C]">Audit-Ready Archive & Human Oversight</p>
          <h2 className="text-2xl font-bold tracking-tight mt-0.5">Generated Skill Reports</h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Download Ivory/Navy PDFs, export JSON, or record human recruiter review notes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-[var(--text-secondary)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search candidate or role..."
              className="pl-9 pr-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs outline-none focus:border-[#C7A76C]"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | 'pending' | 'reviewed' | 'needs_clarification')
            }
            className="px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending Review</option>
            <option value="reviewed">Reviewed</option>
            <option value="needs_clarification">Needs Clarification</option>
          </select>
        </div>
      </div>

      {feedbackMsg && (
        <div className="rounded-xl border border-[#8062D9]/35 bg-[#8062D9]/10 px-4 py-3 text-xs font-medium flex flex-wrap items-center justify-between gap-2">
          <span>{feedbackMsg}</span>
          {waLaunchUrl && (
            <a
              href={waLaunchUrl}
              target="_blank"
              rel="noreferrer"
              className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-semibold"
            >
              Open WhatsApp →
            </a>
          )}
        </div>
      )}

      {loading ? (
        <div className="anvesha-card rounded-2xl p-8 text-center text-sm text-[var(--text-secondary)]">
          Loading archived reports...
        </div>
      ) : filtered.length === 0 ? (
        <div className="anvesha-card rounded-2xl p-8 text-center space-y-2">
          <FileText className="w-8 h-8 text-[#C7A76C] mx-auto" />
          <p className="font-semibold">No matching reports yet</p>
          <p className="text-xs text-[var(--text-secondary)]">
            Run an AI Skill Analysis or 5-Candidate Benchmark test to archive reports here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((rpt) => (
            <div
              key={rpt.id}
              className="anvesha-card anvesha-card-interactive rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                  <span className="font-mono-tabular font-semibold text-[#C7A76C]">{rpt.id}</span>
                  <span>·</span>
                  <span>{new Date(rpt.createdAt).toLocaleDateString('en-IN')}</span>
                  <span>·</span>
                  <span className="capitalize font-medium text-[var(--text-primary)]">
                    Review: {rpt.humanReviewStatus.replace('_', ' ')}
                  </span>
                  {rpt.isSample && (
                    <>
                      <span>·</span>
                      <span className="text-[#8062D9]">Sample Benchmark</span>
                    </>
                  )}
                </div>
                <h3 className="text-base font-bold truncate">
                  {rpt.candidateName} — {rpt.jobTitle}
                </h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  Matched Required: {rpt.matchedRequiredSkills.join(', ') || 'None'} | Missing:{' '}
                  <span className="text-red-600 dark:text-red-400">
                    {rpt.missingRequiredSkills.join(', ') || 'None'}
                  </span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div className="px-3 py-1.5 rounded-lg bg-[#8062D9]/12 text-[#8062D9] dark:text-[#9A80EE] font-mono-tabular font-bold text-sm">
                  {rpt.weightedMatchScore}%
                </div>
                {onStartInterviewCall && (
                  <button
                    type="button"
                    onClick={() => onStartInterviewCall(rpt)}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    <PhoneCall className="w-3.5 h-3.5" />
                    AI Call
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openInspector(rpt)}
                  className="px-3 py-2 rounded-xl border border-[var(--border-hairline)] text-xs font-semibold hover:border-[#8062D9] cursor-pointer"
                >
                  Inspect & Review
                </button>
                <button
                  type="button"
                  onClick={() => downloadAnalysisReportPdf(rpt)}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#0C1930] dark:bg-[#C7A76C] text-[#FAF8F2] dark:text-[#0C1930] text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  PDF
                </button>
                <button
                  type="button"
                  onClick={() => downloadReportJson(rpt)}
                  title="Download JSON"
                  className="p-2 rounded-xl border border-[var(--border-hairline)] hover:border-[#C7A76C] cursor-pointer"
                >
                  <FileJson className="w-4 h-4" />
                </button>
                {confirmDeleteId === rpt.id ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleDelete(rpt.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(rpt.id)}
                    aria-label="Delete report"
                    className="p-2 rounded-xl border border-[var(--border-hairline)] text-red-600 hover:bg-red-500/10 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Inspector Modal */}
      {selectedReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <div className="anvesha-card rounded-2xl max-w-3xl w-full max-h-[88vh] overflow-y-auto p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
              <div>
                <p className="text-xs font-mono-tabular text-[#8062D9]">{selectedReport.id}</p>
                <h3 className="text-lg font-bold">
                  {selectedReport.candidateName} — {selectedReport.jobTitle}
                </h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  Documented Alignment: {selectedReport.weightedMatchScore}%
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReport(null)}
                aria-label="Close inspector"
                className="p-2 rounded-lg border border-[var(--border-hairline)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <p>
                <strong>Formula:</strong> {selectedReport.formulaExplanation}
              </p>
              <p>
                <strong>Matched Required:</strong>{' '}
                {selectedReport.matchedRequiredSkills.join(', ') || 'None'}
              </p>
              <p>
                <strong>Missing Required:</strong>{' '}
                {selectedReport.missingRequiredSkills.join(', ') || 'None'}
              </p>
              <p>
                <strong>Experience:</strong> {selectedReport.experienceComparison.summary}
              </p>
              <p>
                <strong>Education:</strong> {selectedReport.educationComparison}
              </p>
              <p className="whitespace-pre-line">
                <strong>AI Observations:</strong> {selectedReport.aiObservations}
              </p>
            </div>

            {/* Human Review Section */}
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 space-y-3">
              <h4 className="text-sm font-semibold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#C7A76C]" />
                Human Review & Recruiter Notes
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(['pending', 'reviewed', 'needs_clarification'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setReviewStatus(st)}
                    className={`px-3 py-2 rounded-lg border text-xs font-semibold capitalize cursor-pointer ${
                      reviewStatus === st
                        ? 'border-[#8062D9] bg-[#8062D9]/15 text-[#8062D9]'
                        : 'border-[var(--border-hairline)]'
                    }`}
                  >
                    {st.replace('_', ' ')}
                  </button>
                ))}
              </div>
              <textarea
                rows={3}
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="Add human observations, interview follow-up questions, or verification notes..."
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 text-xs outline-none focus:border-[#C7A76C]"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-2">
                  {onStartInterviewCall && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = selectedReport;
                        setSelectedReport(null);
                        onStartInterviewCall(target);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      <PhoneCall className="w-3.5 h-3.5" />
                      AI Interview Call
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleEmailReport(selectedReport)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs font-semibold cursor-pointer"
                  >
                    <Mail className="w-3.5 h-3.5 text-[#C7A76C]" />
                    Email
                  </button>
                  <button
                    type="button"
                    onClick={() => handleWhatsAppReport(selectedReport)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-emerald-500/40 text-xs font-semibold text-emerald-700 dark:text-emerald-300 cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    WhatsApp Alert
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleSaveReview}
                  disabled={savingReview}
                  className="px-4 py-2 rounded-xl bg-[#0C1930] dark:bg-[#C7A76C] text-[#FAF8F2] dark:text-[#0C1930] text-xs font-semibold cursor-pointer"
                >
                  {savingReview ? 'Saving...' : 'Save Human Review'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
