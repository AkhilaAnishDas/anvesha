import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  FileText,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
  Upload,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import { apiRequest, getAuthToken } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { StoredAnalysisReport } from './SkillAnalysisPage';

interface ZivaMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  isClientOnly?: boolean;
}

interface ZivaWidgetProps {
  open: boolean;
  onToggle: (next: boolean) => void;
  latestReport?: StoredAnalysisReport | null;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const WELCOME_BY_LANG: Record<'English' | 'Hindi' | 'Hinglish', string> = {
  English:
    "Namaste! I'm ZIVA, your ANVESHA Career Companion. Ask me about job skills, resume improvements, skill-gap reports, or interview preparation.",
  Hindi:
    'नमस्ते! मैं ZIVA हूँ, आपकी ANVESHA करियर साथी। आप मुझसे जॉब स्किल्स, रेज़्यूमे सुधार, स्किल-गैप रिपोर्ट या इंटरव्यू तैयारी के बारे में पूछ सकते हैं।',
  Hinglish:
    "Namaste! Main ZIVA hoon, aapki ANVESHA Career Companion. Job skills, resume feedback, skill-gap report ya interview prep ke baare mein kuch bhi poochiye!"
};

const STARTER_PROMPTS_BY_LANG: Record<'English' | 'Hindi' | 'Hinglish', string[]> = {
  English: [
    'What skills are in demand for Data Analysts in India?',
    'How can I explain my skill gaps honestly in an interview?',
    'Suggest a practical SQL & Power BI project for freshers'
  ],
  Hindi: [
    'भारत में Data Analyst के लिए कौन-सी स्किल्स सबसे ज्यादा जरूरी हैं?',
    'इंटरव्यू में अपने स्किल-गैप को ईमानदारी से कैसे समझाएँ?',
    'फ्रेशर्स के लिए एक अच्छा SQL और Power BI प्रोजेक्ट बताइए'
  ],
  Hinglish: [
    'India mein Data Analyst roles ke liye top skills kaunsi hain?',
    'Interview mein apna skill gap honestly kaise explain karein?',
    'Freshers ke liye ek practical SQL & Power BI project idea batao'
  ]
};

function renderFormattedInline(line: string): React.ReactNode[] {
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[var(--text-primary)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function ZivaFormattedMessage({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5 break-words">
      {lines.map((rawLine, i) => {
        const trimmed = rawLine.trim();
        if (!trimmed) {
          return <div key={i} className="h-1" />;
        }
        const headingClean = trimmed.replace(/^#{1,4}\s+/, '');
        if (trimmed !== headingClean) {
          return (
            <p key={i} className="font-semibold text-[var(--text-primary)] pt-1">
              {renderFormattedInline(headingClean)}
            </p>
          );
        }
        if (/^[-*•]\s+/.test(trimmed)) {
          return (
            <div key={i} className="flex items-start gap-2 pl-0.5">
              <span className="text-[#8062D9] dark:text-[#9A80EE] font-bold leading-relaxed">•</span>
              <span className="flex-1">{renderFormattedInline(trimmed.replace(/^[-*•]\s+/, ''))}</span>
            </div>
          );
        }
        const numMatch = trimmed.match(/^(\d+\.)\s+(.*)$/);
        if (numMatch) {
          return (
            <div key={i} className="flex items-start gap-2 pl-0.5">
              <span className="font-mono-tabular font-semibold text-[#C7A76C] shrink-0">
                {numMatch[1]}
              </span>
              <span className="flex-1">{renderFormattedInline(numMatch[2])}</span>
            </div>
          );
        }
        return <p key={i}>{renderFormattedInline(trimmed)}</p>;
      })}
    </div>
  );
}

export function ZivaWidget({ open, onToggle, latestReport }: ZivaWidgetProps) {
  const { user, candidateProfile, recruiterProfile } = useAuth();
  const [language, setLanguage] = useState<'English' | 'Hindi' | 'Hinglish'>(
    user?.preferredLanguage || 'English'
  );
  const [messages, setMessages] = useState<ZivaMessage[]>([
    {
      id: 'ziva-welcome',
      role: 'model',
      text: WELCOME_BY_LANG[user?.preferredLanguage || 'English'],
      isClientOnly: true
    }
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceReplyEnabled, setVoiceReplyEnabled] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  useEffect(() => {
    if (user?.preferredLanguage) {
      setLanguage(user.preferredLanguage);
    }
  }, [user?.preferredLanguage]);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, sending, uploadingDoc]);

  useEffect(() => {
    if (open) {
      window.setTimeout(() => inputRef.current?.focus(), 120);
    }
  }, [open]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
        window.speechSynthesis?.cancel();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  const speakText = (text: string) => {
    if (!voiceReplyEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const plain = text.replace(/\*\*/g, '').replace(/^#+\s*/gm, '');
      const utter = new SpeechSynthesisUtterance(plain.slice(0, 600));
      utter.lang = language === 'Hindi' ? 'hi-IN' : 'en-IN';
      window.speechSynthesis.speak(utter);
    } catch {
      // Unsupported voice engine
    }
  };

  const sendMessage = async (customText?: string) => {
    const query = (customText ?? input).trim();
    if (!query || sending) return;

    // Build strict prior history BEFORE adding the active user message
    const priorHistory = messages
      .filter((m) => !m.isClientOnly)
      .slice(-10)
      .map((m) => ({ role: m.role, text: m.text }));

    const userMsg: ZivaMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: query
    };
    setMessages((prev) => [...prev, userMsg]);
    if (!customText) setInput('');
    setSending(true);

    try {
      const userContext = user
        ? {
            displayName: user.displayName,
            accountType: user.accountType,
            city: user.city,
            skills: candidateProfile?.skills || [],
            careerStage: candidateProfile?.careerStage,
            experienceYears: candidateProfile?.experienceYears,
            preferredRoles: candidateProfile?.preferredRoles || [],
            companyName: recruiterProfile?.companyName,
            latestReport: latestReport
              ? {
                  jobTitle: latestReport.jobTitle,
                  weightedMatchScore: latestReport.weightedMatchScore,
                  matchedRequiredSkills: latestReport.matchedRequiredSkills,
                  missingRequiredSkills: latestReport.missingRequiredSkills
                }
              : undefined
          }
        : undefined;

      const res = await apiRequest<{ reply: string }>('/api/ai/ziva-chat', {
        method: 'POST',
        body: JSON.stringify({
          message: query,
          language,
          history: priorHistory,
          userContext
        })
      });

      const replyText = (res.reply || '').trim() || 'I am ready to help—could you share a bit more detail?';
      const modelMsg: ZivaMessage = {
        id: `m-${Date.now()}`,
        role: 'model',
        text: replyText
      };
      setMessages((prev) => [...prev, modelMsg]);
      speakText(replyText);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'model',
          text:
            err instanceof Error
              ? `I hit a temporary connection issue: ${err.message}. Please try sending that again.`
              : 'Sorry, something went wrong while replying. Please try again.',
          isClientOnly: true
        }
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleResumeSnippetUpload = async (file: File) => {
    if (uploadingDoc || sending) return;
    if (file.size > 8 * 1024 * 1024) {
      setMessages((prev) => [
        ...prev,
        {
          id: `info-${Date.now()}`,
          role: 'model',
          text: `"${file.name}" exceeds the 8 MB upload limit. Please upload a smaller file.`,
          isClientOnly: true
        }
      ]);
      return;
    }

    setUploadingDoc(true);
    try {
      if (getAuthToken()) {
        const form = new FormData();
        form.append('file', file);
        const extracted = await apiRequest<{ text: string; fileName: string }>('/api/files/extract', {
          method: 'POST',
          body: form
        });
        setUploadingDoc(false);
        await sendMessage(
          `Please review my uploaded resume (${extracted.fileName}) and highlight strengths plus top 3 skills to build next:\n\n${extracted.text.slice(0, 4500)}`
        );
      } else if (/\.txt$/i.test(file.name)) {
        const txt = (await file.text()).trim();
        setUploadingDoc(false);
        if (!txt) {
          throw new Error(`"${file.name}" appears to be empty.`);
        }
        await sendMessage(
          `Please review my resume text and suggest key skill priorities:\n\n${txt.slice(0, 4500)}`
        );
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `info-${Date.now()}`,
            role: 'model',
            text: 'Sign in to upload PDF, DOCX, or image resumes directly in ZIVA chat—or upload a .txt file / paste your resume text right here.',
            isClientOnly: true
          }
        ]);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'model',
          text: err instanceof Error ? err.message : 'Could not read that file.',
          isClientOnly: true
        }
      ]);
    } finally {
      setUploadingDoc(false);
    }
  };

  const toggleMic = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      setMessages((prev) => [
        ...prev,
        {
          id: `mic-${Date.now()}`,
          role: 'model',
          text: 'Voice input is not supported in this browser. Please type your question below.',
          isClientOnly: true
        }
      ]);
      return;
    }

    const rec = new SpeechRec();
    rec.lang = language === 'Hindi' ? 'hi-IN' : 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const copyMessage = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleLanguageChange = (nextLang: 'English' | 'Hindi' | 'Hinglish') => {
    setLanguage(nextLang);
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].isClientOnly) {
        return [{ ...prev[0], text: WELCOME_BY_LANG[nextLang] }];
      }
      return prev;
    });
  };

  const starterPrompts = [
    ...(latestReport
      ? [
          `Explain my ${latestReport.weightedMatchScore}% match for ${latestReport.jobTitle} and top priority gaps`,
          `Give me 3 mock interview questions for ${latestReport.jobTitle}`
        ]
      : []),
    ...STARTER_PROMPTS_BY_LANG[language]
  ].slice(0, 4);

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end">
      {open && (
        <div
          aria-label="ZIVA AI Career Companion"
          className="mb-3 w-[385px] max-w-[calc(100vw-2rem)] h-[545px] max-h-[calc(100vh-6rem)] rounded-2xl border border-[#8062D9]/45 bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl ai-glow-surface flex flex-col overflow-hidden"
        >
          {/* ZIVA Header */}
          <div className="bg-[#0C1930] text-[#F5F4EF] px-4 py-3 flex items-center justify-between gap-2 border-b border-[#9A80EE]/30">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/src/assets/images/ziva_avatar_companion_1796368620977.jpg"
                alt="ZIVA AI Companion"
                className="w-9 h-9 aspect-square rounded-full object-cover border border-[#9A80EE]"
                referrerPolicy="no-referrer"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-sm font-bold">
                  <span>ZIVA</span>
                  <Sparkles className="w-3.5 h-3.5 text-[#9A80EE]" />
                </div>
                <p className="text-[11px] text-[#A6B0C1] truncate">
                  ANVESHA Career Companion
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <select
                value={language}
                onChange={(e) =>
                  handleLanguageChange(e.target.value as 'English' | 'Hindi' | 'Hinglish')
                }
                aria-label="ZIVA language"
                className="rounded-lg bg-white/10 text-[11px] text-[#F5F4EF] px-2 py-1 outline-none cursor-pointer"
              >
                <option value="English" className="text-[#0C1930]">
                  English
                </option>
                <option value="Hindi" className="text-[#0C1930]">
                  Hindi
                </option>
                <option value="Hinglish" className="text-[#0C1930]">
                  Hinglish
                </option>
              </select>
              <button
                type="button"
                onClick={() => {
                  const next = !voiceReplyEnabled;
                  setVoiceReplyEnabled(next);
                  if (!next) {
                    window.speechSynthesis?.cancel();
                  }
                }}
                aria-label="Toggle voice response"
                title={voiceReplyEnabled ? 'Mute voice reply' : 'Read replies aloud'}
                className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                {voiceReplyEnabled ? (
                  <Volume2 className="w-3.5 h-3.5 text-[#9A80EE]" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5 text-[#A6B0C1]" />
                )}
              </button>
              <button
                type="button"
                onClick={() =>
                  setMessages([
                    {
                      id: 'ziva-reset',
                      role: 'model',
                      text: WELCOME_BY_LANG[language],
                      isClientOnly: true
                    }
                  ])
                }
                aria-label="Reset ZIVA conversation"
                title="New conversation"
                className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#A6B0C1]" />
              </button>
              <button
                type="button"
                onClick={() => onToggle(false)}
                aria-label="Minimize ZIVA"
                className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[var(--bg-canvas)]">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[#0C1930] text-[#FAF8F2] dark:bg-[#C7A76C] dark:text-[#0C1930] whitespace-pre-wrap'
                      : 'bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)]'
                  }`}
                >
                  {m.role === 'user' ? m.text : <ZivaFormattedMessage text={m.text} />}
                </div>
                {m.role === 'model' && !m.isClientOnly && (
                  <button
                    type="button"
                    onClick={() => copyMessage(m.id, m.text)}
                    className="mt-1 inline-flex items-center gap-1 text-[10px] text-[var(--text-secondary)] hover:text-[#8062D9] cursor-pointer"
                  >
                    {copiedId === m.id ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-500" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        Copy
                      </>
                    )}
                  </button>
                )}
              </div>
            ))}

            {uploadingDoc && (
              <div className="inline-flex items-center gap-2 rounded-xl border border-[#8062D9]/35 bg-[var(--bg-surface)] px-3 py-2 text-xs text-[#8062D9] dark:text-[#9A80EE]">
                <FileText className="w-3.5 h-3.5" />
                <span>Extracting text from your document...</span>
              </div>
            )}

            {sending && (
              <div className="inline-flex items-center gap-2 rounded-xl border border-[#8062D9]/30 bg-[var(--bg-surface)] px-3 py-2 text-xs text-[#8062D9] dark:text-[#9A80EE]">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>ZIVA is preparing guidance...</span>
              </div>
            )}

            {messages.length <= 2 && !sending && (
              <div className="pt-1 space-y-1.5">
                <p className="text-[11px] font-medium text-[var(--text-secondary)]">
                  Quick prompts:
                </p>
                {starterPrompts.map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => sendMessage(sp)}
                    className="w-full text-left px-3 py-2 rounded-xl border border-[#8062D9]/30 bg-[#8062D9]/8 text-[11px] hover:border-[#8062D9] transition-colors cursor-pointer"
                  >
                    {sp}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Input Bar */}
          <div className="p-2.5 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center gap-1.5">
            <label
              title="Upload resume (PDF, DOCX, TXT, PNG/JPG) into ZIVA chat"
              className={`p-2 rounded-xl border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[#8062D9] cursor-pointer shrink-0 ${
                uploadingDoc ? 'opacity-50 pointer-events-none' : ''
              }`}
            >
              <Upload className="w-4 h-4" />
              <input
                type="file"
                accept=".pdf,.docx,.txt,.png,.jpg,.jpeg,.webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) handleResumeSnippetUpload(f);
                }}
              />
            </label>
            <button
              type="button"
              onClick={toggleMic}
              aria-label="Voice input"
              className={`p-2 rounded-xl border border-[var(--border-hairline)] cursor-pointer shrink-0 ${
                listening ? 'bg-red-500/15 text-red-500 border-red-400' : 'text-[var(--text-secondary)]'
              }`}
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              placeholder={`Message ZIVA (${language})...`}
              className="flex-1 px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs outline-none focus:border-[#8062D9]"
            />
            <button
              type="button"
              onClick={() => sendMessage()}
              disabled={sending || uploadingDoc || !input.trim()}
              aria-label="Send message to ZIVA"
              className="p-2 rounded-xl bg-[#8062D9] text-white hover:bg-[#7152CE] disabled:opacity-50 cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Floating Toggle Button */}
      <button
        type="button"
        onClick={() => onToggle(!open)}
        aria-label={open ? 'Close ZIVA Assistant' : 'Ask ZIVA AI Assistant'}
        className="btn-sweep inline-flex items-center gap-2.5 pl-3 pr-4 py-2.5 rounded-full bg-[#8062D9] text-white shadow-xl hover:bg-[#7152CE] transition-all cursor-pointer ai-glow-surface"
      >
        <img
          src="/src/assets/images/ziva_avatar_companion_1796368620977.jpg"
          alt="ZIVA"
          className="w-7 h-7 aspect-square rounded-full object-cover border border-white/60"
          referrerPolicy="no-referrer"
        />
        <span className="text-xs font-bold tracking-wide">
          {open ? 'Hide ZIVA' : 'Ask ZIVA'}
        </span>
        <MessageSquare className="w-3.5 h-3.5 opacity-85" />
      </button>
    </div>
  );
}
