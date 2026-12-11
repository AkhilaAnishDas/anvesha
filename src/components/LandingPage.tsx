import React, { useState } from 'react';
import {
  ArrowRight,
  BrainCircuit,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  Compass,
  FileSpreadsheet,
  Layers,
  MessageSquare,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Users
} from 'lucide-react';
import { motion } from 'motion/react';
import { AnveshaLogo } from './AnveshaLogo';
import { AutoMotionMedia } from './AutoMotionMedia';
import { Footer } from './Footer';
import { useTheme } from '../context/ThemeContext';

interface LandingPageProps {
  onOpenAuth: (mode: 'signin' | 'signup') => void;
  onOpenZiva: () => void;
  onNavigateSupport: () => void;
}

export function LandingPage({ onOpenAuth, onOpenZiva, onNavigateSupport }: LandingPageProps) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const homepageFaqs = [
    {
      q: 'How does ANVESHA analyse a Job Description and Candidate Resume?',
      a: 'ANVESHA runs a 4-stage AI workflow: Agent 1 extracts required vs preferred job skills, Agent 2 verifies candidate skills strictly from submitted resume evidence without hallucination, and Agents 3 & 4 compute exact, semantic, and partial skill-gap comparisons with a human-review PDF report.'
    },
    {
      q: 'Are the jobs listed on ANVESHA real-world openings?',
      a: 'Yes. ANVESHA searches live web sources across Naukri, LinkedIn Jobs, Indeed India, Unstop, and official company career portals, plus active roles posted by verified recruiters—complete with interactive Google Maps location previews and direct official portal links.'
    },
    {
      q: 'Does ANVESHA automatically reject candidates?',
      a: 'Never. Following Case Study 49 Responsible AI principles, ANVESHA acts strictly as decision support for human review. Missing a skill on a resume indicates missing documentation rather than proof of inability.'
    },
    {
      q: 'Who is ZIVA and how can ZIVA help me?',
      a: 'ZIVA is ANVESHA’s floating AI Career Companion fluent in English, Hindi, and Hinglish. You can ask ZIVA to explain skill-gap reports, suggest realistic Indian career paths, generate upskilling roadmaps, or practise interactive voice screening calls.'
    },
    {
      q: 'What sign-in options and security controls are supported?',
      a: 'You can sign in or create an account with real or sandbox test Email + 6-digit OTP verification, Google, Apple, or GitHub OAuth, and hardware-backed Fingerprint / Face ID WebAuthn passkeys.'
    },
    {
      q: 'How are downloaded skill-gap PDF reports formatted?',
      a: 'Every exported PDF report includes the transparent weighted scoring formula, verified evidence snippets, missing skill roadmaps, and Responsible AI disclaimers, downloaded cleanly as sequential files like 01-NAMEOFCANDIDATE-JOBDESCRIPTION.pdf.'
    }
  ];

  const steps = [
    {
      num: '01',
      title: 'Discover',
      desc: 'Enter a job description or upload candidate resumes in PDF, DOCX, TXT, or scanned formats.'
    },
    {
      num: '02',
      title: 'Analyse',
      desc: 'Multi-stage Gemini AI agents extract structured requirements and verified resume evidence.'
    },
    {
      num: '03',
      title: 'Compare',
      desc: 'Identify matched skills, semantic equivalents, skill gaps, and experience differences transparently.'
    },
    {
      num: '04',
      title: 'Grow',
      desc: 'Export audit-ready PDF reports for human review and get guided learning roadmaps from ZIVA.'
    }
  ];

  const pipelineStrip = [
    { index: 'Stage 01', label: 'JD Requirement Extraction', detail: 'Mandatory vs preferred skills' },
    { index: 'Stage 02', label: 'Evidence Verification', detail: 'Zero-hallucination resume parsing' },
    { index: 'Stage 03', label: 'Semantic Skill Matching', detail: 'Exact, semantic & partial gaps' },
    { index: 'Stage 04', label: 'Human-First Reporting', detail: 'Transparent weights & PDF audit' }
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Sticky Top Bar (Strict 3-Zone Single-Row Contract) */}
      <header className="sticky top-0 z-40 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/92 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a href="#top" className="group whitespace-nowrap shrink-0">
            <AnveshaLogo />
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[var(--text-secondary)]">
            <a href="#how-it-works" className="hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#features" className="hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0">
              Capabilities
            </a>
            <a href="#ziva-section" className="hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0">
              Meet ZIVA
            </a>
            <a href="#for-recruiters" className="hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0">
              For Recruiters
            </a>
            <a href="#ecosystem" className="hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0">
              India Ecosystem
            </a>
            <a href="#faq" className="hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle Light or Dark Theme"
              className="p-2 rounded-lg border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--brand-gold)] transition-colors cursor-pointer"
            >
              {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('signin')}
              className="hidden sm:inline-flex px-3.5 py-2 text-sm font-medium text-[var(--text-primary)] hover:text-[#8062D9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('signup')}
              className="btn-sweep px-4 py-2 text-sm font-semibold rounded-lg bg-[#0C1930] dark:bg-[#C7A76C] text-[#FAF8F2] dark:text-[#0C1930] hover:opacity-95 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              Get Started
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Section A: Editorial Hero with Autoplaying 16:9 Visual Reel */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14 lg:pt-16 lg:pb-20 space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-6 space-y-6"
            >
              <p className="text-xs font-medium tracking-wide text-[#8062D9] dark:text-[#9A80EE]">
                Case Study 49 · Multi-Stage AI Skill Intelligence · Powered by ZIVA
              </p>
              <h1
                className="font-bold tracking-tight text-[var(--text-primary)] leading-[1.1]"
                style={{ fontSize: 'clamp(2.25rem, 3.8vw, 3.6rem)', textWrap: 'balance' }}
              >
                Your Skills Deserve the Right Opportunities.
              </h1>
              <p className="text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed max-w-xl">
                Discover your strengths, diagnose missing requirements across PDF or DOCX resumes, and connect talent with meaningful roles through transparent, human-reviewed AI analysis.
              </p>
              <div className="flex flex-wrap items-center gap-3.5 pt-1">
                <button
                  type="button"
                  onClick={() => onOpenAuth('signup')}
                  className="btn-sweep inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#0C1930] dark:bg-[#C7A76C] text-[#FAF8F2] dark:text-[#0C1930] font-semibold text-sm shadow-sm hover:opacity-95 transition-all whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Explore My Potential
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('signup')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold text-sm hover:border-[#C7A76C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  I'm Hiring
                </button>
              </div>
              <p className="text-xs text-[var(--text-secondary)] pt-1">
                Built for India's talent ecosystem · English, Hindi & Hinglish · Human review in control
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.08 }}
              className="lg:col-span-6"
            >
              <AutoMotionMedia
                posterSrc="/src/assets/images/hero_workspace_india_1796368621085.jpg"
                alt="Indian software engineers and talent analysts collaborating in a modern Bengaluru workspace"
                aspectClass="aspect-video"
                focalPosition="object-center"
                overlayCaption="ANVESHA brings job descriptions, candidate resumes, and multi-stage AI skill-gap intelligence into one clear workspace."
              />
            </motion.div>
          </div>

          {/* 4-Column Architectural Pipeline Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px rounded-2xl overflow-hidden border border-[var(--border-hairline)] bg-[var(--border-hairline)]">
            {pipelineStrip.map((item) => (
              <div key={item.index} className="bg-[var(--bg-surface)] px-5 py-4 space-y-1">
                <p className="text-xs font-mono-tabular font-semibold text-[#C7A76C]">{item.index}</p>
                <p className="text-sm font-semibold text-[var(--text-primary)]">{item.label}</p>
                <p className="text-xs text-[var(--text-secondary)]">{item.detail}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Section B: How ANVESHA Works */}
        <section id="how-it-works" className="border-y border-[var(--border-hairline)] bg-[var(--bg-elevated)]/55 py-16 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-10">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">How ANVESHA Works</h2>
              <p className="mt-2 text-[var(--text-secondary)]">
                Four connected AI processing stages designed for transparency, accuracy, and human oversight.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {steps.map((step) => (
                <div key={step.num} className="anvesha-card anvesha-card-interactive rounded-xl p-6 space-y-3">
                  <span className="font-mono-tabular text-sm font-semibold text-[#C7A76C]">{step.num}.</span>
                  <h3 className="text-lg font-semibold">{step.title}</h3>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Section C: Asymmetric Core Capabilities Bento Grid */}
        <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
          <div className="max-w-2xl mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Core Capabilities</h2>
            <p className="mt-2 text-[var(--text-secondary)]">
              Built to solve Case Study 49 with real document parsing, prompt engineering, and structured skill comparison.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 anvesha-card anvesha-card-interactive rounded-2xl p-7 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-lg bg-[var(--bg-elevated)] flex items-center justify-center">
                  <FileSpreadsheet className="w-5 h-5 text-[#C7A76C]" />
                </div>
                <h3 className="text-xl font-bold">Evidence-Backed Resume & JD Extraction</h3>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-2xl">
                  Upload PDF, DOCX, TXT, or scanned resume images alongside any job description. ANVESHA separates mandatory from preferred criteria and attaches verbatim resume evidence to every extracted technical and soft skill.
                </p>
              </div>
              <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-[var(--text-secondary)]">
                <span>PDF & Image OCR</span>
                <span aria-hidden="true">·</span>
                <span>DOCX Parser</span>
                <span aria-hidden="true">·</span>
                <span>Zero Skill Hallucination</span>
              </div>
            </div>

            <div className="anvesha-card ai-glow-surface anvesha-card-interactive rounded-2xl p-7 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-lg bg-[#8062D9]/15 flex items-center justify-center">
                  <BrainCircuit className="w-5 h-5 text-[#8062D9] dark:text-[#9A80EE]" />
                </div>
                <h3 className="text-lg font-bold">ZIVA Career Companion</h3>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  Conversational mentor fluent in English, Hindi, and Hinglish for skill-gap coaching, resume refinement, and interview readiness.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenZiva}
                className="text-xs font-semibold text-[#8062D9] dark:text-[#9A80EE] hover:underline self-start cursor-pointer"
              >
                Open ZIVA Assistant →
              </button>
            </div>

            <div className="anvesha-card anvesha-card-interactive rounded-2xl p-6 space-y-3">
              <div className="w-10 h-10 rounded-lg bg-[var(--bg-elevated)] flex items-center justify-center">
                <Layers className="w-5 h-5 text-[#C7A76C]" />
              </div>
              <h3 className="text-lg font-semibold">Semantic Skill Matching</h3>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                Recognises exact matches and verified semantic equivalents like NLP and Natural Language Processing without conflating distinct tools.
              </p>
            </div>

            <div className="anvesha-card anvesha-card-interactive rounded-2xl p-6 space-y-3">
              <div className="w-10 h-10 rounded-lg bg-[var(--bg-elevated)] flex items-center justify-center">
                <Compass className="w-5 h-5 text-[#C7A76C]" />
              </div>
              <h3 className="text-lg font-semibold">Constructive Skill-Gap Roadmaps</h3>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                Separates missing resume evidence from lack of ability and generates prioritised project ideas to close gaps quickly.
              </p>
            </div>

            <div className="anvesha-card anvesha-card-interactive rounded-2xl p-6 space-y-3">
              <div className="w-10 h-10 rounded-lg bg-[var(--bg-elevated)] flex items-center justify-center">
                <ShieldCheck className="w-5 h-5 text-[#C7A76C]" />
              </div>
              <h3 className="text-lg font-semibold">Audit-Ready PDF & Call Screening</h3>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                Export executive PDF/JSON skill-gap reports with transparent scoring formulas, WhatsApp & email alerts, and interactive AI screening calls.
              </p>
            </div>
          </div>
        </section>

        {/* Section D: ZIVA Introduction */}
        <section id="ziva-section" className="border-y border-[var(--border-hairline)] bg-[#0C1930] text-[#F5F4EF] py-16 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5 flex justify-center">
              <div className="w-64 h-64 sm:w-80 sm:h-80 aspect-square rounded-2xl overflow-hidden border border-[#9A80EE]/40 ai-glow-surface bg-[#14243B]">
                <img
                  src="/src/assets/images/ziva_avatar_companion_1796368620977.jpg"
                  alt="ZIVA — ANVESHA AI Career Companion"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>
            <div className="lg:col-span-7 space-y-5">
              <p className="text-xs font-medium text-[#9A80EE]">Personal AI Career Companion</p>
              <h2 className="text-2xl sm:text-4xl font-bold tracking-tight" style={{ textWrap: 'balance' }}>
                Meet ZIVA — Your Intelligent Career Companion.
              </h2>
              <p className="text-base text-[#A6B0C1] leading-relaxed max-w-2xl">
                Whether you are discovering your first career path, improving missing technical skills, or preparing for interviews, ZIVA explains job requirements and skill gaps clearly in English, Hindi, or Hinglish.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={onOpenZiva}
                  className="btn-sweep inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#8062D9] text-white font-semibold text-sm hover:bg-[#7152CE] transition-colors cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4" />
                  Ask ZIVA Now
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('signup')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[#C7A76C]/45 text-[#E0CFA8] font-semibold text-sm hover:bg-white/5 transition-colors cursor-pointer"
                >
                  Create Your Profile
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Section E & F: For Job Seekers & For Recruiters */}
        <section id="for-recruiters" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20 space-y-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-4">
              <p className="text-xs font-medium text-[#C7A76C]">For Job Seekers & Students</p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Understand your strengths and build a structured skill roadmap.
              </h2>
              <ul className="space-y-2.5 text-sm text-[var(--text-secondary)]">
                {[
                  'Upload PDF, DOCX, or TXT resumes for evidence-backed skill extraction',
                  'See exact matched skills and priority learning areas for target roles',
                  'Correct AI extractions before saving your personalised career profile',
                  'Prepare for interviews and explore curated opportunities across India'
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#8062D9] mt-0.5 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="lg:col-span-6">
              <div className="aspect-[4/3] w-full rounded-2xl overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
                <img
                  src="/src/assets/images/candidate_learning_journey_1796368623660.jpg"
                  alt="Indian computer science student working on Python and data analytics projects"
                  className="w-full h-full object-cover object-center transition-transform duration-500 hover:scale-[1.03]"
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 order-2 lg:order-1">
              <div className="aspect-[4/3] w-full rounded-2xl overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
                <img
                  src="/src/assets/images/recruiter_intelligence_studio_1796368622966.jpg"
                  alt="Indian talent acquisition leader reviewing candidate skill analysis"
                  className="w-full h-full object-cover object-top transition-transform duration-500 hover:scale-[1.03]"
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>
            <div className="lg:col-span-6 order-1 lg:order-2 space-y-4">
              <p className="text-xs font-medium text-[#8062D9]">For Recruiters & HR Teams</p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Compare candidates transparently with human review in control.
              </h2>
              <ul className="space-y-2.5 text-sm text-[var(--text-secondary)]">
                {[
                  'Extract mandatory vs preferred requirements from any Job Description',
                  'Compare multiple candidate resumes side-by-side with evidence snippets',
                  'Export branded PDF and JSON skill-gap reports with audit trails',
                  'Built-in Responsible AI safeguards—never auto-rejects applicants'
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#C7A76C] mt-0.5 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Section G: Indian Opportunity Ecosystem */}
        <section id="ecosystem" className="border-y border-[var(--border-hairline)] bg-[var(--bg-elevated)]/55 py-16 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Built for India's Diverse Talent Ecosystem
              </h2>
              <p className="mt-2 text-[var(--text-secondary)]">
                Supporting students, fresh graduates, experienced professionals, career switchers, women returning to work, and Tier 2 & Tier 3 city talent without pedigree bias.
              </p>
            </div>
            <AutoMotionMedia
              posterSrc="/src/assets/images/indian_talent_ecosystem_1796368622121.jpg"
              alt="Diverse Indian professionals and graduates reviewing career roadmaps in Mumbai"
              aspectClass="aspect-video max-h-[480px]"
              focalPosition="object-center"
              overlayCaption="Every learner and professional deserves clear feedback on what they already know and what to build next."
            />
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 text-sm">
              {[
                'B.Tech & MCA Students',
                'Recent Freshers',
                'Working Professionals',
                'Career Switchers',
                'Women Returning to Work',
                'Tier 2 & Tier 3 Talent'
              ].map((group) => (
                <div key={group} className="anvesha-card rounded-xl p-4 text-center font-medium">
                  <Users className="w-4 h-4 text-[#C7A76C] mx-auto mb-2" />
                  <span>{group}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Section G2: Frequently Asked Questions */}
        <section id="faq" className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-4 space-y-8">
          <div className="text-center space-y-2">
            <p className="text-xs font-medium text-[#8062D9]">Answers & Clarity</p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Frequently Asked Questions
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Click any question below to learn how ANVESHA, ZIVA AI, and live job discovery work.
            </p>
          </div>
          <div className="space-y-3">
            {homepageFaqs.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="anvesha-card rounded-2xl overflow-hidden transition-colors"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left text-sm font-semibold hover:text-[#8062D9] transition-colors cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 text-[#C7A76C] transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 pt-0 text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed border-t border-[var(--border-hairline)]/60 mt-1 pt-3">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Section H: Final CTA */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20 text-center space-y-6">
          <Sparkles className="w-7 h-7 text-[#8062D9] mx-auto" />
          <h2 className="text-2xl sm:text-4xl font-bold tracking-tight max-w-2xl mx-auto" style={{ textWrap: 'balance' }}>
            Your Next Opportunity Starts With Discovery.
          </h2>
          <p className="text-[var(--text-secondary)] max-w-xl mx-auto">
            Create your ANVESHA account with email OTP, Google, or biometric passkey to unlock your personalised workspace.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => onOpenAuth('signup')}
              className="btn-sweep px-6 py-3 rounded-xl bg-[#0C1930] dark:bg-[#C7A76C] text-[#FAF8F2] dark:text-[#0C1930] font-semibold text-sm cursor-pointer"
            >
              Start Your Journey
            </button>
            <button
              type="button"
              onClick={onNavigateSupport}
              className="px-6 py-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] font-semibold text-sm hover:border-[#C7A76C] transition-colors cursor-pointer"
            >
              Contact & Support
            </button>
          </div>
        </section>
      </main>

      <Footer onNavigate={() => onOpenAuth('signin')} />
    </div>
  );
}
