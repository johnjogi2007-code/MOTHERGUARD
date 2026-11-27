import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Beneficiary,
  DailyWellnessLog,
  Language,
  MotherguardDb,
  ScreenId,
  SosContactDelivery,
  UserRole,
} from './types/motherguard';
import * as db from './services/db';
import {
  flushOfflineSmsQueue,
  getOfflineSmsQueueCount,
  normalizeIndianPhone,
  sendSms,
} from './services/sms';
import { getTranslations } from './services/i18n';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { MgIcon, MgLogo } from './components/mg/MgIcon';
import { OfflineBanner } from './components/mg/OfflineBanner';
import { PWAInstallButton } from './components/mg/PWAInstallButton';
import { LoginScreen } from './components/mg/LoginScreen';
import { DashboardScreen } from './components/mg/DashboardScreen';
import { SosScreen } from './components/mg/SosScreen';
import { BeneficiariesScreen } from './components/mg/BeneficiariesScreen';
import { PregnancyHealthScreen } from './components/mg/PregnancyHealthScreen';
import { ChildGrowthScreen } from './components/mg/ChildGrowthScreen';
import { VaccinationsScreen } from './components/mg/VaccinationsScreen';
import { NearbyCentresScreen } from './components/mg/NearbyCentresScreen';
import { AiAssistantScreen } from './components/mg/AiAssistantScreen';
import { SmsOutboxScreen } from './components/mg/SmsOutboxScreen';
import { SettingsScreen } from './components/mg/SettingsScreen';
import { SmsRetryToast } from './components/mg/SmsRetryToast';
import { AboutScreen } from './components/mg/AboutScreen';
import { WellnessScreen } from './components/mg/WellnessScreen';

function readFullSnapshot(): MotherguardDb {
  return {
    beneficiaries: db.getBeneficiaries(),
    maternalRecords: db.getMaternalRecords(),
    checkups: db.getCheckups(),
    nutritionLogs: db.getNutritionLogs(),
    children: db.getChildren(),
    growthRecords: db.getGrowthRecords(),
    growthPhotos: db.getGrowthPhotos(),
    vaccinations: db.getVaccinations(),
    trustedContacts: db.getTrustedContacts(),
    sosEvents: db.getSosEvents(),
    smsOutbox: db.getSmsOutbox(),
    centres: db.getNearbyCentres(),
    milestones: db.getMilestones(),
    phoneSecurity: db.getPhoneSecurity(),
    wellnessProfiles: db.getWellnessProfiles(),
    dietPlans: db.getDietPlans(),
    exercisePlans: db.getExercisePlans(),
    dailyLogs: db.getDailyWellnessLogs(),
    kickSessions: db.getKickSessions(),
    badges: db.getWellnessBadges(),
    calendarNotes: db.getCalendarNotes(),
  };
}

export function App() {
  const [language, setLanguage] = useState<Language>('en');
  const [loggedIn, setLoggedIn] = useState<boolean>(false);
  const [role, setRole] = useState<UserRole>('beneficiary');
  const [activeBeneficiaryId, setActiveBeneficiaryId] = useState<string>('ben-1');
  const [activeChildId, setActiveChildId] = useState<string>('ch-1');
  const [activeScreen, setActiveScreen] = useState<ScreenId>('dashboard');
  const [scrollToMilestonesSignal, setScrollToMilestonesSignal] = useState<number>(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);
  const [offlineSyncNotice, setOfflineSyncNotice] = useState<string | null>(null);
  const [queuedSmsCount, setQueuedSmsCount] = useState<number>(() => getOfflineSmsQueueCount());
  const [sosDeliveries, setSosDeliveries] = useState<SosContactDelivery[]>([]);
  const [lastSosPayloads, setLastSosPayloads] = useState<
    Record<string, { phone: string; recipientName: string; message: string }>
  >({});
  const [state, setState] = useState<MotherguardDb>(() => readFullSnapshot());
  const bannerTimerRef = useRef<number | null>(null);
  const offlineTimerRef = useRef<number | null>(null);

  const isOnline = useOnlineStatus();
  const t = getTranslations(language);

  const refreshState = useCallback(() => {
    setState(readFullSnapshot());
    setQueuedSmsCount(getOfflineSmsQueueCount());
  }, []);

  const handleUpdateDailyLog = useCallback(
    (beneficiaryId: string, date: string, patch: Partial<DailyWellnessLog>) => {
      db.upsertDailyWellnessLog(beneficiaryId, date, patch);
      refreshState();
    },
    [refreshState]
  );

  useEffect(() => {
    const syncQueueCount = () => setQueuedSmsCount(getOfflineSmsQueueCount());
    const syncOutbox = () => refreshState();
    window.addEventListener('motherguard:offline-queue-changed', syncQueueCount);
    window.addEventListener('motherguard:sms-outbox-changed', syncOutbox);
    return () => {
      window.removeEventListener('motherguard:offline-queue-changed', syncQueueCount);
      window.removeEventListener('motherguard:sms-outbox-changed', syncOutbox);
      if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
      if (offlineTimerRef.current) window.clearTimeout(offlineTimerRef.current);
    };
  }, [refreshState]);

  useEffect(() => {
    if (!isOnline) return;
    if (getOfflineSmsQueueCount() === 0) return;
    flushOfflineSmsQueue().then((synced) => {
      if (synced > 0) {
        refreshState();
        setOfflineSyncNotice(
          `Connection restored — automatically synced ${synced} queued offline SMS ${synced === 1 ? 'alert' : 'alerts'}.`
        );
        if (offlineTimerRef.current) window.clearTimeout(offlineTimerRef.current);
        offlineTimerRef.current = window.setTimeout(() => setOfflineSyncNotice(null), 5000);
      }
    });
  }, [isOnline, refreshState]);

  const activeBeneficiary =
    state.beneficiaries.find((b) => b.id === activeBeneficiaryId) || state.beneficiaries[0];

  const handleLogin = (
    chosenRole: UserRole,
    beneficiaryId?: string,
    otpUser?: { name: string; phone: string }
  ) => {
    setRole(chosenRole);
    if (otpUser) {
      const normalized = normalizeIndianPhone(otpUser.phone);
      db.savePhoneSecurity({
        ownerName: otpUser.name,
        phone: normalized,
        verified: true,
        verifiedAt: db.formatLocalDateTime(new Date()),
        smsAlertsEnabled: true,
      });
      const existingBen = state.beneficiaries.find(
        (b) => b.phone.replace(/\D/g, '').slice(-10) === normalized.replace(/\D/g, '').slice(-10)
      );
      if (existingBen) {
        setActiveBeneficiaryId(existingBen.id);
        const linkedChild = state.children.find((c) => c.beneficiaryId === existingBen.id);
        if (linkedChild) setActiveChildId(linkedChild.id);
      } else {
        const createdBen = db.addBeneficiary({
          name: otpUser.name,
          phone: normalized,
          age: 26,
          bloodGroup: 'O+',
          category: 'pregnant',
          pregnancyWeek: 24,
          dueDate: db.formatLocalDate(new Date(Date.now() + 112 * 86400_000)),
          allergies: 'None reported',
          anganwadiCentre: 'ICDS Kacheripady Model Anganwadi #14',
          ward: 'Ward 14 — Kacheripady',
          guardianName: otpUser.name,
        });
        setActiveBeneficiaryId(createdBen.id);
      }
      refreshState();
    } else if (beneficiaryId) {
      setActiveBeneficiaryId(beneficiaryId);
      const linkedChild = state.children.find((c) => c.beneficiaryId === beneficiaryId);
      if (linkedChild) setActiveChildId(linkedChild.id);
    }
    setLoggedIn(true);
    setActiveScreen('dashboard');
  };

  const handleSignOut = () => {
    setLoggedIn(false);
    setMobileMenuOpen(false);
    setBannerNotice(null);
    setSosDeliveries([]);
    setLastSosPayloads({});
  };

  const handleResetDemo = () => {
    const fresh = db.resetDemoData();
    setState(fresh);
    setActiveBeneficiaryId(fresh.beneficiaries[0]?.id || 'ben-1');
    setActiveChildId(fresh.children[0]?.id || 'ch-1');
    setSosDeliveries([]);
    setLastSosPayloads({});
    setMobileMenuOpen(false);
    setBannerNotice(t.resetConfirm);
    if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = window.setTimeout(() => setBannerNotice(null), 3500);
  };

  const handleTriggerSosConfirmed = useCallback(
    (payload: {
      latitude: number;
      longitude: number;
      mapsUrl: string;
      healthSummary: string;
      triggeredByName: string;
      triggeredByRole: UserRole;
    }) => {
      const contacts = db.getTrustedContacts();
      const verifiedPhone = db.getPhoneSecurity();
      const now = new Date();

      const targets = [...contacts];
      if (
        verifiedPhone.verified &&
        verifiedPhone.phone &&
        !targets.some(
          (c) =>
            c.phone.replace(/\D/g, '').slice(-10) === verifiedPhone.phone.replace(/\D/g, '').slice(-10)
        )
      ) {
        targets.push({
          id: 'verified-self',
          name: verifiedPhone.ownerName || 'Connected Phone',
          relation: 'Verified Handset',
          phone: verifiedPhone.phone,
          priority: 'primary',
        });
      }

      db.addSosEvent({
        triggeredByName: payload.triggeredByName,
        triggeredByRole: payload.triggeredByRole,
        timestamp: db.formatLocalDateTime(now),
        latitude: payload.latitude,
        longitude: payload.longitude,
        mapsUrl: payload.mapsUrl,
        healthSummary: payload.healthSummary,
        recipientsCount: targets.length,
        status: 'dispatched',
      });
      refreshState();

      const sosText = `EMERGENCY SOS from ${payload.triggeredByName}! Live location: ${payload.mapsUrl} | Health Info: ${payload.healthSummary}`;
      const payloadMap: Record<string, { phone: string; recipientName: string; message: string }> = {};
      const initialDeliveries: SosContactDelivery[] = targets.map((c) => {
        const normalized = normalizeIndianPhone(c.phone);
        payloadMap[c.id] = {
          phone: normalized,
          recipientName: `${c.name} (${c.relation})`,
          message: sosText,
        };
        return {
          contactId: c.id,
          contactName: c.name,
          relation: c.relation,
          phone: normalized,
          status: 'sending',
        };
      });
      setLastSosPayloads(payloadMap);
      setSosDeliveries(initialDeliveries);

      targets.forEach((contact, index) => {
        const isLast = index === targets.length - 1;
        sendSms(contact.phone, sosText, {
          recipientName: `${contact.name} (${contact.relation})`,
          category: 'sos',
          silentToast: !isLast,
        }).then((res) => {
          setSosDeliveries((prev) =>
            prev.map((d) =>
              d.contactId === contact.id
                ? {
                    ...d,
                    phone: res.to,
                    status: res.ok ? 'sent' : 'failed',
                    sid: res.sid,
                    error: res.error,
                  }
                : d
            )
          );
          refreshState();
        });
      });
    },
    [refreshState]
  );

  const handleRetrySosContact = useCallback(
    async (contactId: string) => {
      const info = lastSosPayloads[contactId];
      if (!info) return;
      setSosDeliveries((prev) =>
        prev.map((d) =>
          d.contactId === contactId ? { ...d, status: 'sending', error: undefined } : d
        )
      );
      const res = await sendSms(info.phone, info.message, {
        recipientName: info.recipientName,
        category: 'sos',
      });
      setSosDeliveries((prev) =>
        prev.map((d) =>
          d.contactId === contactId
            ? {
                ...d,
                status: res.ok ? 'sent' : 'failed',
                sid: res.sid,
                error: res.error,
              }
            : d
        )
      );
      refreshState();
    },
    [lastSosPayloads, refreshState]
  );

  const handleRegisterBeneficiary = (
    data: Omit<Beneficiary, 'id' | 'registeredAt'>,
    childExtra?: { childName: string; childAgeMonths: number; childGender: 'girl' | 'boy' }
  ) => {
    const createdBen = db.addBeneficiary(data);
    if (childExtra) {
      const createdChild = db.addChild({
        beneficiaryId: createdBen.id,
        name: childExtra.childName,
        dob: db.formatLocalDate(
          new Date(Date.now() - childExtra.childAgeMonths * 30 * 86400_000)
        ),
        ageMonths: childExtra.childAgeMonths,
        gender: childExtra.childGender,
        motherName: createdBen.name,
        motherPhone: createdBen.phone,
      });
      db.addVaccination({
        childId: createdChild.id,
        vaccineName: 'Pentavalent / MR Routine UIP Check',
        dueAgeLabel: `${childExtra.childAgeMonths} Months`,
        dueDate: db.formatLocalDate(new Date(Date.now() + 14 * 86400_000)),
        status: 'due_soon',
        centreName: createdBen.anganwadiCentre,
      });
      setActiveChildId(createdChild.id);
    }
    refreshState();
  };

  if (!loggedIn) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F8F7F2]">
        <OfflineBanner
          isOnline={isOnline}
          queuedCount={queuedSmsCount}
          syncNotice={offlineSyncNotice}
        />
        <div className="flex-1">
          <LoginScreen
            language={language}
            onLanguageChange={setLanguage}
            beneficiaries={state.beneficiaries}
            onLogin={handleLogin}
          />
        </div>
      </div>
    );
  }

  const navItems: Array<{ id: ScreenId; label: string; icon: string; roles: UserRole[] }> = [
    { id: 'dashboard', label: t.nav.dashboard, icon: 'layout', roles: ['beneficiary', 'worker', 'admin'] },
    { id: 'wellness', label: t.nav.wellness, icon: 'apple', roles: ['beneficiary', 'worker', 'admin'] },
    { id: 'sos', label: t.nav.sos, icon: 'siren', roles: ['beneficiary', 'worker', 'admin'] },
    { id: 'beneficiaries', label: t.nav.beneficiaries, icon: 'users', roles: ['worker', 'admin', 'beneficiary'] },
    { id: 'pregnancy', label: t.nav.pregnancy, icon: 'heart', roles: ['beneficiary', 'worker', 'admin'] },
    { id: 'growth', label: t.nav.growth, icon: 'trending-up', roles: ['beneficiary', 'worker', 'admin'] },
    { id: 'vaccinations', label: t.nav.vaccinations, icon: 'syringe', roles: ['beneficiary', 'worker', 'admin'] },
    { id: 'centres', label: t.nav.centres, icon: 'map-pin', roles: ['beneficiary', 'worker', 'admin'] },
    { id: 'ai', label: t.nav.ai, icon: 'cpu', roles: ['beneficiary', 'worker', 'admin'] },
    { id: 'sms', label: t.nav.sms, icon: 'message', roles: ['worker', 'admin', 'beneficiary'] },
    { id: 'settings', label: t.nav.settings, icon: 'wrench', roles: ['beneficiary', 'worker', 'admin'] },
    { id: 'about', label: t.nav.about, icon: 'layers', roles: ['beneficiary', 'worker', 'admin'] },
  ];

  const visibleNav = navItems.filter((item) => item.roles.includes(role));

  const navigate = (screen: ScreenId) => {
    setActiveScreen(screen);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenMilestonesSection = (childId: string) => {
    setActiveChildId(childId);
    setActiveScreen('growth');
    setMobileMenuOpen(false);
    setScrollToMilestonesSignal((n) => n + 1);
  };

  return (
    <div className="min-h-screen bg-[#F8F7F2] text-[#122337] flex flex-col">
      {/* Top Bar — 3 Clean Zones */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#CCDCE1] px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="lg:hidden px-3 py-2 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-xs font-bold text-[#122337] cursor-pointer"
          >
            {mobileMenuOpen ? 'Close' : 'Menu'}
          </button>
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="cursor-pointer flex items-center"
            aria-label="Go to Dashboard"
          >
            <MgLogo className="h-9 sm:h-10 w-auto" />
          </button>
        </div>

        <nav className="hidden xl:flex items-center gap-5 text-sm font-semibold text-[#526270]">
          {(['dashboard', 'wellness', 'beneficiaries', 'growth', 'vaccinations', 'centres', 'about'] as ScreenId[]).map(
            (id) => {
              const item = navItems.find((n) => n.id === id)!;
              const isActive = activeScreen === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => navigate(id)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'border-[#1C9B91] text-[#122337] font-bold'
                      : 'border-transparent hover:text-[#122337]'
                  }`}
                >
                  {item.label}
                </button>
              );
            }
          )}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <PWAInstallButton />
          <button
            type="button"
            onClick={() => navigate('sos')}
            className="px-4 py-2 rounded-xl bg-[#EE7869] hover:bg-[#D65141] text-white text-xs sm:text-sm font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            SOS
          </button>
        </div>
      </header>

      <OfflineBanner
        isOnline={isOnline}
        queuedCount={queuedSmsCount}
        syncNotice={offlineSyncNotice}
      />

      {/* Mobile Dropdown Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-white border-b border-[#CCDCE1] px-4 py-4 space-y-3 z-20">
          <div className="grid grid-cols-2 gap-2">
            {visibleNav.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`p-3 rounded-xl text-left text-xs font-bold flex items-center gap-2 cursor-pointer ${
                  activeScreen === item.id
                    ? 'bg-[#DCF4EE] text-[#122337] border border-[#1C9B91]'
                    : 'bg-[#F8F7F2] text-[#122337]'
                }`}
              >
                <MgIcon name={item.icon} className="w-4 h-4" />
                <span className="truncate">{item.label}</span>
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-[#E5EEF1]">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  language === 'en' ? 'bg-[#122337] text-white' : 'bg-[#F8F7F2] text-[#122337]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLanguage('ml')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  language === 'ml' ? 'bg-[#122337] text-white' : 'bg-[#F8F7F2] text-[#122337]'
                }`}
              >
                മലയാളം
              </button>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="px-3 py-1.5 rounded-lg bg-[#F8F7F2] border border-[#CCDCE1] text-xs font-bold text-[#122337] cursor-pointer"
            >
              {t.signOut}
            </button>
          </div>
        </div>
      )}

      {/* Workspace Body */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto flex">
        <aside className="hidden lg:flex flex-col justify-between w-64 shrink-0 bg-white border-r border-[#CCDCE1] p-4">
          <div className="space-y-1.5">
            <div className="px-3 py-2.5 mb-2 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1]">
              <p className="text-xs font-bold text-[#1C9B91]">{t.roles[role]}</p>
              {role === 'beneficiary' && activeBeneficiary && (
                <p className="text-xs text-[#526270] truncate mt-0.5">{activeBeneficiary.name}</p>
              )}
            </div>

            {visibleNav.map((item) => {
              const isActive = activeScreen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-3 transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#DCF4EE] text-[#122337] font-bold'
                      : 'text-[#526270] hover:bg-[#F8F7F2] hover:text-[#122337]'
                  }`}
                >
                  <MgIcon name={item.icon} className="w-5 h-5" />
                  <span className="truncate">{item.label}</span>
                  {item.id === 'sms' && state.smsOutbox.length > 0 && (
                    <span className="ml-auto text-xs font-bold text-[#1C9B91] tabular-nums">
                      {state.smsOutbox.length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="pt-4 mt-4 border-t border-[#E5EEF1] space-y-2">
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1]">
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  language === 'en' ? 'bg-[#122337] text-white' : 'text-[#526270]'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLanguage('ml')}
                className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  language === 'ml' ? 'bg-[#122337] text-white' : 'text-[#526270]'
                }`}
              >
                മലയാളം
              </button>
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              className="w-full py-2.5 px-3 rounded-xl bg-[#F8F7F2] hover:bg-[#DCF4EE] border border-[#CCDCE1] text-xs font-bold text-[#122337] cursor-pointer"
            >
              {t.signOut}
            </button>
          </div>
        </aside>

        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10 space-y-4">
          {bannerNotice && (
            <div className="p-3.5 rounded-xl bg-[#DCF4EE] border border-[#1C9B91] text-sm font-bold text-[#122337]">
              {bannerNotice}
            </div>
          )}

          {activeScreen === 'dashboard' && (
            <DashboardScreen
              role={role}
              language={language}
              activeBeneficiary={activeBeneficiary}
              activeChildId={activeChildId}
              onSelectChild={setActiveChildId}
              beneficiaries={state.beneficiaries}
              checkups={state.checkups}
              childrenList={state.children}
              growthRecords={state.growthRecords}
              milestones={state.milestones}
              vaccinations={state.vaccinations}
              trustedContacts={state.trustedContacts}
              sosEvents={state.sosEvents}
              smsOutbox={state.smsOutbox}
              phoneSecurity={state.phoneSecurity}
              wellnessProfiles={state.wellnessProfiles}
              dietPlans={state.dietPlans}
              exercisePlans={state.exercisePlans}
              dailyLogs={state.dailyLogs}
              onUpdateDailyLog={handleUpdateDailyLog}
              onNavigate={navigate}
              onOpenMilestonesSection={handleOpenMilestonesSection}
              onResetDemo={handleResetDemo}
            />
          )}

          {activeScreen === 'wellness' && (
            <WellnessScreen
              language={language}
              role={role}
              activeBeneficiary={activeBeneficiary}
              beneficiaries={state.beneficiaries}
              checkups={state.checkups}
              childrenList={state.children}
              vaccinations={state.vaccinations}
              phoneSecurity={state.phoneSecurity}
              wellnessProfiles={state.wellnessProfiles}
              dietPlans={state.dietPlans}
              exercisePlans={state.exercisePlans}
              dailyLogs={state.dailyLogs}
              kickSessions={state.kickSessions}
              badges={state.badges}
              calendarNotes={state.calendarNotes}
              onSaveWellnessProfile={(p) => {
                db.saveWellnessProfile(p);
                refreshState();
              }}
              onSwapMeal={(beneficiaryId, dayIndex, slot, newMeal) => {
                db.swapMealInDietPlan(beneficiaryId, dayIndex, slot, newMeal);
                refreshState();
              }}
              onUpdateDailyLog={handleUpdateDailyLog}
              onAddKickSession={(session) => {
                db.addKickSession(session);
                refreshState();
              }}
              onAddCalendarNote={(note) => {
                db.addCalendarNote(note);
                refreshState();
              }}
              onToggleNoteDone={(id) => {
                db.toggleCalendarNoteDone(id);
                refreshState();
              }}
              onDeleteNote={(id) => {
                db.deleteCalendarNote(id);
                refreshState();
              }}
              onSmsLogged={refreshState}
            />
          )}

          {activeScreen === 'sos' && (
            <SosScreen
              language={language}
              role={role}
              activeBeneficiary={activeBeneficiary}
              trustedContacts={state.trustedContacts}
              sosEvents={state.sosEvents}
              sosDeliveries={sosDeliveries}
              onRetrySosContact={handleRetrySosContact}
              onAddContact={(c) => {
                db.addTrustedContact(c);
                refreshState();
              }}
              onUpdateContact={(id, patch) => {
                db.updateTrustedContact(id, patch);
                refreshState();
              }}
              onDeleteContact={(id) => {
                db.deleteTrustedContact(id);
                refreshState();
              }}
              onTriggerSosConfirmed={handleTriggerSosConfirmed}
            />
          )}

          {activeScreen === 'beneficiaries' && (
            <BeneficiariesScreen
              language={language}
              role={role}
              beneficiaries={state.beneficiaries}
              checkups={state.checkups}
              maternalRecords={state.maternalRecords}
              nutritionLogs={state.nutritionLogs}
              childrenList={state.children}
              onRegisterBeneficiary={handleRegisterBeneficiary}
            />
          )}

          {activeScreen === 'pregnancy' && (
            <PregnancyHealthScreen
              language={language}
              beneficiaries={state.beneficiaries}
              checkups={state.checkups}
              maternalRecords={state.maternalRecords}
              nutritionLogs={state.nutritionLogs}
              onAddMaternalRecord={(rec) => {
                db.addMaternalRecord(rec);
                refreshState();
              }}
              onMarkCheckupCompleted={(id) => {
                db.markCheckupCompleted(id);
                refreshState();
              }}
              onAddNutritionLog={(log) => {
                db.addNutritionLog(log);
                refreshState();
              }}
              onSmsLogged={refreshState}
            />
          )}

          {activeScreen === 'growth' && (
            <ChildGrowthScreen
              language={language}
              childrenList={state.children}
              activeChildId={activeChildId}
              onSelectChild={setActiveChildId}
              growthRecords={state.growthRecords}
              growthPhotos={state.growthPhotos}
              milestones={state.milestones}
              onAddGrowthRecord={(rec) => {
                db.addGrowthRecord(rec);
                refreshState();
              }}
              onAddGrowthPhoto={(photo) => {
                db.addGrowthPhoto(photo);
                refreshState();
              }}
              onDeleteGrowthPhoto={(id) => {
                db.deleteGrowthPhoto(id);
                refreshState();
              }}
              onToggleMilestone={(id) => {
                db.toggleMilestone(id);
                refreshState();
              }}
              onUpdateMilestoneNote={(id, notes) => {
                db.updateMilestoneNote(id, notes);
                refreshState();
              }}
              scrollToMilestonesSignal={scrollToMilestonesSignal}
            />
          )}

          {activeScreen === 'vaccinations' && (
            <VaccinationsScreen
              language={language}
              childrenList={state.children}
              vaccinations={state.vaccinations}
              centres={state.centres}
              phoneSecurity={state.phoneSecurity}
              onSavePhoneSecurity={(patch) => {
                db.savePhoneSecurity(patch);
                refreshState();
              }}
              onMarkDone={(id) => {
                db.markVaccinationDone(id);
                refreshState();
              }}
              onSmsLogged={refreshState}
              onOpenSmsShield={() => navigate('sms')}
            />
          )}

          {activeScreen === 'centres' && (
            <NearbyCentresScreen language={language} centres={state.centres} />
          )}

          {activeScreen === 'ai' && (
            <AiAssistantScreen
              language={language}
              beneficiaries={state.beneficiaries}
              checkups={state.checkups}
              maternalRecords={state.maternalRecords}
              childrenList={state.children}
              growthRecords={state.growthRecords}
              vaccinations={state.vaccinations}
              onSendSmsDraft={async (p) => {
                const res = await sendSms(p.to, p.message, {
                  recipientName: p.recipientName,
                  category: 'general',
                });
                refreshState();
                return res;
              }}
            />
          )}

          {activeScreen === 'sms' && (
            <SmsOutboxScreen
              language={language}
              messages={state.smsOutbox}
              onClearOutbox={() => {
                db.clearSmsOutbox();
                refreshState();
              }}
              onLogsSynced={refreshState}
            />
          )}

          {activeScreen === 'settings' && (
            <SettingsScreen
              phoneSecurity={state.phoneSecurity}
              onSmsLogged={refreshState}
              onOpenOutbox={() => navigate('sms')}
            />
          )}

          {activeScreen === 'about' && <AboutScreen language={language} />}
        </main>
      </div>

      <SmsRetryToast
        onRetryComplete={refreshState}
        onOpenSettings={() => navigate('settings')}
      />

      {/* Mobile Compact Bottom Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#CCDCE1] grid grid-cols-5 h-16"
      >
        {(
          [
            { id: 'dashboard', label: 'Home', icon: 'layout' },
            { id: 'wellness', label: 'Wellness', icon: 'apple' },
            { id: 'sos', label: 'SOS', icon: 'siren' },
            { id: 'growth', label: 'Growth', icon: 'trending-up' },
            { id: 'vaccinations', label: 'Vaccines', icon: 'syringe' },
          ] as Array<{ id: ScreenId; label: string; icon: string }>
        ).map((item) => {
          const isActive = activeScreen === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold cursor-pointer ${
                isActive ? 'text-[#1C9B91]' : 'text-[#526270]'
              }`}
            >
              <MgIcon name={item.icon} className="w-5 h-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export default App;
