import React, { useEffect, useState } from 'react';
import { CheckCircle2, FlaskConical, Play, Sparkles } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { CASE_STUDY_49_CANDIDATES, CASE_STUDY_49_SAMPLE_JD } from '../lib/constants';

export function PromptLabPage() {
  const [prompts, setPrompts] = useState<{ prompt1: string; prompt2: string; prompt3: string } | null>(
    null
  );
  const [stage, setStage] = useState<'prompt1' | 'prompt2' | 'prompt3'>('prompt1');
  const [sampleInput, setSampleInput] = useState(CASE_STUDY_49_SAMPLE_JD.rawText);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    basicPrompt: string;
    basicOutput: string;
    structuredPrompt: string;
    structuredJson: unknown;
    validationPassed: boolean;
    validationNotes: string;
  } | null>(null);

  useEffect(() => {
    apiRequest<{ prompt1: string; prompt2: string; prompt3: string }>('/api/ai/prompts')
      .then(setPrompts)
      .catch(() => {});
  }, []);

  const handleStageSelect = (next: 'prompt1' | 'prompt2' | 'prompt3') => {
    setStage(next);
    setResult(null);
    if (next === 'prompt1') {
      setSampleInput(CASE_STUDY_49_SAMPLE_JD.rawText);
    } else if (next === 'prompt2') {
      setSampleInput(CASE_STUDY_49_CANDIDATES[3].resumeText); // Sneha case demonstrates anti-hallucination
    } else {
      setSampleInput(
        `${CASE_STUDY_49_SAMPLE_JD.rawText}\n---RESUME---\n${CASE_STUDY_49_CANDIDATES[1].resumeText}`
      );
    }
  };

  const runComparison = async () => {
    setRunning(true);
    setError(null);
    try {
      const res = await apiRequest<{
        basicPrompt: string;
        basicOutput: string;
        structuredPrompt: string;
        structuredJson: unknown;
        validationPassed: boolean;
        validationNotes: string;
      }>('/api/ai/prompt-lab', {
        method: 'POST',
        body: JSON.stringify({ stage, inputText: sampleInput })
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Prompt comparison failed.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-[#8062D9] dark:text-[#9A80EE]">
          Deliverable · Prompt Engineering & Output Validation
        </p>
        <h2 className="text-2xl font-bold tracking-tight mt-0.5">Prompt Engineering Lab</h2>
        <p className="text-sm text-[var(--text-secondary)]">
          Inspect Prompts 1, 2, and 3 and compare an unstructured prompt against ANVESHA's schema-enforced prompt live.
        </p>
      </div>

      {/* Prompt Selector Tabs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          {
            id: 'prompt1' as const,
            title: 'Prompt 1 · JD Extraction',
            desc: 'Extracts mandatory vs preferred skills, experience, and education cleanly.'
          },
          {
            id: 'prompt2' as const,
            title: 'Prompt 2 · Resume Intelligence',
            desc: 'Requires verbatim evidence snippets and prevents skill hallucination.'
          },
          {
            id: 'prompt3' as const,
            title: 'Prompt 3 · Skill-Gap Comparison',
            desc: 'Matches semantic equivalents while forbidding automated hiring verdicts.'
          }
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => handleStageSelect(tab.id)}
            className={`anvesha-card rounded-2xl p-4 text-left transition-colors cursor-pointer ${
              stage === tab.id ? 'border-[#8062D9] ai-glow-surface' : 'hover:border-[#C7A76C]'
            }`}
          >
            <div className="text-sm font-semibold">{tab.title}</div>
            <p className="text-xs text-[var(--text-secondary)] mt-1">{tab.desc}</p>
          </button>
        ))}
      </div>

      {/* System Prompt Inspection */}
      <div className="anvesha-card rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-[#8062D9]" />
            Active System Prompt ({stage.toUpperCase()})
          </h3>
          <span className="text-xs text-[#C7A76C] font-medium">
            Untrusted-Input Isolation + JSON Schema Enforced
          </span>
        </div>
        <pre className="rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-4 text-xs overflow-x-auto whitespace-pre-wrap leading-relaxed">
          {prompts ? prompts[stage] : 'Loading prompt specification...'}
        </pre>
      </div>

      {/* Editable Test Input & Run */}
      <div className="anvesha-card rounded-2xl p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-sm font-semibold">Live Prompt Comparison Input</h3>
          <button
            type="button"
            onClick={runComparison}
            disabled={running}
            className="btn-sweep inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#8062D9] text-white text-xs font-semibold hover:bg-[#7152CE] disabled:opacity-60 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            {running ? 'Executing Dual Prompts...' : 'Run Basic vs Structured Comparison'}
          </button>
        </div>
        <textarea
          rows={7}
          value={sampleInput}
          onChange={(e) => setSampleInput(e.target.value)}
          className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 text-xs font-mono-tabular outline-none focus:border-[#8062D9]"
        />
        {error && (
          <div className="rounded-lg bg-red-500/10 border border-red-400/50 p-3 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}
      </div>

      {/* Side-by-Side Comparison Output */}
      {result && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="anvesha-card rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold">Unstructured Basic Prompt Output</h4>
              <span className="text-xs text-[var(--text-secondary)]">Prose / Unbounded</span>
            </div>
            <p className="text-xs text-[var(--text-secondary)] italic">
              Prompt: "{result.basicPrompt}"
            </p>
            <div className="rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-4 text-xs whitespace-pre-wrap max-h-96 overflow-y-auto leading-relaxed">
              {result.basicOutput}
            </div>
          </div>

          <div className="anvesha-card ai-glow-surface rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold flex items-center gap-1.5 text-[#8062D9] dark:text-[#9A80EE]">
                <Sparkles className="w-4 h-4" />
                ANVESHA Structured Schema Output
              </h4>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {result.validationPassed ? 'Schema Validated' : 'Validation Warning'}
              </span>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">{result.validationNotes}</p>
            <pre className="rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-4 text-xs font-mono-tabular overflow-x-auto max-h-96 overflow-y-auto">
              {JSON.stringify(result.structuredJson, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
