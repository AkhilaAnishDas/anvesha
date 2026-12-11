import React, { useCallback, useEffect, useState } from 'react';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LandingPage } from './components/LandingPage';
import { AuthScreen } from './components/AuthScreen';
import { OnboardingFlow } from './components/OnboardingFlow';
import { AppShell } from './components/AppShell';
import { DashboardPage } from './components/DashboardPage';
import { SkillAnalysisPage, type StoredAnalysisReport } from './components/SkillAnalysisPage';
import { PromptLabPage } from './components/PromptLabPage';
import { TestingModulePage } from './components/TestingModulePage';
import { WorkflowVisualizerPage } from './components/WorkflowVisualizerPage';
import { ReportsPage } from './components/ReportsPage';
import { RecruiterHubPage, type StoredJobItem } from './components/RecruiterHubPage';
import { CareerGuidancePage, ExploreJobsPage } from './components/JobsAndGuidancePage';
import {
  AboutAppView,
  AdminDashboardView,
  PrivacyPolicyView,
  ProfileSettingsView,
  SupportHubView
} from './components/SupportSettingsAdmin';
import { ZivaWidget } from './components/ZivaWidget';
import { AiInterviewCallModal } from './components/AiInterviewCallModal';
import { apiRequest } from './lib/api';

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
          <div className="anvesha-card rounded-2xl p-6 max-w-md space-y-3 text-center">
            <h2 className="text-lg font-bold">Something went wrong</h2>
            <p className="text-xs text-[var(--text-secondary)]">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl bg-[#0C1930] text-white text-xs font-semibold cursor-pointer"
            >
              Reload ANVESHA
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function AnveshaRouter() {
  const { user, loading } = useAuth();
  const [publicScreen, setPublicScreen] = useState<'landing' | 'auth' | 'support'>('landing');
  const [authInitialMode, setAuthInitialMode] = useState<'signin' | 'signup'>('signin');
  const [activeView, setActiveView] = useState<string>('dashboard');
  const [zivaOpen, setZivaOpen] = useState(false);

  const [reportsCount, setReportsCount] = useState(0);
  const [savedJobsCount, setSavedJobsCount] = useState(0);
  const [latestReport, setLatestReport] = useState<StoredAnalysisReport | null>(null);
  const [prefillJob, setPrefillJob] = useState<StoredJobItem | null>(null);
  const [exploreSearchRole, setExploreSearchRole] = useState<string>('');
  const [activeCallReport, setActiveCallReport] = useState<StoredAnalysisReport | null>(null);
  const [callOpen, setCallOpen] = useState(false);

  const startInterviewCall = (rpt: StoredAnalysisReport) => {
    setActiveCallReport(rpt);
    setCallOpen(true);
  };

  const refreshWorkspaceCounts = useCallback(async () => {
    if (!user) return;
    try {
      const rptRes = await apiRequest<{ reports: StoredAnalysisReport[] }>('/api/reports');
      const rpts = rptRes.reports || [];
      setReportsCount(rpts.length);
      if (rpts[0]) setLatestReport(rpts[0]);
    } catch {
      // Ignore
    }
    try {
      const savRes = await apiRequest<{ savedJobs: unknown[] }>('/api/saved-jobs');
      setSavedJobsCount((savRes.savedJobs || []).length);
    } catch {
      // Ignore
    }
  }, [user]);

  useEffect(() => {
    if (user && user.onboardingComplete) {
      refreshWorkspaceCounts();
    }
  }, [user, refreshWorkspaceCounts]);

  const handleReportGenerated = (rpt: StoredAnalysisReport) => {
    setLatestReport(rpt);
    setReportsCount((c) => c + 1);
  };

  const handleAnalyseJob = (job: StoredJobItem) => {
    setPrefillJob(job);
    setActiveView('skill-analysis');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        <div className="text-center space-y-2">
          <div className="text-xl font-bold tracking-tight">ANVESHA</div>
          <p className="text-xs text-[var(--text-secondary)]">Initialising AI workspace...</p>
        </div>
      </div>
    );
  }

  // Unauthenticated Public Flow: Landing -> Auth / Support
  if (!user) {
    return (
      <>
        {publicScreen === 'landing' && (
          <LandingPage
            onOpenAuth={(mode) => {
              setAuthInitialMode(mode);
              setPublicScreen('auth');
            }}
            onOpenZiva={() => setZivaOpen(true)}
            onNavigateSupport={() => setPublicScreen('support')}
          />
        )}
        {publicScreen === 'auth' && (
          <AuthScreen
            initialMode={authInitialMode}
            onBackToHome={() => setPublicScreen('landing')}
          />
        )}
        {publicScreen === 'support' && (
          <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] p-4 sm:p-8 max-w-6xl mx-auto space-y-6">
            <button
              type="button"
              onClick={() => setPublicScreen('landing')}
              className="px-4 py-2 rounded-xl border border-[var(--border-hairline)] text-xs font-semibold cursor-pointer"
            >
              ← Back to ANVESHA Home
            </button>
            <SupportHubView />
          </div>
        )}
        <ZivaWidget open={zivaOpen} onToggle={setZivaOpen} />
      </>
    );
  }

  // Authenticated Onboarding Gate
  if (!user.onboardingComplete) {
    return (
      <>
        <OnboardingFlow onComplete={() => setActiveView('dashboard')} />
        <ZivaWidget open={zivaOpen} onToggle={setZivaOpen} />
      </>
    );
  }

  // Authenticated Workspace
  const renderWorkspaceView = () => {
    switch (activeView) {
      case 'dashboard':
        return (
          <DashboardPage
            reportsCount={reportsCount}
            savedJobsCount={savedJobsCount}
            latestReport={latestReport}
            onNavigate={setActiveView}
            onOpenZiva={() => setZivaOpen(true)}
          />
        );
      case 'skill-analysis':
        return (
          <SkillAnalysisPage
            prefillJob={prefillJob}
            onReportGenerated={handleReportGenerated}
            onStartInterviewCall={startInterviewCall}
            onNavigate={setActiveView}
          />
        );
      case 'prompt-lab':
        return <PromptLabPage />;
      case 'testing-module':
        return <TestingModulePage onReportGenerated={handleReportGenerated} />;
      case 'workflow':
        return (
          <WorkflowVisualizerPage
            latestReport={latestReport}
            onNavigate={setActiveView}
          />
        );
      case 'reports':
        return <ReportsPage onStartInterviewCall={startInterviewCall} />;
      case 'recruiter-hub':
        return <RecruiterHubPage mode="hub" onAnalyseJob={handleAnalyseJob} />;
      case 'candidate-compare':
        return <RecruiterHubPage mode="compare" onAnalyseJob={handleAnalyseJob} />;
      case 'explore-jobs':
        return (
          <ExploreJobsPage
            mode="explore"
            initialSearchQuery={exploreSearchRole}
            onAnalyseJob={handleAnalyseJob}
            onSavedCountChange={setSavedJobsCount}
          />
        );
      case 'saved-jobs':
        return (
          <ExploreJobsPage
            mode="saved"
            onAnalyseJob={handleAnalyseJob}
            onSavedCountChange={setSavedJobsCount}
          />
        );
      case 'career-guidance':
        return (
          <CareerGuidancePage
            mode="guidance"
            latestReport={latestReport}
            onNavigate={setActiveView}
            onSearchJobsForRole={(roleQuery) => {
              setExploreSearchRole(roleQuery);
              setActiveView('explore-jobs');
            }}
            onOpenZiva={() => setZivaOpen(true)}
          />
        );
      case 'skill-roadmap':
        return (
          <CareerGuidancePage
            mode="roadmap"
            latestReport={latestReport}
            onNavigate={setActiveView}
            onSearchJobsForRole={(roleQuery) => {
              setExploreSearchRole(roleQuery);
              setActiveView('explore-jobs');
            }}
            onOpenZiva={() => setZivaOpen(true)}
          />
        );
      case 'profile':
        return <ProfileSettingsView mode="profile" />;
      case 'settings':
        return <ProfileSettingsView mode="settings" />;
      case 'about':
        return <AboutAppView onNavigate={setActiveView} onOpenZiva={() => setZivaOpen(true)} />;
      case 'support':
        return <SupportHubView onStartDemoCall={startInterviewCall} />;
      case 'admin':
        return <AdminDashboardView />;
      case 'privacy':
        return <PrivacyPolicyView />;
      default:
        return (
          <DashboardPage
            reportsCount={reportsCount}
            savedJobsCount={savedJobsCount}
            latestReport={latestReport}
            onNavigate={setActiveView}
            onOpenZiva={() => setZivaOpen(true)}
          />
        );
    }
  };

  return (
    <>
      <AppShell
        activeView={activeView}
        onSelectView={setActiveView}
        onOpenZiva={() => setZivaOpen(true)}
      >
        {renderWorkspaceView()}
      </AppShell>
      <ZivaWidget
        open={zivaOpen}
        onToggle={setZivaOpen}
        latestReport={latestReport}
      />
      <AiInterviewCallModal
        report={activeCallReport}
        open={callOpen}
        onClose={() => setCallOpen(false)}
        onCallCompleted={() => refreshWorkspaceCounts()}
      />
    </>
  );
}

export default function App() {
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  return (
    <ErrorBoundary>
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      <ThemeProvider>
        <AuthProvider>
          <AnveshaRouter />
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

