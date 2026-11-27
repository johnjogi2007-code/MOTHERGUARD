import React, { useEffect, useRef, useState } from 'react';
import { Beneficiary, Language, UserRole } from '../../types/motherguard';
import { CARE_PICTURES } from '../../lib/realWorldStandards';
import { getTranslations } from '../../services/i18n';
import {
  getBackendSettings,
  getEnvDefaultBackendUrl,
  saveBackendSettings,
} from '../../services/settings';
import { normalizeIndianPhone, sendOtpCode, verifyOtpCode } from '../../services/sms';
import { MgIcon, MgLogo } from './MgIcon';

interface LoginScreenProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
  beneficiaries: Beneficiary[];
  onLogin: (
    role: UserRole,
    beneficiaryId?: string,
    otpUser?: { name: string; phone: string }
  ) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  language,
  onLanguageChange,
  beneficiaries,
  onLogin,
}) => {
  const t = getTranslations(language);
  const [authMode, setAuthMode] = useState<'otp' | 'demo'>('otp');

  // Phone OTP Login State
  const [nameInput, setNameInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [resendTimer, setResendTimer] = useState(0);
  const [sendingCode, setSendingCode] = useState(false);
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [otpStatus, setOtpStatus] = useState<string | null>(null);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [otpErrorKind, setOtpErrorKind] = useState<'none' | 'carrier_missing' | 'html_fallback'>('none');

  // Quick Backend API settings drawer for pre-login setup
  const [showBackendSetup, setShowBackendSetup] = useState(false);
  const initialBackend = getBackendSettings();
  const [backendUrlInput, setBackendUrlInput] = useState(initialBackend.backendUrl);
  const [apiKeyInput, setApiKeyInput] = useState(initialBackend.apiKey);
  const [backendSavedMsg, setBackendSavedMsg] = useState<string | null>(null);

  // Demo Mode State
  const [selectedRole, setSelectedRole] = useState<UserRole>('beneficiary');
  const [selectedBenId, setSelectedBenId] = useState<string>(beneficiaries[0]?.id || 'ben-1');
  const mountedRef = useRef(true);
  const backendTimerRef = useRef<number | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    const onSettingsChanged = (e: Event) => {
      const detail = (e as CustomEvent<{ backendUrl?: string; apiKey?: string }>).detail;
      if (detail) {
        setBackendUrlInput(detail.backendUrl || getEnvDefaultBackendUrl());
        setApiKeyInput(detail.apiKey || '');
      }
    };
    window.addEventListener('motherguard:settings-changed', onSettingsChanged);
    return () => {
      mountedRef.current = false;
      window.removeEventListener('motherguard:settings-changed', onSettingsChanged);
      if (backendTimerRef.current) window.clearTimeout(backendTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (beneficiaries.length > 0 && !beneficiaries.some((b) => b.id === selectedBenId)) {
      setSelectedBenId(beneficiaries[0].id);
    }
  }, [beneficiaries, selectedBenId]);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const timerId = window.setTimeout(() => {
      setResendTimer((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timerId);
  }, [resendTimer]);

  const handleSendCode = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setOtpError(null);
    setOtpErrorKind('none');
    setOtpStatus(null);
    setSendingCode(true);
    try {
      const res = await sendOtpCode(phoneInput, nameInput);
      if (!mountedRef.current) return;
      if (!res.ok) {
        setOtpError(res.error || 'Could not send verification code.');
        if (res.isHtmlFallback) {
          setOtpErrorKind('html_fallback');
          setShowBackendSetup(true);
        } else if (res.carrierConfigured === false) {
          setOtpErrorKind('carrier_missing');
        }
        return;
      }
      setOtpSent(true);
      setResendTimer(30);
      setOtpCode('');
      setOtpStatus(
        `6-digit verification code sent to ${res.phone}. Enter it within 5 minutes.`
      );
    } finally {
      if (mountedRef.current) setSendingCode(false);
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setOtpError(null);
    setOtpErrorKind('none');
    setVerifyingCode(true);
    try {
      const res = await verifyOtpCode(phoneInput, otpCode);
      if (!mountedRef.current) return;
      if (!res.valid) {
        setOtpError(
          res.error ||
            (res.expired
              ? 'Code expired. Tap "Resend code" to request a fresh code.'
              : 'Incorrect 6-digit code. Please check and try again.')
        );
        return;
      }
      onLogin('beneficiary', undefined, {
        name: nameInput.trim(),
        phone: res.phone || normalizeIndianPhone(phoneInput),
      });
    } finally {
      if (mountedRef.current) setVerifyingCode(false);
    }
  };

  const handleSaveInlineBackend = () => {
    const saved = saveBackendSettings({
      backendUrl: backendUrlInput,
      apiKey: apiKeyInput,
    });
    setBackendUrlInput(saved.backendUrl);
    setApiKeyInput(saved.apiKey);
    setBackendSavedMsg(`Using backend URL (${saved.backendUrl})`);
    if (backendTimerRef.current) window.clearTimeout(backendTimerRef.current);
    backendTimerRef.current = window.setTimeout(() => {
      if (mountedRef.current) setBackendSavedMsg(null);
    }, 3000);
  };

  const handleResetToAppServer = () => {
    const appOrigin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : getEnvDefaultBackendUrl();
    const saved = saveBackendSettings({
      backendUrl: appOrigin,
      apiKey: apiKeyInput,
    });
    setBackendUrlInput(saved.backendUrl);
    setOtpError(null);
    setOtpErrorKind('none');
    setBackendSavedMsg(`Reset Backend URL to App Server (${saved.backendUrl})`);
    if (backendTimerRef.current) window.clearTimeout(backendTimerRef.current);
    backendTimerRef.current = window.setTimeout(() => {
      if (mountedRef.current) setBackendSavedMsg(null);
    }, 3000);
  };

  const roleCards: Array<{
    role: UserRole;
    title: string;
    desc: string;
    icon: string;
    accent: string;
  }> = [
    {
      role: 'beneficiary',
      title: t.roles.beneficiary,
      desc: t.roles.beneficiaryDesc,
      icon: 'heart',
      accent: 'border-[#EE7869] bg-[#FFF5F3]',
    },
    {
      role: 'worker',
      title: t.roles.worker,
      desc: t.roles.workerDesc,
      icon: 'clipboard-check',
      accent: 'border-[#1C9B91] bg-[#DCF4EE]/60',
    },
    {
      role: 'admin',
      title: t.roles.admin,
      desc: t.roles.adminDesc,
      icon: 'hospital',
      accent: 'border-[#122337] bg-[#EEF3F7]',
    },
  ];

  const heroGallery = [
    {
      pic: CARE_PICTURES.maternal,
      label: 'Maternal Care & Wellness',
      sub: 'Daily diet, movement & ANC tracking',
    },
    {
      pic: CARE_PICTURES.growth,
      label: 'WHO Baby Growth',
      sub: '0–24m percentile & milestone curves',
    },
    {
      pic: CARE_PICTURES.vaccine,
      label: 'UIP Vaccines + SMS',
      sub: 'Verified phone OTP & Anganwadi alerts',
    },
    {
      pic: CARE_PICTURES.safety,
      label: 'One-Touch Safety SOS',
      sub: 'Live GPS sharing with trusted contacts',
    },
  ];

  return (
    <div className="min-h-screen bg-[#F8F7F2] text-[#122337] flex flex-col justify-between p-4 sm:p-8">
      <div className="max-w-6xl w-full mx-auto flex items-center justify-between gap-4">
        <MgLogo className="h-12 sm:h-14 w-auto" />
        <div
          className="inline-flex items-center rounded-xl bg-white border border-[#CCDCE1] p-1"
          role="group"
          aria-label={t.languageLabel}
        >
          <button
            type="button"
            onClick={() => onLanguageChange('en')}
            className={`px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              language === 'en'
                ? 'bg-[#122337] text-white'
                : 'text-[#122337] hover:bg-[#DCF4EE]/50'
            }`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => onLanguageChange('ml')}
            className={`px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              language === 'ml'
                ? 'bg-[#122337] text-white'
                : 'text-[#122337] hover:bg-[#DCF4EE]/50'
            }`}
          >
            മലയാളം
          </button>
        </div>
      </div>

      <main className="max-w-6xl w-full mx-auto my-6 bg-white border border-[#CCDCE1] rounded-3xl overflow-hidden">
        {/* Front Hero Section */}
        <div className="bg-[#122337] text-white grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center">
            <p className="text-xs sm:text-sm font-bold text-[#E6B55C] tracking-wider uppercase">
              {t.appTitle} · {t.pillars}
            </p>
            <h1 className="mt-2 text-2xl sm:text-4xl font-extrabold text-white leading-tight">
              {t.appSubtitle}
            </h1>
            <p className="mt-3 text-sm sm:text-base text-[#DCF4EE] max-w-2xl leading-relaxed">
              Connecting mothers, families, Anganwadi workers, and maternity clinics with one-touch SOS protection, WHO infant growth curves, UIP immunization SMS alerts, and a daily Mother Wellness planner.
            </p>
          </div>
          <div className="lg:col-span-5 min-h-[220px] relative">
            <img
              src={CARE_PICTURES.pregnant.src}
              alt={CARE_PICTURES.pregnant.alt}
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>

        {/* 4 Picturized Pillar Showcase Cards */}
        <div className="px-6 sm:px-10 pt-6 grid grid-cols-2 lg:grid-cols-4 gap-3">
          {heroGallery.map((card) => (
            <div
              key={card.label}
              className="rounded-2xl overflow-hidden border border-[#CCDCE1] bg-[#F8F7F2]"
            >
              <img
                src={card.pic.src}
                alt={card.pic.alt}
                className="w-full h-24 sm:h-28 object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="p-3">
                <p className="text-xs sm:text-sm font-extrabold text-[#122337]">{card.label}</p>
                <p className="text-[11px] text-[#526270] mt-0.5">{card.sub}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Auth Mode Switcher: Mobile OTP Login vs Demo mode (no SMS) */}
        <div className="p-6 sm:p-10 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Sign-in mode"
              className="inline-flex items-center gap-1 p-1.5 rounded-2xl bg-[#F8F7F2] border border-[#CCDCE1]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'otp'}
                onClick={() => {
                  setAuthMode('otp');
                  setOtpError(null);
                }}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
                  authMode === 'otp'
                    ? 'bg-[#122337] text-white'
                    : 'text-[#526270] hover:text-[#122337]'
                }`}
              >
                Mobile Login (OTP SMS)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'demo'}
                onClick={() => {
                  setAuthMode('demo');
                  setOtpError(null);
                  setOtpStatus(null);
                }}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
                  authMode === 'demo'
                    ? 'bg-[#122337] text-white'
                    : 'text-[#526270] hover:text-[#122337]'
                }`}
              >
                Demo mode (no SMS)
              </button>
            </div>

            {authMode === 'otp' && (
              <button
                type="button"
                onClick={() => setShowBackendSetup((v) => !v)}
                className="text-xs font-bold text-[#147971] hover:underline cursor-pointer"
              >
                {showBackendSetup ? 'Hide Backend API Setup' : 'Configure Backend URL / API key'}
              </button>
            )}
          </div>

          {authMode === 'otp' ? (
            <div className="space-y-5">
              {showBackendSetup && (
                <div className="p-4 rounded-2xl bg-[#F8F7F2] border border-[#CCDCE1] grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                  <div className="sm:col-span-5">
                    <label className="block text-xs font-bold text-[#122337] mb-1">
                      Backend URL
                    </label>
                    <input
                      type="url"
                      value={backendUrlInput}
                      onChange={(e) => setBackendUrlInput(e.target.value)}
                      placeholder="https://your-backend.example.com"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#CCDCE1] text-xs sm:text-sm"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block text-xs font-bold text-[#122337] mb-1">
                      API key (x-api-key)
                    </label>
                    <input
                      type="password"
                      value={apiKeyInput}
                      onChange={(e) => setApiKeyInput(e.target.value)}
                      placeholder="Backend app API key"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#CCDCE1] text-xs sm:text-sm"
                    />
                  </div>
                  <div className="sm:col-span-3 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSaveInlineBackend}
                      className="flex-1 py-2.5 px-3 rounded-xl bg-[#122337] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                    >
                      Save Backend
                    </button>
                    <button
                      type="button"
                      onClick={handleResetToAppServer}
                      className="py-2.5 px-3 rounded-xl bg-white border border-[#CCDCE1] text-[#147971] text-xs font-bold cursor-pointer whitespace-nowrap"
                    >
                      Use App Server
                    </button>
                  </div>
                  {backendSavedMsg && (
                    <p className="sm:col-span-12 text-xs font-bold text-[#147971]">
                      {backendSavedMsg}
                    </p>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <form
                  onSubmit={handleSendCode}
                  className="lg:col-span-7 p-6 rounded-2xl bg-[#F8F7F2] border border-[#CCDCE1] space-y-4"
                >
                  <div className="flex items-start gap-3">
                    <MgIcon name="shield" badge className="w-10 h-10" />
                    <div>
                      <h2 className="text-lg font-extrabold text-[#122337]">
                        Sign in with Mobile Verification Code
                      </h2>
                      <p className="text-xs text-[#526270]">
                        We send a real 6-digit OTP SMS to your mobile number via your configured MOTHERGUARD backend.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="otp-login-name"
                        className="block text-xs font-bold text-[#122337] mb-1"
                      >
                        Name
                      </label>
                      <input
                        id="otp-login-name"
                        type="text"
                        required
                        value={nameInput}
                        onChange={(e) => setNameInput(e.target.value)}
                        placeholder="e.g. Ananya Nair"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#CCDCE1] text-sm text-[#122337]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="otp-login-phone"
                        className="block text-xs font-bold text-[#122337] mb-1"
                      >
                        Mobile number
                      </label>
                      <input
                        id="otp-login-phone"
                        type="tel"
                        required
                        value={phoneInput}
                        onChange={(e) => setPhoneInput(e.target.value)}
                        placeholder="9847021401 or +91 98470 21401"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#CCDCE1] text-sm tabular-nums text-[#122337]"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="submit"
                      disabled={sendingCode || (otpSent && resendTimer > 0)}
                      className="px-5 py-2.5 rounded-xl bg-[#1C9B91] hover:bg-[#147971] disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
                    >
                      {sendingCode
                        ? 'Sending code...'
                        : otpSent
                        ? resendTimer > 0
                          ? `Resend code (${resendTimer}s)`
                          : 'Resend code'
                        : 'Send code'}
                    </button>
                    {phoneInput.trim() && (
                      <span className="text-xs font-semibold text-[#526270] tabular-nums">
                        SMS target: {normalizeIndianPhone(phoneInput)}
                      </span>
                    )}
                  </div>
                </form>

                {/* 6-Digit Verification Box */}
                <div className="lg:col-span-5 p-6 rounded-2xl bg-white border border-[#CCDCE1] space-y-4">
                  <h3 className="text-base font-extrabold text-[#122337]">
                    Verify 6-Digit Code
                  </h3>

                  {!otpSent ? (
                    <p className="text-xs sm:text-sm text-[#526270]">
                      Enter your Name and Mobile number, then tap <strong>Send code</strong> to receive your one-time passcode. Or switch to <strong>Demo mode (no SMS)</strong> above to explore immediately.
                    </p>
                  ) : (
                    <form onSubmit={handleVerifyCode} className="space-y-3">
                      <label
                        htmlFor="otp-login-code"
                        className="block text-xs font-bold text-[#122337]"
                      >
                        6-digit code sent to {normalizeIndianPhone(phoneInput)}
                      </label>
                      <input
                        id="otp-login-code"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="000000"
                        className="w-full px-4 py-3 rounded-xl bg-[#F8F7F2] border-2 border-[#1C9B91] text-lg font-mono tracking-[0.35em] text-center text-[#122337] tabular-nums"
                      />
                      <button
                        type="submit"
                        disabled={verifyingCode || otpCode.length !== 6}
                        className="w-full py-3 px-4 rounded-xl bg-[#122337] hover:bg-[#1e3856] disabled:opacity-60 text-white text-sm font-extrabold cursor-pointer"
                      >
                        {verifyingCode ? 'Verifying code...' : 'Verify & Sign In'}
                      </button>
                      <div className="flex items-center justify-between text-xs text-[#526270]">
                        <span>
                          {resendTimer > 0
                            ? `Resend available in ${resendTimer}s`
                            : 'Did not receive the SMS?'}
                        </span>
                        <button
                          type="button"
                          disabled={sendingCode || resendTimer > 0}
                          onClick={() => handleSendCode()}
                          className="font-bold text-[#147971] disabled:text-[#94A3B8] hover:underline cursor-pointer"
                        >
                          {resendTimer > 0 ? `Wait ${resendTimer}s` : 'Resend code'}
                        </button>
                      </div>
                    </form>
                  )}

                  {otpStatus && (
                    <div className="p-3 rounded-xl bg-[#DCF4EE] border border-[#1C9B91] text-xs font-bold text-[#147971]">
                      {otpStatus}
                    </div>
                  )}
                  {otpError && (
                    <div className="p-3 rounded-xl bg-[#FFF5F3] border border-[#EE7869] text-xs font-bold text-[#B91C1C] space-y-2.5">
                      <p>{otpError}</p>
                      <div className="flex flex-wrap items-center gap-2">
                        {otpErrorKind === 'html_fallback' && (
                          <button
                            type="button"
                            onClick={handleResetToAppServer}
                            className="px-3 py-1.5 rounded-lg bg-[#122337] text-white text-[11px] font-bold cursor-pointer"
                          >
                            Reset to App Server
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setAuthMode('demo');
                            setOtpError(null);
                            setOtpErrorKind('none');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#1C9B91] text-white text-[11px] font-bold cursor-pointer"
                        >
                          Switch to Demo mode (no SMS)
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div>
              <p className="text-base font-bold text-[#122337]">
                Demo mode (no SMS) — {t.chooseRole}
              </p>

              <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                {roleCards.map((card) => {
                  const active = selectedRole === card.role;
                  return (
                    <button
                      key={card.role}
                      type="button"
                      onClick={() => setSelectedRole(card.role)}
                      className={`text-left rounded-2xl p-5 border-2 transition-all cursor-pointer flex flex-col justify-between min-h-[156px] ${
                        active
                          ? `${card.accent}`
                          : 'border-[#CCDCE1] bg-white hover:border-[#1C9B91]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <MgIcon name={card.icon} badge className="w-12 h-12" />
                        <span
                          className={`text-xs font-bold px-2.5 py-1 rounded-md ${
                            active
                              ? 'bg-[#122337] text-white'
                              : 'bg-[#F8F7F2] text-[#526270]'
                          }`}
                        >
                          {active ? 'Selected' : 'Select'}
                        </span>
                      </div>
                      <div className="mt-4">
                        <h2 className="text-lg font-bold text-[#122337]">{card.title}</h2>
                        <p className="mt-1.5 text-sm text-[#526270] leading-relaxed">{card.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {selectedRole === 'beneficiary' && beneficiaries.length > 0 && (
                <div className="mt-6 p-4 rounded-2xl bg-[#F8F7F2] border border-[#CCDCE1] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <label htmlFor="demo-beneficiary-select" className="text-sm font-semibold text-[#122337]">
                    Demo Profile (Beneficiary / Family View):
                  </label>
                  <select
                    id="demo-beneficiary-select"
                    value={selectedBenId}
                    onChange={(e) => setSelectedBenId(e.target.value)}
                    className="px-4 py-2.5 rounded-xl bg-white border border-[#CCDCE1] text-sm font-medium text-[#122337] focus:outline-none focus:ring-2 focus:ring-[#1C9B91]"
                  >
                    {beneficiaries.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.category === 'pregnant' ? `Week ${b.pregnancyWeek}` : b.category}) — {b.ward}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3 text-sm text-[#526270]">
                  <MgIcon name="shield" className="w-5 h-5" />
                  <span>Demo workspace persists locally in your browser. Configure Backend URL in Settings anytime for real SMS.</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onLogin(selectedRole, selectedRole === 'beneficiary' ? selectedBenId : undefined)
                  }
                  className="px-7 py-3.5 rounded-2xl bg-[#1C9B91] hover:bg-[#147971] text-white font-bold text-base transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {t.continueAs}
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      <footer className="max-w-6xl w-full mx-auto text-xs text-[#526270] flex flex-wrap items-center justify-between gap-2">
        <span>MOTHERGUARD · Idea Spark Prototype</span>
        <span>Aleena Raphael &amp; MOTHERGUARD Team</span>
      </footer>
    </div>
  );
};
