import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Camera,
  Check,
  GraduationCap,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  UserCheck
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import {
  DEGREE_OPTIONS,
  HIGHEST_EDUCATION_OPTIONS,
  INDIAN_CITIES,
  PROFESSIONAL_SKILLS,
  SPECIALISATION_OPTIONS,
  TECHNICAL_SKILLS
} from '../lib/constants';
import { AnveshaLogo } from './AnveshaLogo';

interface OnboardingFlowProps {
  onComplete: () => void;
}

export function OnboardingFlow({ onComplete }: OnboardingFlowProps) {
  const { user, candidateProfile, recruiterProfile, saveOnboarding } = useAuth();

  const [roleChoice, setRoleChoice] = useState<'candidate' | 'recruiter' | null>(
    user?.accountType === 'recruiter'
      ? 'recruiter'
      : user?.onboardingComplete
      ? 'candidate'
      : null
  );
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Shared Personal / Photo State (Camera photo is strictly for profile personalisation)
  const [fullName, setFullName] = useState(
    candidateProfile?.fullName || user?.displayName || ''
  );
  const [preferredName, setPreferredName] = useState(candidateProfile?.preferredName || '');
  const [ageRange, setAgeRange] = useState(candidateProfile?.ageRange || '');
  const [city, setCity] = useState(user?.city || 'Bengaluru, Karnataka');
  const [country, setCountry] = useState(user?.country || 'India');
  const [phone, setPhone] = useState(user?.phone || '+91 ');
  const [preferredLanguage, setPreferredLanguage] = useState<'English' | 'Hindi' | 'Hinglish'>(
    user?.preferredLanguage || 'English'
  );
  const [avatarUrl, setAvatarUrl] = useState<string>(user?.avatarUrl || '');

  // Camera capture controls
  const [cameraOpen, setCameraOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Candidate State
  const [careerStage, setCareerStage] = useState(candidateProfile?.careerStage || 'Student');
  const [highestEducation, setHighestEducation] = useState(
    candidateProfile?.highestEducation || 'Undergraduate'
  );
  const [college, setCollege] = useState(candidateProfile?.college || '');
  const [degree, setDegree] = useState(candidateProfile?.degree || 'B.Tech');
  const [specialisation, setSpecialisation] = useState(
    candidateProfile?.specialisation || 'Computer Science'
  );
  const [currentYear, setCurrentYear] = useState(candidateProfile?.currentYear || '3rd Year');
  const [graduationYear, setGraduationYear] = useState(candidateProfile?.graduationYear || '2026');
  const [academicStatus, setAcademicStatus] = useState(
    candidateProfile?.academicStatus || 'Pursuing'
  );

  const [skills, setSkills] = useState<string[]>(candidateProfile?.skills || ['Python', 'SQL']);
  const [customSkill, setCustomSkill] = useState('');
  const [strongestSkills, setStrongestSkills] = useState<string[]>(
    candidateProfile?.strongestSkills || []
  );
  const [proficiencyLevel, setProficiencyLevel] = useState(
    candidateProfile?.proficiencyLevel || 'Intermediate'
  );
  const [skillsToImprove, setSkillsToImprove] = useState<string[]>(
    candidateProfile?.skillsToImprove || []
  );
  const [certInput, setCertInput] = useState('');

  const [hasNoExperience, setHasNoExperience] = useState(
    candidateProfile?.hasNoExperience ?? false
  );
  const [experienceYears, setExperienceYears] = useState<number>(
    candidateProfile?.experienceYears ?? 0
  );
  const [projectName, setProjectName] = useState(
    candidateProfile?.projects?.[0]?.name || ''
  );
  const [projectDesc, setProjectDesc] = useState(
    candidateProfile?.projects?.[0]?.description || ''
  );

  const [employmentTypes, setEmploymentTypes] = useState<string[]>(
    candidateProfile?.employmentTypes || ['Full-time']
  );
  const [preferredRoles, setPreferredRoles] = useState<string[]>(
    candidateProfile?.preferredRoles || ['Software Developer']
  );
  const [preferredIndustries, setPreferredIndustries] = useState<string[]>(
    candidateProfile?.preferredIndustries || ['Information Technology']
  );
  const [workPreference, setWorkPreference] = useState(
    candidateProfile?.workPreference || 'Hybrid'
  );
  const [expectedSalary, setExpectedSalary] = useState(candidateProfile?.expectedSalary || '');
  const [availability, setAvailability] = useState(candidateProfile?.availability || 'Immediate');
  const [careerGoals, setCareerGoals] = useState(candidateProfile?.careerGoals || '');

  const [resumeFileName, setResumeFileName] = useState(candidateProfile?.resumeFileName || '');
  const [resumeText, setResumeText] = useState(candidateProfile?.resumeText || '');
  const [linkedinUrl, setLinkedinUrl] = useState(candidateProfile?.linkedinUrl || '');
  const [githubUrl, setGithubUrl] = useState(candidateProfile?.githubUrl || '');
  const [portfolioUrl, setPortfolioUrl] = useState(candidateProfile?.portfolioUrl || '');
  const [extractingResume, setExtractingResume] = useState(false);
  const [extractedPreview, setExtractedPreview] = useState<Record<string, unknown> | null>(
    candidateProfile?.extractedProfile || null
  );

  // Recruiter State
  const [recruiterRole, setRecruiterRole] = useState(
    recruiterProfile?.recruiterRole || 'HR Manager'
  );
  const [companyName, setCompanyName] = useState(recruiterProfile?.companyName || '');
  const [companyWebsite, setCompanyWebsite] = useState(recruiterProfile?.companyWebsite || '');
  const [industry, setIndustry] = useState(recruiterProfile?.industry || 'Information Technology');
  const [companySize, setCompanySize] = useState(recruiterProfile?.companySize || '11–50');
  const [companyLocation, setCompanyLocation] = useState(
    recruiterProfile?.companyLocation || 'Bengaluru, Karnataka'
  );
  const [hiringPosition, setHiringPosition] = useState(
    recruiterProfile?.hiringRequirements?.position || 'Data Analyst'
  );
  const [hiringDept, setHiringDept] = useState(
    recruiterProfile?.hiringRequirements?.department || 'Analytics'
  );
  const [headcount, setHeadcount] = useState<number>(
    recruiterProfile?.hiringRequirements?.headcount || 2
  );
  const [hiringExp, setHiringExp] = useState(
    recruiterProfile?.hiringRequirements?.experienceLevel || '1–3 years'
  );
  const [hiringMandatorySkills, setHiringMandatorySkills] = useState(
    (recruiterProfile?.hiringRequirements?.mandatorySkills || ['Python', 'SQL']).join(', ')
  );
  const [hiringPreferredSkills, setHiringPreferredSkills] = useState(
    (recruiterProfile?.hiringRequirements?.preferredSkills || ['Power BI']).join(', ')
  );
  const [hiringSalary, setHiringSalary] = useState(
    recruiterProfile?.hiringRequirements?.salaryRange || '₹6,00,000 – ₹10,00,000'
  );
  const [hiringType, setHiringType] = useState(
    recruiterProfile?.hiringRequirements?.employmentType || 'Full-time'
  );
  const [recruiterJdText, setRecruiterJdText] = useState('');
  const [generatingJd, setGeneratingJd] = useState(false);
  const [extractedJdPreview, setExtractedJdPreview] = useState<Record<string, unknown> | null>(null);

  const totalSteps = roleChoice === 'candidate' ? 7 : roleChoice === 'recruiter' ? 5 : 1;

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const openCamera = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: 480, height: 480 }
      });
      streamRef.current = stream;
      setCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 60);
    } catch {
      setError('Camera permission denied or camera unavailable. You can upload a photo instead.');
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  const capturePhoto = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = 240;
    canvas.height = 240;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(videoRef.current, 0, 0, 240, 240);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    setAvatarUrl(dataUrl);
    stopCamera();
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 240;
        canvas.height = 240;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, 240, 240);
          setAvatarUrl(canvas.toDataURL('image/jpeg', 0.8));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const toggleItem = (list: string[], setter: (v: string[]) => void, item: string) => {
    setter(list.includes(item) ? list.filter((i) => i !== item) : [...list, item]);
  };

  const handleResumeFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    setExtractingResume(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const parsed = await apiRequest<{ fileName: string; text: string }>('/api/files/extract', {
        method: 'POST',
        body: fd
      });
      setResumeFileName(parsed.fileName);
      setResumeText(parsed.text);
      const aiRes = await apiRequest<{ result: Record<string, unknown> }>('/api/ai/analyze-resume', {
        method: 'POST',
        body: JSON.stringify({ resumeText: parsed.text })
      });
      setExtractedPreview(aiRes.result);
      const techSkills = (aiRes.result.technical_skills as Array<{ skill: string }> | undefined) || [];
      if (techSkills.length > 0) {
        const merged = Array.from(new Set([...skills, ...techSkills.map((t) => t.skill)]));
        setSkills(merged);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Resume extraction failed');
    } finally {
      setExtractingResume(false);
    }
  };

  const handleGenerateJdWithZiva = async () => {
    setError(null);
    setGeneratingJd(true);
    try {
      const res = await apiRequest<{ jobDescription: string }>('/api/ai/generate-jd', {
        method: 'POST',
        body: JSON.stringify({
          position: hiringPosition,
          department: hiringDept,
          experienceLevel: hiringExp,
          mandatorySkills: hiringMandatorySkills.split(',').map((s) => s.trim()).filter(Boolean),
          preferredSkills: hiringPreferredSkills.split(',').map((s) => s.trim()).filter(Boolean),
          location: companyLocation,
          employmentType: hiringType
        })
      });
      setRecruiterJdText(res.jobDescription);
      const extracted = await apiRequest<{ result: Record<string, unknown> }>('/api/ai/extract-job', {
        method: 'POST',
        body: JSON.stringify({ jobDescription: res.jobDescription })
      });
      setExtractedJdPreview(extracted.result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate Job Description');
    } finally {
      setGeneratingJd(false);
    }
  };

  const persistProgress = async (markComplete: boolean) => {
    setError(null);
    setSaving(true);
    try {
      if (roleChoice === 'candidate') {
        await saveOnboarding({
          accountType: 'candidate',
          displayName: fullName || user?.displayName,
          phone,
          city,
          country,
          preferredLanguage,
          avatarUrl,
          onboardingComplete: markComplete,
          candidateProfile: {
            careerStage,
            fullName: fullName || user?.displayName || 'Candidate',
            preferredName,
            ageRange,
            city,
            country,
            preferredLanguage,
            highestEducation,
            college,
            degree,
            specialisation,
            currentYear: careerStage === 'Working Professional' ? 'Graduated' : currentYear,
            graduationYear,
            academicStatus: careerStage === 'Working Professional' ? 'Completed' : academicStatus,
            skills,
            strongestSkills,
            proficiencyLevel,
            skillsToImprove,
            certifications: certInput ? certInput.split(',').map((s) => s.trim()).filter(Boolean) : [],
            hasNoExperience,
            experienceYears: hasNoExperience ? 0 : experienceYears,
            projects: projectName ? [{ name: projectName, description: projectDesc, technologies: skills.slice(0, 4).join(', ') }] : [],
            employmentTypes,
            preferredRoles,
            preferredIndustries,
            workPreference,
            expectedSalary,
            availability,
            careerGoals,
            resumeFileName,
            resumeText,
            linkedinUrl,
            githubUrl,
            portfolioUrl,
            extractedProfile: extractedPreview || undefined
          }
        });
      } else if (roleChoice === 'recruiter') {
        await saveOnboarding({
          accountType: 'recruiter',
          displayName: fullName || user?.displayName,
          phone,
          city: companyLocation,
          country,
          preferredLanguage,
          avatarUrl,
          onboardingComplete: markComplete,
          recruiterProfile: {
            recruiterRole,
            companyName: companyName || (recruiterRole === 'Independent Recruiter' ? 'Independent Practice' : 'Hiring Organisation'),
            companyWebsite,
            industry,
            companySize,
            companyLocation,
            professionalEmail: user?.email,
            hiringRequirements: {
              position: hiringPosition,
              department: hiringDept,
              headcount,
              experienceLevel: hiringExp,
              mandatorySkills: hiringMandatorySkills.split(',').map((s) => s.trim()).filter(Boolean),
              preferredSkills: hiringPreferredSkills.split(',').map((s) => s.trim()).filter(Boolean),
              jobLocation: companyLocation,
              salaryRange: hiringSalary,
              employmentType: hiringType
            }
          }
        });

        if (markComplete && recruiterJdText.trim()) {
          await apiRequest('/api/jobs', {
            method: 'POST',
            body: JSON.stringify({
              title: hiringPosition,
              companyName: companyName || 'Hiring Organisation',
              department: hiringDept,
              location: companyLocation,
              employmentType: hiringType,
              salaryRange: hiringSalary,
              rawText: recruiterJdText,
              requiredSkills: hiringMandatorySkills.split(',').map((s) => s.trim()).filter(Boolean),
              preferredSkills: hiringPreferredSkills.split(',').map((s) => s.trim()).filter(Boolean)
            })
          });
        }
      }
      if (markComplete) onComplete();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save onboarding progress');
    } finally {
      setSaving(false);
    }
  };

  // Initial Role Selection Screen
  if (!roleChoice) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col">
        <header className="border-b border-[var(--border-hairline)] px-6 h-16 flex items-center justify-between">
          <AnveshaLogo />
          <span className="text-xs text-[var(--text-secondary)]">Discover · Connect · Grow</span>
        </header>
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-3xl w-full space-y-8 text-center">
            <div className="space-y-3">
              <p className="text-xs font-medium text-[#8062D9]">ANVESHA Personalised Onboarding</p>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">Let's get to know you!</h1>
              <p className="text-[var(--text-secondary)] max-w-xl mx-auto">
                Your intelligent platform for discovering talent and opportunities. What brings you to ANVESHA?
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-left">
              <button
                type="button"
                onClick={() => {
                  setRoleChoice('candidate');
                  setStep(1);
                }}
                className="anvesha-card anvesha-card-interactive rounded-2xl p-7 space-y-4 cursor-pointer group text-left"
              >
                <div className="w-12 h-12 rounded-xl bg-[#8062D9]/12 flex items-center justify-center text-[#8062D9]">
                  <GraduationCap className="w-6 h-6" />
                </div>
                <div className="space-y-2">
                  <h2 className="text-xl font-bold group-hover:text-[#8062D9] transition-colors">
                    I'm looking for opportunities
                  </h2>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                    I'm a student, fresher or working professional looking for jobs, skill analysis, and career growth.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#8062D9]">
                  Start Candidate Journey <ArrowRight className="w-4 h-4" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setRoleChoice('recruiter');
                  setStep(1);
                }}
                className="anvesha-card anvesha-card-interactive rounded-2xl p-7 space-y-4 cursor-pointer group text-left"
              >
                <div className="w-12 h-12 rounded-xl bg-[#C7A76C]/18 flex items-center justify-center text-[#C7A76C]">
                  <Briefcase className="w-6 h-6" />
                </div>
                <div className="space-y-2">
                  <h2 className="text-xl font-bold group-hover:text-[#C7A76C] transition-colors">
                    I'm looking for talent
                  </h2>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                    I'm a recruiter, HR professional or employer looking for structured skill comparisons and suitable candidates.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#C7A76C]">
                  Start Recruiter Journey <ArrowRight className="w-4 h-4" />
                </span>
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const progressPct = Math.round((step / totalSteps) * 100);

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col">
      <header className="border-b border-[var(--border-hairline)] px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
        <AnveshaLogo />
        <div className="flex items-center gap-4 text-xs">
          <span className="font-mono-tabular text-[var(--text-secondary)]">
            Step {step} of {totalSteps} · {progressPct}%
          </span>
          <button
            type="button"
            onClick={() => persistProgress(true)}
            disabled={saving}
            className="px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] hover:border-[#C7A76C] text-[var(--text-primary)] font-medium cursor-pointer"
          >
            Save & Continue Later
          </button>
        </div>
      </header>

      {/* Progress Bar */}
      <div className="h-1 w-full bg-[var(--bg-elevated)]">
        <div
          className="h-full bg-gradient-to-r from-[#C7A76C] to-[#8062D9] transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12">
        {error && (
          <div className="mb-6 p-3.5 rounded-xl border border-red-500/35 bg-red-500/10 text-sm text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {/* CANDIDATE JOURNEY */}
        {roleChoice === 'candidate' && (
          <div className="anvesha-card rounded-2xl p-6 sm:p-8 space-y-6">
            {step === 1 && (
              <div className="space-y-5">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-[#8062D9]">Step 1 · Career Stage</p>
                  <h2 className="text-2xl font-bold">Which of these describes you best?</h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {[
                    ['Student', 'Currently pursuing a degree or course'],
                    ['Recent Graduate / Fresher', 'Completed education and starting my career'],
                    ['Working Professional', 'Currently employed and exploring opportunities'],
                    ['Career Switcher', 'Looking to transition into a new field'],
                    ['Freelancer', 'Looking for freelance projects or contracts']
                  ].map(([label, desc]) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setCareerStage(label)}
                      className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                        careerStage === label
                          ? 'border-[#8062D9] bg-[#8062D9]/10'
                          : 'border-[var(--border-hairline)] hover:border-[#C7A76C]'
                      }`}
                    >
                      <div className="font-semibold text-sm flex items-center justify-between">
                        <span>{label}</span>
                        {careerStage === label && <Check className="w-4 h-4 text-[#8062D9]" />}
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] mt-1">{desc}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-[#8062D9]">Step 2 · Personal Information</p>
                  <h2 className="text-2xl font-bold">Tell us a little about yourself</h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Full Name</label>
                    <input
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Preferred Name</label>
                    <input
                      value={preferredName}
                      onChange={(e) => setPreferredName(e.target.value)}
                      placeholder="Optional"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">City</label>
                    <input
                      list="indian-cities"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                    />
                    <datalist id="indian-cities">
                      {INDIAN_CITIES.map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Country</label>
                    <input
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Mobile (+91 / International)</label>
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 9876543210"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Preferred Language</label>
                    <select
                      value={preferredLanguage}
                      onChange={(e) => setPreferredLanguage(e.target.value as 'English' | 'Hindi' | 'Hinglish')}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                    >
                      <option value="English">English</option>
                      <option value="Hindi">Hindi</option>
                      <option value="Hinglish">Hinglish</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Age Range (Optional)</label>
                    <select
                      value={ageRange}
                      onChange={(e) => setAgeRange(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                    >
                      <option value="">Prefer not to say</option>
                      <option value="18-22">18–22</option>
                      <option value="23-27">23–27</option>
                      <option value="28-35">28–35</option>
                      <option value="36+">36+</option>
                    </select>
                  </div>
                </div>

                {/* Optional Profile Photo Capture */}
                <div className="pt-2 border-t border-[var(--border-hairline)] space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold">Optional Profile Photo</p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Used strictly for profile personalisation (never for biometric identity verification).
                      </p>
                    </div>
                    {avatarUrl && (
                      <img
                        src={avatarUrl}
                        alt="Profile preview"
                        className="w-14 h-14 aspect-square rounded-full object-cover border border-[#C7A76C]"
                      />
                    )}
                  </div>
                  {cameraOpen && (
                    <div className="space-y-2">
                      <video
                        ref={videoRef}
                        autoPlay
                        muted
                        playsInline
                        className="w-48 h-48 aspect-square object-cover rounded-xl border border-[var(--border-hairline)]"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={capturePhoto}
                          className="px-3.5 py-1.5 rounded-lg bg-[#8062D9] text-white text-xs font-semibold cursor-pointer"
                        >
                          Capture Photo
                        </button>
                        <button
                          type="button"
                          onClick={stopCamera}
                          className="px-3.5 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {!cameraOpen && (
                      <button
                        type="button"
                        onClick={openCamera}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs font-medium hover:border-[#C7A76C] cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        {avatarUrl ? 'Retake via Camera' : 'Capture via Camera'}
                      </button>
                    )}
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs font-medium hover:border-[#C7A76C] cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      Upload Photo
                      <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                    </label>
                    {avatarUrl && (
                      <button
                        type="button"
                        onClick={() => setAvatarUrl('')}
                        className="inline-flex items-center gap-1 text-xs text-red-500 px-2 py-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-5">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-[#8062D9]">Step 3 · Education Details</p>
                  <h2 className="text-2xl font-bold">Your Academic Background</h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Highest Education</label>
                    <select
                      value={highestEducation}
                      onChange={(e) => setHighestEducation(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                    >
                      {HIGHEST_EDUCATION_OPTIONS.map((o) => (
                        <option key={o} value={o}>{o}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Degree</label>
                    <select
                      value={degree}
                      onChange={(e) => setDegree(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                    >
                      {DEGREE_OPTIONS.map((o) => (
                        <option key={o} value={o}>{o}</option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">College / University</label>
                    <input
                      value={college}
                      onChange={(e) => setCollege(e.target.value)}
                      placeholder="Enter institution name"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Specialisation</label>
                    <select
                      value={specialisation}
                      onChange={(e) => setSpecialisation(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                    >
                      {SPECIALISATION_OPTIONS.map((o) => (
                        <option key={o} value={o}>{o}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Graduation Year</label>
                    <input
                      value={graduationYear}
                      onChange={(e) => setGraduationYear(e.target.value)}
                      placeholder="2026"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                    />
                  </div>
                  {careerStage === 'Student' && (
                    <>
                      <div>
                        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Current Year</label>
                        <select
                          value={currentYear}
                          onChange={(e) => setCurrentYear(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                        >
                          {['1st Year', '2nd Year', '3rd Year', '4th Year', 'Graduated'].map((y) => (
                            <option key={y} value={y}>{y}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Academic Status</label>
                        <select
                          value={academicStatus}
                          onChange={(e) => setAcademicStatus(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                        >
                          <option value="Pursuing">Pursuing</option>
                          <option value="Completed">Completed</option>
                        </select>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-5">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-[#8062D9]">Step 4 · Skills & Expertise</p>
                  <h2 className="text-2xl font-bold">What are your skills?</h2>
                </div>
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-[var(--text-secondary)]">Technical Skills</p>
                  <div className="flex flex-wrap gap-2">
                    {TECHNICAL_SKILLS.map((sk) => (
                      <button
                        key={sk}
                        type="button"
                        onClick={() => toggleItem(skills, setSkills, sk)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                          skills.includes(sk)
                            ? 'bg-[#0C1930] text-[#FAF8F2] dark:bg-[#C7A76C] dark:text-[#0C1930] border-transparent'
                            : 'border-[var(--border-hairline)] hover:border-[#C7A76C]'
                        }`}
                      >
                        {sk}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs font-semibold text-[var(--text-secondary)] pt-2">Professional & Soft Skills</p>
                  <div className="flex flex-wrap gap-2">
                    {PROFESSIONAL_SKILLS.map((sk) => (
                      <button
                        key={sk}
                        type="button"
                        onClick={() => toggleItem(skills, setSkills, sk)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                          skills.includes(sk)
                            ? 'bg-[#8062D9] text-white border-transparent'
                            : 'border-[var(--border-hairline)] hover:border-[#8062D9]'
                        }`}
                      >
                        {sk}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2 pt-2">
                    <input
                      value={customSkill}
                      onChange={(e) => setCustomSkill(e.target.value)}
                      placeholder="Add custom skill (e.g., Django, Tally, AutoCAD)"
                      className="flex-1 px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (customSkill.trim()) {
                          toggleItem(skills, setSkills, customSkill.trim());
                          setCustomSkill('');
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-[var(--bg-elevated)] text-sm font-medium inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" /> Add
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Overall Proficiency Level</label>
                    <select
                      value={proficiencyLevel}
                      onChange={(e) => setProficiencyLevel(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                    >
                      {['Beginner', 'Intermediate', 'Advanced', 'Expert'].map((l) => (
                        <option key={l} value={l}>{l}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Certifications (comma-separated, optional)</label>
                    <input
                      value={certInput}
                      onChange={(e) => setCertInput(e.target.value)}
                      placeholder="e.g., AWS Cloud Practitioner, NPTEL Python"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                    />
                  </div>
                </div>
              </div>
            )}

            {step === 5 && (
              <div className="space-y-5">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-[#8062D9]">Step 5 · Experience & Projects</p>
                  <h2 className="text-2xl font-bold">Share your work, internships, or projects</h2>
                </div>
                <label className="flex items-center gap-3 p-4 rounded-xl border border-[var(--border-hairline)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasNoExperience}
                    onChange={(e) => {
                      setHasNoExperience(e.target.checked);
                      if (e.target.checked) setExperienceYears(0);
                    }}
                    className="w-4 h-4 accent-[#8062D9]"
                  />
                  <div>
                    <span className="text-sm font-semibold">I have no formal work experience yet</span>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Students and freshers are never penalised—projects and coursework still count!
                    </p>
                  </div>
                </label>

                {!hasNoExperience && (
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                      Total Experience (Years, including internships)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={45}
                      step={0.5}
                      value={experienceYears}
                      onChange={(e) => setExperienceYears(Number(e.target.value))}
                      className="w-44 px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 pt-2">
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Key Project / Internship Title (Optional)</label>
                    <input
                      value={projectName}
                      onChange={(e) => setProjectName(e.target.value)}
                      placeholder="e.g., Retail Sales Dashboard in Power BI & SQL"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Brief Description & Technologies Used</label>
                    <textarea
                      rows={3}
                      value={projectDesc}
                      onChange={(e) => setProjectDesc(e.target.value)}
                      placeholder="Describe what you built or contributed..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                    />
                  </div>
                </div>
              </div>
            )}

            {step === 6 && (
              <div className="space-y-5">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-[#8062D9]">Step 6 · Career Preferences</p>
                  <h2 className="text-2xl font-bold">What opportunities are you looking for?</h2>
                </div>
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-[var(--text-secondary)]">Employment Type</p>
                  <div className="flex flex-wrap gap-2">
                    {['Full-time', 'Internship', 'Part-time', 'Freelance', 'Contract'].map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => toggleItem(employmentTypes, setEmploymentTypes, t)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                          employmentTypes.includes(t)
                            ? 'bg-[#8062D9] text-white border-transparent'
                            : 'border-[var(--border-hairline)]'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs font-semibold text-[var(--text-secondary)] pt-2">Preferred Roles</p>
                  <div className="flex flex-wrap gap-2">
                    {[
                      'Software Developer',
                      'Python Developer',
                      'Data Analyst',
                      'AI/ML Engineer',
                      'Web Developer',
                      'UI/UX Designer',
                      'Business Analyst'
                    ].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => toggleItem(preferredRoles, setPreferredRoles, r)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                          preferredRoles.includes(r)
                            ? 'bg-[#0C1930] text-[#FAF8F2] dark:bg-[#C7A76C] dark:text-[#0C1930] border-transparent'
                            : 'border-[var(--border-hairline)]'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Work Mode</label>
                    <select
                      value={workPreference}
                      onChange={(e) => setWorkPreference(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                    >
                      <option value="Hybrid">Hybrid</option>
                      <option value="Remote">Remote</option>
                      <option value="On-site">On-site</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Availability</label>
                    <select
                      value={availability}
                      onChange={(e) => setAvailability(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                    >
                      <option value="Immediate">Immediate</option>
                      <option value="15 days">15 days</option>
                      <option value="30 days">30 days</option>
                      <option value="60 days">60 days</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Expected CTC / Stipend (₹)</label>
                    <input
                      value={expectedSalary}
                      onChange={(e) => setExpectedSalary(e.target.value)}
                      placeholder="Optional (e.g., ₹6 LPA)"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Career Goals (Optional)</label>
                  <textarea
                    rows={2}
                    value={careerGoals}
                    onChange={(e) => setCareerGoals(e.target.value)}
                    placeholder="Where would you like your career to grow over the next 1–2 years?"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                  />
                </div>
              </div>
            )}

            {step === 7 && (
              <div className="space-y-5">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-[#8062D9]">Step 7 · Resume & Profiles</p>
                  <h2 className="text-2xl font-bold">Let's understand your professional journey</h2>
                </div>
                <label className="block border-2 border-dashed border-[var(--border-hairline)] hover:border-[#8062D9] rounded-2xl p-6 text-center cursor-pointer transition-colors">
                  <Upload className="w-7 h-7 text-[#8062D9] mx-auto mb-2" />
                  <p className="text-sm font-semibold">
                    {extractingResume
                      ? 'Extracting & Analysing Resume with AI...'
                      : resumeFileName || 'Upload Resume (PDF, DOCX, or TXT)'}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] mt-1">
                    ANVESHA extracts skills, education, and projects for your review and confirmation.
                  </p>
                  <input
                    type="file"
                    accept=".pdf,.docx,.txt"
                    onChange={handleResumeFileUpload}
                    className="hidden"
                  />
                </label>

                {extractedPreview && (
                  <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[#8062D9]/35 space-y-2 text-xs">
                    <div className="flex items-center justify-between font-semibold text-[#8062D9]">
                      <span>AI Extracted Resume Summary (Review & Confirm)</span>
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <p>
                      <span className="font-semibold">Education:</span>{' '}
                      {String(extractedPreview.education || 'Not specified')}
                    </p>
                    <p>
                      <span className="font-semibold">Verified Technical Skills:</span>{' '}
                      {skills.join(', ') || 'None'}
                    </p>
                    <p className="text-[var(--text-secondary)]">
                      You can adjust any skill in your Profile or Step 4 before finishing.
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    value={linkedinUrl}
                    onChange={(e) => setLinkedinUrl(e.target.value)}
                    placeholder="LinkedIn URL (optional)"
                    className="px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                  />
                  <input
                    value={githubUrl}
                    onChange={(e) => setGithubUrl(e.target.value)}
                    placeholder="GitHub URL (optional)"
                    className="px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                  />
                  <input
                    value={portfolioUrl}
                    onChange={(e) => setPortfolioUrl(e.target.value)}
                    placeholder="Portfolio URL (optional)"
                    className="px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* RECRUITER JOURNEY */}
        {roleChoice === 'recruiter' && (
          <div className="anvesha-card rounded-2xl p-6 sm:p-8 space-y-6">
            {step === 1 && (
              <div className="space-y-5">
                <p className="text-xs font-medium text-[#C7A76C]">Step 1 · Recruiter Role</p>
                <h2 className="text-2xl font-bold">What best describes your professional role?</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    'HR Manager',
                    'Recruiter',
                    'Talent Acquisition Specialist',
                    'Hiring Manager',
                    'Business Owner',
                    'Startup Founder',
                    'Independent Recruiter',
                    'Other'
                  ].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRecruiterRole(r)}
                      className={`p-3.5 rounded-xl border text-left text-sm font-medium flex items-center justify-between cursor-pointer ${
                        recruiterRole === r
                          ? 'border-[#C7A76C] bg-[#C7A76C]/12'
                          : 'border-[var(--border-hairline)]'
                      }`}
                    >
                      <span>{r}</span>
                      {recruiterRole === r && <Check className="w-4 h-4 text-[#C7A76C]" />}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5">
                <p className="text-xs font-medium text-[#C7A76C]">Step 2 · Organisation Details</p>
                <h2 className="text-2xl font-bold">
                  {recruiterRole === 'Independent Recruiter'
                    ? 'Your Recruiting Practice'
                    : 'Tell us about your organisation'}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                      {recruiterRole === 'Independent Recruiter' ? 'Practice / Brand Name' : 'Company Name'}
                    </label>
                    <input
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="e.g., Nakshatra Analytics Pvt. Ltd."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Company Website</label>
                    <input
                      value={companyWebsite}
                      onChange={(e) => setCompanyWebsite(e.target.value)}
                      placeholder="https://company.in"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Industry</label>
                    <input
                      value={industry}
                      onChange={(e) => setIndustry(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                    />
                  </div>
                  {recruiterRole !== 'Independent Recruiter' && (
                    <div>
                      <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Company Size</label>
                      <select
                        value={companySize}
                        onChange={(e) => setCompanySize(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                      >
                        {['1–10', '11–50', '51–200', '201–500', '501–1000', '1000+'].map((sz) => (
                          <option key={sz} value={sz}>{sz}</option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Location</label>
                    <input
                      list="indian-cities-rec"
                      value={companyLocation}
                      onChange={(e) => setCompanyLocation(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                    />
                    <datalist id="indian-cities-rec">
                      {INDIAN_CITIES.map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                  </div>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-5">
                <p className="text-xs font-medium text-[#C7A76C]">Step 3 · Hiring Requirements</p>
                <h2 className="text-2xl font-bold">What role are you hiring for?</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Position Title</label>
                    <input
                      value={hiringPosition}
                      onChange={(e) => setHiringPosition(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Department</label>
                    <input
                      value={hiringDept}
                      onChange={(e) => setHiringDept(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Experience Level</label>
                    <input
                      value={hiringExp}
                      onChange={(e) => setHiringExp(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Candidates Needed</label>
                    <input
                      type="number"
                      min={1}
                      value={headcount}
                      onChange={(e) => setHeadcount(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Mandatory Skills (comma-separated)</label>
                    <input
                      value={hiringMandatorySkills}
                      onChange={(e) => setHiringMandatorySkills(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Preferred Skills (comma-separated)</label>
                    <input
                      value={hiringPreferredSkills}
                      onChange={(e) => setHiringPreferredSkills(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Salary Range (₹)</label>
                    <input
                      value={hiringSalary}
                      onChange={(e) => setHiringSalary(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Employment Type</label>
                    <select
                      value={hiringType}
                      onChange={(e) => setHiringType(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                    >
                      <option value="Full-time">Full-time</option>
                      <option value="Part-time">Part-time</option>
                      <option value="Internship">Internship</option>
                      <option value="Contract">Contract</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-5">
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <div>
                    <p className="text-xs font-medium text-[#8062D9]">Step 4 · Job Description & Extraction</p>
                    <h2 className="text-2xl font-bold">Add or Generate a Job Description</h2>
                  </div>
                  <button
                    type="button"
                    onClick={handleGenerateJdWithZiva}
                    disabled={generatingJd}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#8062D9] text-white text-xs font-semibold cursor-pointer"
                  >
                    {generatingJd ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    Create JD with ZIVA AI
                  </button>
                </div>
                <textarea
                  rows={7}
                  value={recruiterJdText}
                  onChange={(e) => setRecruiterJdText(e.target.value)}
                  placeholder="Paste an existing job description or click 'Create JD with ZIVA AI' above..."
                  className="w-full px-4 py-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                />
                {extractedJdPreview && (
                  <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[#8062D9]/35 text-xs space-y-1">
                    <p className="font-semibold text-[#8062D9]">Agent 1 Extracted Requirements Preview</p>
                    <p>
                      <span className="font-semibold">Required:</span>{' '}
                      {((extractedJdPreview.required_skills as string[]) || []).join(', ')}
                    </p>
                    <p>
                      <span className="font-semibold">Preferred:</span>{' '}
                      {((extractedJdPreview.preferred_skills as string[]) || []).join(', ')}
                    </p>
                  </div>
                )}
              </div>
            )}

            {step === 5 && (
              <div className="space-y-5">
                <p className="text-xs font-medium text-[#C7A76C]">Step 5 · Progressive Organisation Verification</p>
                <h2 className="text-2xl font-bold">Organisation Trust Status</h2>
                <div className="p-5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] space-y-3 text-sm">
                  <div className="flex items-center gap-2 font-semibold">
                    <ShieldCheck className="w-5 h-5 text-[#C7A76C]" />
                    <span>
                      Status:{' '}
                      {companyWebsite
                        ? 'Pending Review (Website Submitted)'
                        : 'Unverified Starter Workspace'}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    ANVESHA never automatically awards a verified organisation badge from form text alone. You can immediately access the Recruitment Dashboard and AI Skill Intelligence, while an administrator verifies your business domain.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Navigation Footer */}
        <div className="flex items-center justify-between pt-6">
          <button
            type="button"
            onClick={() => {
              if (step === 1) setRoleChoice(null);
              else setStep((s) => Math.max(1, s - 1));
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm font-medium cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>

          <div className="flex items-center gap-3">
            {step < totalSteps && (
              <button
                type="button"
                onClick={() => setStep((s) => s + 1)}
                className="text-xs text-[var(--text-secondary)] hover:underline cursor-pointer"
              >
                Skip Optional
              </button>
            )}
            {step < totalSteps ? (
              <button
                type="button"
                onClick={async () => {
                  await persistProgress(false);
                  setStep((s) => s + 1);
                }}
                disabled={saving}
                className="btn-sweep inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#0C1930] dark:bg-[#C7A76C] text-[#FAF8F2] dark:text-[#0C1930] text-sm font-semibold cursor-pointer"
              >
                {saving ? 'Saving...' : 'Continue'}
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => persistProgress(true)}
                disabled={saving}
                className="btn-sweep inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#8062D9] text-white text-sm font-semibold cursor-pointer"
              >
                <UserCheck className="w-4 h-4" />
                {saving ? 'Finalising...' : 'Complete & Enter ANVESHA'}
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
