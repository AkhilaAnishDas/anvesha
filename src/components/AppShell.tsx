import React, { useEffect, useState } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  BookOpen,
  Bookmark,
  BrainCircuit,
  Briefcase,
  ChevronLeft,
  Compass,
  FileCheck2,
  FileText,
  FlaskConical,
  HelpCircle,
  Info,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Settings,
  Shield,
  Sparkles,
  Sun,
  User,
  Users,
  X
} from 'lucide-react';
import { AnveshaLogo } from './AnveshaLogo';
import { Footer } from './Footer';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  group: 'Common' | 'Candidate' | 'Recruiter' | 'Admin';
  isAi?: boolean;
}

interface AppShellProps {
  activeView: string;
  onSelectView: (id: string) => void;
  onOpenZiva: () => void;
  children: React.ReactNode;
}

export function AppShell({
  activeView,
  onSelectView,
  onOpenZiva,
  children
}: AppShellProps) {
  const { user, logout } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();

  // Desktop collapsible preference remembered in sessionStorage
  const [desktopCollapsed, setDesktopCollapsed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('anvesha_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    try {
      sessionStorage.setItem('anvesha_sidebar_collapsed', String(desktopCollapsed));
    } catch {
      // Ignore storage errors
    }
  }, [desktopCollapsed]);

  // Prevent background scrolling while mobile drawer is open
  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);

  const role = user?.accountType || 'candidate';
  const isAdmin =
    role === 'admin' || user?.email?.toLowerCase() === 'akhilaanish8764@gmail.com';
  const showCandidate = role === 'candidate' || role === 'both' || isAdmin;
  const showRecruiter = role === 'recruiter' || role === 'both' || isAdmin;

  const navItems: NavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, group: 'Common' },
    { id: 'profile', label: 'My Profile', icon: User, group: 'Common' },
    { id: 'ziva-workspace', label: 'ZIVA AI Assistant', icon: Sparkles, group: 'Common', isAi: true },
    ...(showCandidate
      ? [
          { id: 'skill-analysis', label: 'AI Skill Analysis', icon: BrainCircuit, group: 'Candidate' as const, isAi: true },
          { id: 'explore-jobs', label: 'Explore Jobs', icon: Briefcase, group: 'Candidate' as const },
          { id: 'career-guidance', label: 'Career Guidance', icon: Compass, group: 'Candidate' as const },
          { id: 'skill-roadmap', label: 'Skill Gap Roadmap', icon: BookOpen, group: 'Candidate' as const },
          { id: 'saved-jobs', label: 'Saved Jobs', icon: Bookmark, group: 'Candidate' as const }
        ]
      : []),
    ...(showRecruiter
      ? [
          { id: 'recruiter-hub', label: 'Recruitment Hub', icon: Users, group: 'Recruiter' as const },
          ...(!showCandidate
            ? [{ id: 'skill-analysis', label: 'AI Skill Analysis', icon: BrainCircuit, group: 'Recruiter' as const, isAi: true }]
            : []),
          { id: 'candidate-compare', label: 'Candidate Comparison', icon: BarChart3, group: 'Recruiter' as const },
          { id: 'reports', label: 'Generated Reports', icon: FileCheck2, group: 'Recruiter' as const },
          { id: 'prompt-lab', label: 'Prompt Lab', icon: FlaskConical, group: 'Recruiter' as const, isAi: true },
          { id: 'testing-module', label: '5-Candidate Tests', icon: Award, group: 'Recruiter' as const },
          { id: 'workflow', label: 'AI Workflow', icon: Activity, group: 'Recruiter' as const, isAi: true }
        ]
      : []),
    ...(!showRecruiter
      ? [
          { id: 'reports', label: 'My Reports', icon: FileText, group: 'Candidate' as const },
          { id: 'prompt-lab', label: 'Prompt Lab', icon: FlaskConical, group: 'Candidate' as const, isAi: true },
          { id: 'testing-module', label: '5-Candidate Tests', icon: Award, group: 'Candidate' as const },
          { id: 'workflow', label: 'AI Workflow', icon: Activity, group: 'Candidate' as const, isAi: true }
        ]
      : []),
    { id: 'support', label: 'Help & Support', icon: HelpCircle, group: 'Common' },
    { id: 'about', label: 'About ANVESHA', icon: Info, group: 'Common' },
    { id: 'settings', label: 'Settings', icon: Settings, group: 'Common' },
    ...(isAdmin ? [{ id: 'admin', label: 'Administration', icon: Shield, group: 'Admin' as const }] : [])
  ];

  const groups: Array<'Common' | 'Candidate' | 'Recruiter' | 'Admin'> = [
    'Common',
    'Candidate',
    'Recruiter',
    'Admin'
  ];

  const handleSelect = (id: string) => {
    if (id === 'ziva-workspace') {
      onOpenZiva();
      setMobileOpen(false);
      return;
    }
    onSelectView(id);
    setMobileOpen(false);
  };

  const currentLabel = navItems.find((n) => n.id === activeView)?.label || 'Dashboard';

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside
        aria-label="Primary Workspace Navigation"
        className={`hidden lg:flex flex-col shrink-0 border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] transition-[width] duration-200 ease-out sticky top-0 h-screen ${
          desktopCollapsed ? 'w-[74px]' : 'w-64'
        }`}
      >
        <div className="h-16 px-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <button
            type="button"
            onClick={() => onSelectView('dashboard')}
            className="cursor-pointer overflow-hidden"
          >
            <AnveshaLogo compact={desktopCollapsed} />
          </button>
          <button
            type="button"
            onClick={() => setDesktopCollapsed((c) => !c)}
            aria-label={desktopCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={desktopCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 rounded-lg border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[#C7A76C] transition-colors cursor-pointer shrink-0"
          >
            {desktopCollapsed ? <Menu className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-4 px-2.5 space-y-5">
          {groups.map((grp) => {
            const items = navItems.filter((n) => n.group === grp);
            if (items.length === 0) return null;
            return (
              <div key={grp} className="space-y-1">
                {!desktopCollapsed && (
                  <div className="px-3 pb-1 text-[11px] font-semibold tracking-wide text-[var(--text-secondary)]">
                    {grp}
                  </div>
                )}
                {items.map((item) => {
                  const Icon = item.icon;
                  const active = activeView === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelect(item.id)}
                      title={desktopCollapsed ? item.label : undefined}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer group ${
                        active
                          ? item.isAi
                            ? 'bg-[#8062D9]/15 text-[#8062D9] dark:text-[#9A80EE]'
                            : 'bg-[#0C1930] text-[#FAF8F2] dark:bg-[#C7A76C] dark:text-[#0C1930]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                      } ${desktopCollapsed ? 'justify-center px-0' : ''}`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 transition-transform duration-150 group-hover:scale-105 ${
                          item.isAi && !active ? 'text-[#8062D9] dark:text-[#9A80EE]' : ''
                        }`}
                      />
                      {!desktopCollapsed && (
                        <span className="truncate whitespace-nowrap">{item.label}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[var(--border-hairline)]">
          <button
            type="button"
            onClick={logout}
            title={desktopCollapsed ? 'Sign Out' : undefined}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer ${
              desktopCollapsed ? 'justify-center px-0' : ''
            }`}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!desktopCollapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside
            aria-label="Mobile Navigation Drawer"
            className="relative z-10 w-72 max-w-[85vw] bg-[var(--bg-surface)] h-full flex flex-col border-r border-[var(--border-hairline)] shadow-2xl"
          >
            <div className="h-16 px-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
              <AnveshaLogo />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-4">
              {groups.map((grp) => {
                const items = navItems.filter((n) => n.group === grp);
                if (items.length === 0) return null;
                return (
                  <div key={grp} className="space-y-1">
                    <div className="px-3 pb-1 text-[11px] font-semibold text-[var(--text-secondary)]">
                      {grp}
                    </div>
                    {items.map((item) => {
                      const Icon = item.icon;
                      const active = activeView === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelect(item.id)}
                          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#0C1930] text-[#FAF8F2] dark:bg-[#C7A76C] dark:text-[#0C1930]'
                              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </nav>
            <div className="p-3 border-t border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={logout}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/92 backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg border border-[var(--border-hairline)] text-[var(--text-primary)] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-xs text-[var(--text-secondary)] truncate">
                ANVESHA · {user?.accountType === 'recruiter' ? 'Recruiter Workspace' : 'Career Workspace'}
              </p>
              <h1 className="text-base sm:text-lg font-bold truncate">{currentLabel}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="p-2 rounded-lg border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => onSelectView('profile')}
              className="flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[#C7A76C] transition-colors cursor-pointer"
            >
              {user?.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.displayName}
                  className="w-7 h-7 aspect-square rounded-full object-cover"
                />
              ) : (
                <div className="w-7 h-7 rounded-full bg-[#8062D9]/15 text-[#8062D9] flex items-center justify-center text-xs font-bold">
                  {(user?.displayName || 'A').charAt(0).toUpperCase()}
                </div>
              )}
              <span className="hidden sm:inline text-xs font-semibold max-w-[130px] truncate">
                {user?.displayName}
              </span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>

        <Footer onNavigate={onSelectView} />
      </div>
    </div>
  );
}
