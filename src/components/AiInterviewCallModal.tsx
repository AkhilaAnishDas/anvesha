import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Mail,
  MessageCircle,
  Mic,
  MicOff,
  Phone,
  PhoneCall,
  PhoneOff,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { StoredAnalysisReport } from './SkillAnalysisPage';

interface CallMessage {
  role: 'agent' | 'candidate';
  text: string;
  coachingTip?: string;
}

interface AiInterviewCallModalProps {
  report: StoredAnalysisReport | null;
  open: boolean;
  onClose: () => void;
  onCallCompleted?: (updatedNote: string) => void;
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

export function AiInterviewCallModal({
  report,
  open,
  onClose,
  onCallCompleted
}: AiInterviewCallModalProps) {
  const { user } = useAuth();
  const [phase, setPhase] = useState<'ringing' | 'in_call' | 'selected'>('ringing');
  const [language, setLanguage] = useState<'English' | 'Hindi' | 'Hinglish'>(
    user?.preferredLanguage || 'English'
  );
  const [history, setHistory] = useState<CallMessage[]>([]);
  const [questionNum, setQuestionNum] = useState(1);
  const [answerText, setAnswerText] = useState('');
  const [busy, setBusy] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [muted, setMuted] = useState(false);
  const [listening, setListening] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [selectionDetails, setSelectionDetails] = useState<{
    emailDeliveryMode?: string;
    whatsappUrl?: string;
    selectionSummary?: string;
    evaluationNote?: string;
  } | null>(null);

  const ringIntervalRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const currentAudioRef = useRef<HTMLAudioElement | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const stopRingtone = () => {
    if (ringIntervalRef.current !== null) {
      window.clearInterval(ringIntervalRef.current);
      ringIntervalRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  };

  const stopVoicePlayback = () => {
    if (currentAudioRef.current) {
      currentAudioRef.current.pause();
      currentAudioRef.current = null;
    }
    try {
      window.speechSynthesis?.cancel();
    } catch {
      // Ignore
    }
    setSpeaking(false);
  };

  useEffect(() => {
    if (!open || !report) {
      stopRingtone();
      stopVoicePlayback();
      return;
    }

    setPhase('ringing');
    setHistory([]);
    setQuestionNum(1);
    setAnswerText('');
    setElapsedSec(0);
    setError(null);
    setSelectionDetails(null);

    // Subtle phone ringtone chime via Web Audio API
    const playRingPulse = () => {
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = audioCtxRef.current || new AudioCtx();
        audioCtxRef.current = ctx;
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        const now = ctx.currentTime;
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();
        osc1.type = 'sine';
        osc2.type = 'sine';
        osc1.frequency.setValueAtTime(440, now);
        osc2.frequency.setValueAtTime(480, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(0.04, now + 0.06);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(ctx.destination);
        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 0.8);
        osc2.stop(now + 0.8);
      } catch {
        // AudioContext blocked until user gesture
      }
    };

    playRingPulse();
    ringIntervalRef.current = window.setInterval(playRingPulse, 2400);

    return () => {
      stopRingtone();
      stopVoicePlayback();
      recognitionRef.current?.stop();
    };
  }, [open, report?.id]);

  // Call duration timer while connected
  useEffect(() => {
    if (phase !== 'in_call' && phase !== 'selected') return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [history]);

  if (!open || !report) return null;

  const formatDuration = (sec: number) => {
    const mm = String(Math.floor(sec / 60)).padStart(2, '0');
    const ss = String(sec % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  };

  const playSpokenResponse = async (text: string, audioBase64?: string | null) => {
    if (muted) return;
    stopVoicePlayback();
    setSpeaking(true);

    if (audioBase64) {
      try {
        const audio = new Audio(`data:audio/wav;base64,${audioBase64}`);
        currentAudioRef.current = audio;
        audio.onended = () => setSpeaking(false);
        audio.onerror = () => {
          setSpeaking(false);
          fallbackSpeechSynthesis(text);
        };
        await audio.play();
        return;
      } catch {
        // Fall through to Web Speech synthesis
      }
    }
    fallbackSpeechSynthesis(text);
  };

  const fallbackSpeechSynthesis = (text: string) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = language === 'Hindi' ? 'hi-IN' : 'en-IN';
        utter.onend = () => setSpeaking(false);
        utter.onerror = () => setSpeaking(false);
        window.speechSynthesis.speak(utter);
        return;
      } catch {
        // Ignore
      }
    }
    setSpeaking(false);
  };

  const runInterviewTurn = async (candidateAnswer?: string, currentHist: CallMessage[] = history) => {
    setBusy(true);
    setError(null);
    try {
      const res = await apiRequest<{
        turn: {
          spoken_reply: string;
          stage: string;
          question_number: number;
          coaching_tip: string;
          evaluation_note: string;
          selected: boolean;
        };
        audioBase64: string | null;
      }>('/api/ai/interview-call/turn', {
        method: 'POST',
        body: JSON.stringify({
          candidateName: report.candidateName,
          jobTitle: report.jobTitle,
          matchedSkills: report.matchedRequiredSkills,
          missingSkills: report.missingRequiredSkills,
          matchScore: report.weightedMatchScore,
          language,
          history: currentHist.map((m) => ({ role: m.role, text: m.text })),
          candidateAnswer
        })
      });

      const agentMsg: CallMessage = {
        role: 'agent',
        text: res.turn.spoken_reply,
        coachingTip: res.turn.coaching_tip
      };
      const updatedHist = [...currentHist, agentMsg];
      setHistory(updatedHist);
      setQuestionNum(res.turn.question_number || 1);

      await playSpokenResponse(res.turn.spoken_reply, res.audioBase64);

      if (res.turn.selected || res.turn.stage === 'selected') {
        const comp = await apiRequest<{
          selected: boolean;
          emailDelivery: { deliveryMode: string; id: string } | null;
          whatsapp: { clickToChatUrl: string; messagePreview: string };
          selectionSummary: string;
        }>('/api/ai/interview-call/complete', {
          method: 'POST',
          body: JSON.stringify({
            reportId: report.id,
            candidateName: report.candidateName,
            jobTitle: report.jobTitle,
            matchScore: report.weightedMatchScore,
            phoneNumber: user?.phone,
            email: user?.email,
            evaluationSummary: res.turn.evaluation_note
          })
        });

        setSelectionDetails({
          emailDeliveryMode: comp.emailDelivery?.deliveryMode,
          whatsappUrl: comp.whatsapp.clickToChatUrl,
          selectionSummary: comp.selectionSummary,
          evaluationNote: res.turn.evaluation_note
        });
        setPhase('selected');
        onCallCompleted?.(res.turn.evaluation_note);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Call agent connection error.');
    } finally {
      setBusy(false);
    }
  };

  const handlePickUp = async () => {
    stopRingtone();
    setPhase('in_call');
    await runInterviewTurn(undefined, []);
  };

  const handleSendAnswer = async (textOverride?: string) => {
    const clean = (textOverride ?? answerText).trim();
    if (!clean || busy) return;
    const candMsg: CallMessage = { role: 'candidate', text: clean };
    const nextHist = [...history, candMsg];
    setHistory(nextHist);
    setAnswerText('');
    await runInterviewTurn(clean, nextHist);
  };

  const toggleMicInput = () => {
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
      setError('Browser voice recognition is not supported here—please type or tap a quick reply below.');
      return;
    }

    const rec = new SpeechRec();
    rec.lang = language === 'Hindi' ? 'hi-IN' : 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const spoken = event.results?.[0]?.[0]?.transcript || '';
      if (spoken) {
        setAnswerText((prev) => (prev ? `${prev} ${spoken}` : spoken));
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const handleHangUp = () => {
    stopRingtone();
    stopVoicePlayback();
    recognitionRef.current?.stop();
    onClose();
  };

  const mailtoHref = `mailto:${encodeURIComponent(
    user?.email || 'akhilaanish8764@gmail.com'
  )}?subject=${encodeURIComponent(
    `ANVESHA Screening Passed — ${report.jobTitle}`
  )}&body=${encodeURIComponent(
    selectionDetails?.selectionSummary ||
      `Congratulations ${report.candidateName}! Selected for final human review for ${report.jobTitle}.`
  )}`;

  const cleanPhone = (user?.phone || '').replace(/[^\d+]/g, '');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-3xl overflow-hidden border border-[#C7A76C]/45 bg-[#0C1930] text-[#F5F4EF] shadow-2xl">
        {/* Top Phone Status Bar */}
        <div className="px-6 py-4 bg-[#14223A] border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-medium text-[#E0CFA8]">
            <PhoneCall className="w-4 h-4 text-[#9A80EE]" />
            <span>
              {phase === 'ringing'
                ? 'Incoming AI Screening Call'
                : phase === 'selected'
                ? 'Interview Passed · Shortlisted'
                : `Connected · ${formatDuration(elapsedSec)}`}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as 'English' | 'Hindi' | 'Hinglish')}
              disabled={phase === 'in_call' && busy}
              className="rounded-lg bg-white/10 text-[11px] px-2 py-1 text-[#F5F4EF] outline-none cursor-pointer"
            >
              <option value="English" className="text-[#0C1930]">English</option>
              <option value="Hindi" className="text-[#0C1930]">Hindi</option>
              <option value="Hinglish" className="text-[#0C1930]">Hinglish</option>
            </select>
            <button
              type="button"
              onClick={() => {
                setMuted((m) => !m);
                if (!muted) stopVoicePlayback();
              }}
              aria-label={muted ? 'Unmute call audio' : 'Mute call audio'}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-[#9A80EE]" />}
            </button>
            <button
              type="button"
              onClick={handleHangUp}
              aria-label="Close call window"
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Phase 1: Incoming Ringing Phone Screen */}
        {phase === 'ringing' && (
          <div className="p-8 text-center space-y-6">
            <div className="relative w-28 h-28 mx-auto flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border-2 border-[#9A80EE]/50 animate-ping" />
              <img
                src="/src/assets/images/ziva_avatar_companion_1796368620977.jpg"
                alt="ZIVA AI Caller"
                className="relative w-24 h-24 aspect-square rounded-full object-cover border-2 border-[#C7A76C]"
                referrerPolicy="no-referrer"
              />
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#9A80EE] uppercase tracking-wider">
                Job Match Triggered ({report.weightedMatchScore}% Match)
              </p>
              <h3 className="text-2xl font-bold">ZIVA · ANVESHA Recruiter</h3>
              <p className="text-sm text-[#A6B0C1]">
                Calling {user?.phone || user?.displayName} regarding <strong>{report.jobTitle}</strong>
              </p>
            </div>

            <p className="text-xs text-[#A6B0C1] max-w-sm mx-auto leading-relaxed">
              Pick up this interactive AI screening call. ZIVA will speak with you for 3 quick questions, coach your responses, and confirm selection for human review.
            </p>

            <div className="flex items-center justify-center gap-6 pt-2">
              <button
                type="button"
                onClick={handleHangUp}
                className="flex flex-col items-center gap-1.5 cursor-pointer group"
              >
                <span className="w-14 h-14 rounded-full bg-red-600 group-hover:bg-red-700 flex items-center justify-center shadow-lg transition-colors">
                  <PhoneOff className="w-6 h-6 text-white" />
                </span>
                <span className="text-xs text-[#A6B0C1]">Decline</span>
              </button>

              <button
                type="button"
                onClick={handlePickUp}
                className="flex flex-col items-center gap-1.5 cursor-pointer group"
              >
                <span className="w-16 h-16 rounded-full bg-emerald-500 group-hover:bg-emerald-600 flex items-center justify-center shadow-xl transition-transform group-hover:scale-105">
                  <Phone className="w-7 h-7 text-white" />
                </span>
                <span className="text-xs font-semibold text-emerald-400">Pick Up Call</span>
              </button>
            </div>
          </div>
        )}

        {/* Phase 2: Live Connected Voice Call */}
        {phase === 'in_call' && (
          <div className="p-5 space-y-4">
            <div className="flex items-center justify-between rounded-2xl bg-[#14223A] p-3.5 border border-white/10">
              <div className="flex items-center gap-3">
                <img
                  src="/src/assets/images/ziva_avatar_companion_1796368620977.jpg"
                  alt="ZIVA"
                  className="w-11 h-11 aspect-square rounded-full object-cover border border-[#9A80EE]"
                  referrerPolicy="no-referrer"
                />
                <div>
                  <div className="text-sm font-bold flex items-center gap-1.5">
                    <span>ZIVA Screening Call</span>
                    {speaking && <Sparkles className="w-3.5 h-3.5 text-[#9A80EE]" />}
                  </div>
                  <p className="text-[11px] text-[#A6B0C1]">
                    {busy
                      ? 'ZIVA is preparing next question...'
                      : speaking
                      ? 'Speaking live audio...'
                      : `Question ${questionNum} of 3 · ${report.jobTitle}`}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleHangUp}
                aria-label="End call"
                className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <PhoneOff className="w-3.5 h-3.5" />
                End
              </button>
            </div>

            {error && (
              <div className="rounded-xl bg-red-500/20 border border-red-400/50 px-3 py-2 text-xs text-red-200">
                {error}
              </div>
            )}

            <div
              ref={scrollRef}
              className="h-60 overflow-y-auto space-y-3 rounded-2xl bg-[#0B1426] p-3.5 border border-white/10"
            >
              {history.map((item, idx) => (
                <div
                  key={idx}
                  className={`flex flex-col ${item.role === 'candidate' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      item.role === 'candidate'
                        ? 'bg-[#C7A76C] text-[#0C1930] font-medium'
                        : 'bg-[#1A2C4A] text-[#F5F4EF] border border-[#9A80EE]/35'
                    }`}
                  >
                    {item.text}
                  </div>
                  {item.coachingTip && (
                    <span className="mt-1 text-[10px] text-[#E0CFA8]">
                      Tip: {item.coachingTip}
                    </span>
                  )}
                </div>
              ))}
              {busy && (
                <div className="text-xs text-[#9A80EE] font-medium">ZIVA is listening & evaluating...</div>
              )}
            </div>

            {/* Voice or Typed Reply Box */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleMicInput}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold cursor-pointer shrink-0 ${
                    listening
                      ? 'bg-red-500 text-white'
                      : 'bg-[#8062D9] hover:bg-[#7152CE] text-white'
                  }`}
                >
                  {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  {listening ? 'Stop Mic' : 'Speak Answer'}
                </button>
                <input
                  type="text"
                  value={answerText}
                  onChange={(e) => setAnswerText(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendAnswer()}
                  placeholder="Speak or type your interview answer..."
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#14223A] border border-white/15 text-xs text-[#F5F4EF] placeholder-[#A6B0C1] outline-none focus:border-[#C7A76C]"
                />
                <button
                  type="button"
                  onClick={() => handleSendAnswer()}
                  disabled={busy || !answerText.trim()}
                  className="p-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white disabled:opacity-50 cursor-pointer shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  handleSendAnswer(
                    `In my projects I applied ${
                      report.matchedRequiredSkills.slice(0, 2).join(' and ') || 'core problem solving'
                    } to deliver reliable results, and I am actively building ${
                      report.missingRequiredSkills[0] || 'advanced system skills'
                    } with hands-on practice.`
                  )
                }
                className="text-[11px] text-[#E0CFA8] hover:underline cursor-pointer"
              >
                Use sample strong answer to test next step →
              </button>
            </div>
          </div>
        )}

        {/* Phase 3: Selected / Shortlisted Outcome */}
        {phase === 'selected' && (
          <div className="p-6 space-y-5">
            <div className="rounded-2xl bg-emerald-500/15 border border-emerald-400/40 p-5 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
              <p className="text-xs font-semibold text-emerald-300 uppercase tracking-wider">
                Interview Passed · Selected for Final Round
              </p>
              <h3 className="text-xl font-bold">
                Congratulations, {report.candidateName}!
              </h3>
              <p className="text-xs text-[#E5E7EB] leading-relaxed">
                {history[history.length - 1]?.text || selectionDetails?.evaluationNote}
              </p>
            </div>

            {/* Real Connected Contact Channels */}
            <div className="rounded-2xl bg-[#14223A] border border-white/10 p-4 space-y-3 text-xs">
              <div className="font-semibold text-[#C7A76C]">
                Your Selection Notifications & Contact Actions
              </div>
              <p className="text-[#A6B0C1]">
                Email notification status:{' '}
                <strong className="text-[#F5F4EF]">
                  {selectionDetails?.emailDeliveryMode === 'sandbox_preview'
                    ? `Recorded in your ANVESHA Outbox (${user?.email})`
                    : selectionDetails?.emailDeliveryMode
                    ? `Dispatched to ${user?.email}`
                    : 'Ready'}
                </strong>
              </p>

              <div className="flex flex-wrap gap-2">
                {selectionDetails?.whatsappUrl && (
                  <a
                    href={selectionDetails.whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    Send / Open WhatsApp
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                <a
                  href={mailtoHref}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#C7A76C] text-[#0C1930] font-semibold"
                >
                  <Mail className="w-3.5 h-3.5" />
                  Open Email App
                </a>
                {cleanPhone && (
                  <a
                    href={`tel:${cleanPhone}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-white/20 text-[#F5F4EF] font-semibold hover:bg-white/10"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    Call {cleanPhone}
                  </a>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] text-[#A6B0C1]">
                Screening outcome logged in your report for human recruiter sign-off.
              </p>
              <button
                type="button"
                onClick={handleHangUp}
                className="px-5 py-2.5 rounded-xl bg-[#8062D9] hover:bg-[#7152CE] text-white text-xs font-semibold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
