import { useCallback, useEffect, useState } from 'react';
import { BarChart3, BookOpen, Factory, Moon, Sun, Truck } from 'lucide-react';
import { onAuthStateChanged } from 'firebase/auth';
import { apiRequest, setMemoryDemoToken } from './lib/api';
import { auth, logOutFirebase, signInWithGoogle } from './lib/firebase';
import { t, type LanguageCode } from './lib/i18n';
import type { UserRole } from './lib/takaRules';
import type {
  ImpactPayload,
  KasaScreenRoute,
  LessonItem,
  PickupRequestItem,
  Profile,
  RecyclerHub,
  RewardsPayload,
} from './types/taka';
import { AuthPanel } from './components/AuthPanel';
import { CollectorWorkspace } from './components/CollectorWorkspace';
import { HouseholdWorkspace } from './components/HouseholdWorkspace';
import { ImpactDashboard } from './components/ImpactDashboard';
import { KasaAssistant } from './components/KasaAssistant';
import { LandingSection } from './components/LandingSection';
import { LearnRewardsView } from './components/LearnRewardsView';
import { RecyclersDirectory } from './components/RecyclersDirectory';
import {
  BottomNav,
  Button,
  DashboardSkeleton,
  Logo,
  Toast,
  type ToastMessage,
} from './components/ui';

type ActiveTab = 'pickups' | 'recyclers' | 'learn' | 'impact';

const THEME_STORAGE_KEY = 'kasasiro-theme';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('pickups');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [requests, setRequests] = useState<PickupRequestItem[]>([]);
  const [recyclers, setRecyclers] = useState<RecyclerHub[]>([]);
  const [lessons, setLessons] = useState<LessonItem[]>([]);
  const [rewards, setRewards] = useState<RewardsPayload | null>(null);
  const [impact, setImpact] = useState<ImpactPayload | null>(null);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [language, setLanguage] = useState<LanguageCode>('en');
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [openWizardSignal, setOpenWizardSignal] = useState(0);
  const [learnSubTab, setLearnSubTab] = useState<'guide' | 'rewards'>('guide');
  const [learnSubTabSignal, setLearnSubTabSignal] = useState(0);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }, [darkMode]);

  const showToast = useCallback((text: string, tone: 'success' | 'error' = 'success') => {
    const id = Date.now();
    setToast({ id, text, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 4500);
  }, []);

  const refreshAllData = useCallback(async () => {
    try {
      const [pickupsRes, recyclersRes, learnRes, rewardsRes, impactRes] =
        await Promise.all([
          apiRequest<{ requests: PickupRequestItem[] }>('/api/pickups'),
          apiRequest<{ recyclers: RecyclerHub[] }>('/api/recyclers'),
          apiRequest<{ lessons: LessonItem[] }>('/api/learn'),
          apiRequest<RewardsPayload>('/api/rewards'),
          apiRequest<ImpactPayload>('/api/impact'),
        ]);

      setRequests(pickupsRes.requests);
      setRecyclers(recyclersRes.recyclers);
      setLessons(learnRes.lessons);
      setRewards(rewardsRes);
      setImpact(impactRes);
      setLoadError(null);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Unable to reach Kasasiro Connect server.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const syncSignedInProfile = useCallback(async () => {
    try {
      const me = await apiRequest<{ profile: Profile }>('/api/auth/me');
      setProfile(me.profile);
      setLanguage(me.profile.language === 'lg' ? 'lg' : 'en');
    } catch {
      setProfile(null);
    }
  }, []);

  const handleDemoLogin = useCallback(
    async (demoKey: 'household' | 'collector' | 'recycler') => {
      setAuthError(null);
      setAuthBusy(true);
      try {
        const res = await apiRequest<{ token: string; profile: Profile }>(
          '/api/auth/demo',
          {
            method: 'POST',
            body: JSON.stringify({ demoKey }),
          },
        );
        setMemoryDemoToken(res.token);
        setProfile(res.profile);
        setLanguage(res.profile.language === 'lg' ? 'lg' : 'en');
        setAuthModalOpen(false);
        setActiveTab(demoKey === 'recycler' ? 'recyclers' : 'pickups');
        await refreshAllData();
        showToast(`Signed in as ${res.profile.fullName} (${res.profile.role})`);
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Demo sign-in failed.');
      } finally {
        setAuthBusy(false);
      }
    },
    [refreshAllData, showToast],
  );

  const handlePhoneQuickStart = async (payload: {
    phone: string;
    fullName: string;
    role: 'household' | 'collector' | 'recycler';
    area: string;
  }) => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await apiRequest<{ token: string; profile: Profile }>(
        '/api/auth/demo',
        {
          method: 'POST',
          body: JSON.stringify({ demoKey: payload.role }),
        },
      );
      setMemoryDemoToken(res.token);

      const updated = await apiRequest<{ profile: Profile }>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          phone: payload.phone,
          fullName: payload.fullName || res.profile.fullName,
          area: payload.area || res.profile.area,
          role: payload.role,
        }),
      });
      setProfile(updated.profile);
      setLanguage(updated.profile.language === 'lg' ? 'lg' : 'en');
      setAuthModalOpen(false);
      setActiveTab(payload.role === 'recycler' ? 'recyclers' : 'pickups');
      await refreshAllData();
      showToast(`Welcome to Kasasiro Connect, ${updated.profile.fullName}!`);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to start with phone number.');
    } finally {
      setAuthBusy(false);
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        setMemoryDemoToken(null);
        await syncSignedInProfile();
      }
      await refreshAllData();
    });

    if (autostart) {
      void handleDemoLogin('household');
    } else {
      void refreshAllData();
    }

    return () => unsubscribe();
  }, [handleDemoLogin, refreshAllData, syncSignedInProfile]);

  const handleGoogleLogin = async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      setMemoryDemoToken(null);
      await signInWithGoogle();
      await syncSignedInProfile();
      await refreshAllData();
      setAuthModalOpen(false);
      showToast('Signed in with Google');
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Google sign-in popup was closed or blocked. Use Phone Quick Start or a Demo role.',
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleUpdateProfile = async (updates: {
    fullName: string;
    phone: string;
    role: UserRole;
    area: string;
    language: 'en' | 'lg';
  }) => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await apiRequest<{ profile: Profile }>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify(updates),
      });
      setProfile(res.profile);
      setLanguage(res.profile.language === 'lg' ? 'lg' : 'en');
      setAuthModalOpen(false);
      await refreshAllData();
      showToast('Profile settings updated');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not update preferences.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    setAuthBusy(true);
    try {
      setMemoryDemoToken(null);
      await logOutFirebase();
      setProfile(null);
      setAuthModalOpen(false);
      setActiveTab('pickups');
      await refreshAllData();
      showToast('Signed out');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleCreatePickup = async (payload: {
    wasteType: string;
    estimatedKg: number;
    area: string;
    parishNote: string;
    preferredTime: string;
    lat: number;
    lng: number;
    isSorted: boolean;
    photoUrl: string;
  }) => {
    await apiRequest('/api/pickups', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await refreshAllData();
    showToast('Pickup request posted for nearby Kampala collectors!');
  };

  const handleCancelPickup = async (id: number) => {
    await apiRequest(`/api/pickups/${id}/cancel`, { method: 'PATCH' });
    await refreshAllData();
    showToast('Pickup request cancelled');
  };

  const handleAcceptPickup = async (id: number) => {
    await apiRequest(`/api/pickups/${id}/accept`, { method: 'PATCH' });
    await refreshAllData();
    showToast('Pickup accepted! Household notified.');
  };

  const handleCompletePickup = async (
    id: number,
    payload: {
      actualKg: number;
      sortedVerified: boolean;
      recyclerId: number | null;
      collectorNotes: string;
    },
  ) => {
    await apiRequest(`/api/pickups/${id}/collect`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    await syncSignedInProfile();
    await refreshAllData();
    showToast('Pickup weighed & marked collected!');
  };

  const handleSaveMaterial = async (payload: {
    wasteType: string;
    pricePerKgUgx: number;
    minKg: number;
    notes: string;
  }) => {
    await apiRequest('/api/recyclers/materials', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await refreshAllData();
    showToast('Buying rate saved to Kampala directory');
  };

  const handleSubmitQuiz = async (lessonId: number, answers: number[]) => {
    const res = await apiRequest<{
      score: number;
      total: number;
      passed: boolean;
      bonusAwarded: number;
      alreadyCompleted: boolean;
      newPointsBalance: number;
      feedback: Array<{
        questionId: number;
        correct: boolean;
        correctIndex: number;
        explanation: string;
      }>;
    }>('/api/learn/quiz', {
      method: 'POST',
      body: JSON.stringify({ lessonId, answers }),
    });
    await syncSignedInProfile();
    await refreshAllData();
    if (res.passed && res.bonusAwarded > 0) {
      showToast(`Quiz passed! +${res.bonusAwarded} points earned.`);
    }
    return res;
  };

  const handleRedeemPerk = async (perkId: string, recipientNote: string) => {
    const res = await apiRequest<{
      redemption: { voucherCode: string; perkTitle: string };
      newPointsBalance: number;
    }>('/api/rewards/redeem', {
      method: 'POST',
      body: JSON.stringify({ perkId, recipientNote }),
    });
    await syncSignedInProfile();
    await refreshAllData();
    showToast(`Voucher issued: ${res.redemption.voucherCode}`);
    return res;
  };

  const toggleLanguage = async () => {
    const nextLang: LanguageCode = language === 'en' ? 'lg' : 'en';
    setLanguage(nextLang);
    if (profile) {
      try {
        const res = await apiRequest<{ profile: Profile }>('/api/auth/profile', {
          method: 'PUT',
          body: JSON.stringify({ language: nextLang }),
        });
        setProfile(res.profile);
      } catch {
        // Keep local toggle
      }
    }
  };

  const selectTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    shortLabel: string;
    icon: typeof Truck;
  }> = [
    { id: 'pickups', label: t(language, 'navPickups'), shortLabel: 'Pickups', icon: Truck },
    { id: 'recyclers', label: t(language, 'navRecyclers'), shortLabel: 'Recyclers', icon: Factory },
    { id: 'learn', label: t(language, 'navLearn'), shortLabel: 'Learn', icon: BookOpen },
    { id: 'impact', label: t(language, 'navImpact'), shortLabel: 'Impact', icon: BarChart3 },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAF5] dark:bg-[#0b120e] text-[#1F2937] dark:text-slate-100 pb-20 md:pb-8">
      {/* 3-Zone Sticky Header (56px high for <= 15% combined sticky height on 360px mobile) */}
      <header className="sticky top-0 z-30 h-14 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border-b border-[#DDE5D7] dark:border-slate-800">
        <div className="max-w-7xl mx-auto h-full px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
          {/* Zone 1: Brand SVG Logo + Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              selectTab('pickups');
            }}
            className="inline-flex items-center min-w-0 whitespace-nowrap shrink-0"
          >
            <Logo size="sm" />
          </a>

          {/* Zone 2: 4 Single-line Navigation Links (Desktop / Tablet) */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-3.5 lg:gap-6 text-xs lg:text-sm font-medium"
          >
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                aria-current={activeTab === item.id ? 'page' : undefined}
                className={`min-h-[40px] py-1 border-b-2 whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === item.id
                    ? 'border-[#1B7F3B] dark:border-[#FFC72C] text-[#1F2937] dark:text-slate-100 font-semibold'
                    : 'border-transparent text-[#4B5563] dark:text-slate-400 hover:text-[#1F2937] dark:hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Dark Mode Toggle + Single Account Action */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-[#DDE5D7] dark:border-slate-700 text-[#1F2937] dark:text-[#FFC72C] hover:border-[#1B7F3B] cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <Button
              variant="primary"
              onClick={() => setAuthModalOpen(true)}
              className="min-h-[40px] px-2.5 sm:px-3.5 py-1.5 text-xs sm:text-sm capitalize max-w-[110px] sm:max-w-none truncate"
            >
              {profile ? (
                <>
                  <span className="truncate">{profile.fullName.split(' ')[0]}</span>
                  <span className="hidden lg:inline"> · {profile.role}</span>
                </>
              ) : (
                'Sign In'
              )}
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-6">
        {loadError && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-[#FCECE5] dark:bg-orange-950/60 border border-[#D9622B] text-sm text-[#7C2D12] dark:text-orange-200 flex items-center justify-between gap-4"
          >
            <span>{loadError}</span>
            <Button variant="secondary" onClick={() => refreshAllData()} className="min-h-[40px]">
              Retry
            </Button>
          </div>
        )}

        {/* Active Role Context Bar (when signed in) */}
        {profile && (
          <section className="bg-white dark:bg-slate-900 border border-[#DDE5D7] dark:border-slate-800 rounded-2xl px-4 sm:px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center justify-between sm:justify-start gap-3 text-xs sm:text-sm text-[#4B5563] dark:text-slate-400">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="font-semibold text-[#1F2937] dark:text-slate-100">
                  {profile.fullName}
                </span>
                <span className="capitalize">({profile.role})</span>
                <span>{profile.area}</span>
              </div>
              <span className="font-mono-num font-bold text-[#1B7F3B] dark:text-emerald-400 whitespace-nowrap shrink-0">
                {profile.points.toLocaleString()} pts
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={toggleLanguage}
                className="min-h-[40px] px-3 py-1 rounded-xl border border-[#DDE5D7] dark:border-slate-700 text-xs font-semibold text-[#1F2937] dark:text-slate-200 hover:border-[#1B7F3B] cursor-pointer whitespace-nowrap"
              >
                {language === 'en' ? 'EN · Luganda' : 'LG · English'}
              </button>
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="min-h-[40px] px-3 py-1 rounded-xl border border-[#DDE5D7] dark:border-slate-700 text-xs font-semibold text-[#1F2937] dark:text-slate-200 hover:border-[#1B7F3B] cursor-pointer whitespace-nowrap"
              >
                Switch Role / Account
              </button>
            </div>
          </section>
        )}

        {loading ? (
          <DashboardSkeleton />
        ) : (
          <>
            {activeTab === 'pickups' &&
              (!profile ? (
                <LandingSection
                  impact={impact}
                  language={language}
                  busy={authBusy}
                  onDemoLogin={handleDemoLogin}
                  onOpenAuth={() => setAuthModalOpen(true)}
                />
              ) : profile.role === 'collector' ? (
                <CollectorWorkspace
                  profile={profile}
                  requests={requests}
                  recyclers={recyclers}
                  language={language}
                  onAcceptPickup={handleAcceptPickup}
                  onCompletePickup={handleCompletePickup}
                  onOpenAuth={() => setAuthModalOpen(true)}
                />
              ) : (
                <HouseholdWorkspace
                  profile={profile}
                  requests={requests}
                  lessons={lessons}
                  language={language}
                  onCreatePickup={handleCreatePickup}
                  onCancelPickup={handleCancelPickup}
                  onOpenAuth={() => setAuthModalOpen(true)}
                  onGoToLearn={() => selectTab('learn')}
                  openWizardSignal={openWizardSignal}
                />
              ))}

            {activeTab === 'recyclers' && (
              <RecyclersDirectory
                profile={profile}
                recyclers={recyclers}
                onSaveMaterial={handleSaveMaterial}
              />
            )}

            {activeTab === 'learn' && (
              <LearnRewardsView
                profile={profile}
                lessons={lessons}
                rewards={rewards}
                language={language}
                onSubmitQuiz={handleSubmitQuiz}
                onRedeemPerk={handleRedeemPerk}
                onOpenAuth={() => setAuthModalOpen(true)}
                requestedSubTab={learnSubTab}
                subTabSignal={learnSubTabSignal}
              />
            )}

            {activeTab === 'impact' && (
              <ImpactDashboard
                impact={impact}
                onShareSuccess={(msg) => showToast(msg)}
              />
            )}
          </>
        )}
      </main>

      <footer className="max-w-7xl w-full mx-auto px-4 sm:px-6 pt-4 pb-6 border-t border-[#DDE5D7] dark:border-slate-800 text-xs text-[#4B5563] dark:text-slate-400 flex flex-wrap items-center justify-between gap-3">
        <span>Kasasiro Connect · Sort it. Send it. Earn from it.</span>
        <span>OpenStreetMap &amp; Leaflet · English &amp; Luganda [Luganda review]</span>
      </footer>

      <BottomNav
        activeId={activeTab}
        onSelect={selectTab}
        items={navItems.map((item) => {
          const Icon = item.icon;
          return {
            id: item.id,
            label: item.shortLabel,
            icon: <Icon className="w-5 h-5" aria-hidden="true" />,
          };
        })}
      />

      <AuthPanel
        isOpen={authModalOpen}
        currentProfile={profile}
        busy={authBusy}
        error={authError}
        onClose={() => setAuthModalOpen(false)}
        onDemoLogin={handleDemoLogin}
        onPhoneQuickStart={handlePhoneQuickStart}
        onGoogleLogin={handleGoogleLogin}
        onUpdateProfile={handleUpdateProfile}
        onLogout={handleLogout}
      />

      <KasaAssistant
        profile={profile}
        activeScreen={activeTab}
        appLanguage={language}
        onToast={(msg) => showToast(msg)}
        onNavigate={(screen: KasaScreenRoute) => {
          if (screen === 'auth') {
            setAuthModalOpen(true);
            return;
          }
          if (screen === 'pickup_wizard') {
            selectTab('pickups');
            if (!profile) {
              setAuthModalOpen(true);
            } else {
              setOpenWizardSignal((n) => n + 1);
            }
            return;
          }
          if (screen === 'rewards') {
            setLearnSubTab('rewards');
            setLearnSubTabSignal((n) => n + 1);
            selectTab('learn');
            return;
          }
          if (screen === 'learn') {
            setLearnSubTab('guide');
            setLearnSubTabSignal((n) => n + 1);
            selectTab('learn');
            return;
          }
          selectTab(screen);
        }}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
