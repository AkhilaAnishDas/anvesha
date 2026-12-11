import { jsPDF } from 'jspdf';

export interface ReportPdfInput {
  id: string;
  candidateName: string;
  jobTitle: string;
  weightedMatchScore: number;
  formulaExplanation: string;
  matchedRequiredSkills: string[];
  matchedPreferredSkills: string[];
  missingRequiredSkills: string[];
  missingPreferredSkills: string[];
  additionalSkills: string[];
  partialMatches: Array<{ requiredSkill: string; candidateEvidence: string; reason: string }>;
  experienceComparison: {
    requiredYears: number | null;
    candidateYears: number | null;
    gapYears: number | null;
    summary: string;
  };
  educationComparison: string;
  aiObservations: string;
  humanReviewStatus: string;
  humanReviewNotes?: string;
  createdAt: string;
  jobRequirements?: Record<string, unknown>;
  candidateProfile?: Record<string, unknown>;
}

function cleanFilenameSegment(value: string, fallback: string): string {
  const cleaned = (value || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
  return cleaned || fallback;
}

function buildSequentialReportFilename(
  candidateName: string,
  jobTitle: string,
  ext: 'pdf' | 'json'
): string {
  let seq = 1;
  try {
    const prev = Number(localStorage.getItem('anvesha_report_download_seq') || '0');
    seq = Number.isFinite(prev) && prev >= 0 ? prev + 1 : 1;
    localStorage.setItem('anvesha_report_download_seq', String(seq));
  } catch {
    seq = 1;
  }
  const prefix = String(seq).padStart(2, '0');
  const candidateToken = cleanFilenameSegment(candidateName, 'CANDIDATE');
  const jobToken = cleanFilenameSegment(jobTitle, 'JOB_DESCRIPTION');
  return `${prefix}-${candidateToken}-${jobToken}.${ext}`;
}

export function downloadAnalysisReportPdf(report: ReportPdfInput): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 42;
  const maxLineWidth = pageWidth - margin * 2;
  let y = 44;

  const paintPageBackground = () => {
    doc.setFillColor(250, 248, 242); // Ivory #FAF8F2
    doc.rect(0, 0, pageWidth, pageHeight, 'F');
  };

  const ensureSpace = (neededHeight: number) => {
    if (y + neededHeight > pageHeight - 54) {
      doc.addPage();
      paintPageBackground();
      y = 46;
    }
  };

  const addSectionHeading = (title: string) => {
    ensureSpace(28);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(20, 36, 59); // Navy #14243B
    doc.text(title, margin, y);
    y += 5;
    doc.setDrawColor(199, 167, 108); // Champagne Gold #C7A76C
    doc.setLineWidth(1);
    doc.line(margin, y, pageWidth - margin, y);
    y += 14;
  };

  const addParagraph = (text: string, color: [number, number, number] = [30, 41, 59], fontSize = 10) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(color[0], color[1], color[2]);
    const lines = doc.splitTextToSize(text || 'Not specified', maxLineWidth) as string[];
    for (const line of lines) {
      ensureSpace(15);
      doc.text(line, margin, y);
      y += 14;
    }
    y += 4;
  };

  paintPageBackground();

  // Header Banner
  doc.setFillColor(12, 25, 48); // Deep Navy #0C1930
  doc.rect(0, 0, pageWidth, 84, 'F');
  doc.setDrawColor(199, 167, 108);
  doc.setLineWidth(2);
  doc.line(0, 84, pageWidth, 84);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(250, 248, 242);
  doc.text('ANVESHA', margin, 36);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(199, 167, 108);
  doc.text('AI-Based Job Description to Candidate Skill Analysis Report', margin, 54);
  doc.text(`Report ID: ${report.id}  |  Generated: ${new Date(report.createdAt).toLocaleDateString('en-IN')}`, margin, 70);

  y = 112;

  // Candidate & Role Summary Box
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(229, 224, 213);
  doc.roundedRect(margin, y - 14, maxLineWidth, 68, 6, 6, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(12, 25, 48);
  doc.text(`Candidate: ${report.candidateName}`, margin + 14, y + 6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(71, 85, 105);
  doc.text(`Target Position: ${report.jobTitle}`, margin + 14, y + 24);
  doc.text(`Human Review Status: ${report.humanReviewStatus.toUpperCase()}`, margin + 14, y + 42);

  // Violet AI Alignment Badge
  doc.setFillColor(240, 235, 252);
  doc.roundedRect(pageWidth - margin - 135, y - 4, 122, 46, 6, 6, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(128, 98, 217);
  doc.text('DOCUMENTED ALIGNMENT', pageWidth - margin - 125, y + 12);
  doc.setFontSize(18);
  doc.text(`${report.weightedMatchScore}%`, pageWidth - margin - 92, y + 34);

  y += 74;

  addSectionHeading('1. Transparent Scoring Formula');
  addParagraph(report.formulaExplanation, [71, 85, 105], 9.5);

  addSectionHeading('2. Skill Comparison Breakdown');
  addParagraph(`Matched Required Skills (${report.matchedRequiredSkills.length}): ${report.matchedRequiredSkills.join(', ') || 'None demonstrated'}`);
  addParagraph(`Missing Required Skills (${report.missingRequiredSkills.length}): ${report.missingRequiredSkills.join(', ') || 'None'}`, [180, 50, 50]);
  addParagraph(`Matched Preferred Skills (${report.matchedPreferredSkills.length}): ${report.matchedPreferredSkills.join(', ') || 'None'}`);
  addParagraph(`Additional Candidate Skills (${report.additionalSkills.length}): ${report.additionalSkills.join(', ') || 'None'}`);

  if (report.partialMatches.length > 0) {
    addParagraph(
      `Partial / Transferable Matches: ${report.partialMatches
        .map((p) => `${p.requiredSkill} (${p.candidateEvidence} — ${p.reason})`)
        .join('; ')}`
    );
  }

  addSectionHeading('3. Experience & Education Analysis');
  addParagraph(
    `Experience: Required ${report.experienceComparison.requiredYears ?? 'Not specified'} yrs | Candidate ${report.experienceComparison.candidateYears ?? 'Not specified'} yrs | ${report.experienceComparison.summary}`
  );
  addParagraph(`Education Comparison: ${report.educationComparison}`);

  addSectionHeading('4. AI Observations & Evidence Summary');
  addParagraph(report.aiObservations);

  addSectionHeading('5. Human Review Section');
  addParagraph(`Status: ${report.humanReviewStatus}`);
  addParagraph(`Reviewer Notes: ${report.humanReviewNotes || 'Pending recruiter review notes.'}`);

  // Responsible AI Disclaimer
  ensureSpace(64);
  doc.setFillColor(240, 235, 252);
  doc.setDrawColor(128, 98, 217);
  doc.roundedRect(margin, y, maxLineWidth, 52, 6, 6, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(128, 98, 217);
  doc.text('RESPONSIBLE AI & HUMAN REVIEW DISCLAIMER', margin + 12, y + 16);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(20, 36, 59);
  const discLines = doc.splitTextToSize(
    'AI-generated analysis is provided for decision support only. It may contain errors and must be reviewed by a human. Absence of a skill from a resume does not prove that the candidate lacks that skill.',
    maxLineWidth - 24
  ) as string[];
  doc.text(discLines, margin + 12, y + 30);

  const safeFileName = buildSequentialReportFilename(
    report.candidateName,
    report.jobTitle,
    'pdf'
  );
  doc.save(safeFileName);
}

export function downloadReportJson(report: ReportPdfInput): void {
  const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = buildSequentialReportFilename(report.candidateName, report.jobTitle, 'json');
  a.click();
  URL.revokeObjectURL(url);
}

