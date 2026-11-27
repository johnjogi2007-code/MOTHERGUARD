import React, { useEffect, useRef, useState } from 'react';
import { VerifiedPhoneConfig } from '../../types/motherguard';
import {
  getBackendSettings,
  getEnvDefaultBackendUrl,
  saveBackendSettings,
} from '../../services/settings';
import {
  normalizeIndianPhone,
  sendSms,
  testBackendConnection,
} from '../../services/sms';
import { MgIcon } from './MgIcon';

interface SettingsScreenProps {
  phoneSecurity: VerifiedPhoneConfig;
  onSmsLogged: () => void;
  onOpenOutbox?: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  phoneSecurity,
  onSmsLogged,
  onOpenOutbox,
}) => {
  const initial = getBackendSettings();
  const envDefaultUrl = getEnvDefaultBackendUrl();

  const [backendUrl, setBackendUrl] = useState(initial.backendUrl);
  const [apiKey, setApiKey] = useState(initial.apiKey);
  const [showApiKey, setShowApiKey] = useState(false);

  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [testingConn, setTestingConn] = useState(false);
  const [connResult, setConnResult] = useState<{
    ok: boolean;
    message: string;
    details?: Record<string, unknown>;
  } | null>(null);

  const [testPhone, setTestPhone] = useState(phoneSecurity.phone || '+91 98470 21401');
  const [testMessage, setTestMessage] = useState(
    `[MOTHERGUARD Test SMS] Hello ${phoneSecurity.ownerName || 'Parent'}, your MOTHERGUARD backend SMS alert is connected!`
  );
  const [sendingTestSms, setSendingTestSms] = useState(false);
  const [testSmsResult, setTestSmsResult] = useState<{
    ok: boolean;
    message: string;
    sid?: string;
  } | null>(null);
  const mountedRef = useRef(true);
  const noticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    const handleSettingsChanged = (e: Event) => {
      const detail = (e as CustomEvent<{ backendUrl?: string; apiKey?: string }>).detail;
      if (detail) {
        setBackendUrl(detail.backendUrl || getEnvDefaultBackendUrl());
        setApiKey(detail.apiKey || '');
      }
    };
    window.addEventListener('motherguard:settings-changed', handleSettingsChanged);
    return () => {
      mountedRef.current = false;
      window.removeEventListener('motherguard:settings-changed', handleSettingsChanged);
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (phoneSecurity.phone) {
      setTestPhone(phoneSecurity.phone);
    }
    setTestMessage(
      `[MOTHERGUARD Test SMS] Hello ${phoneSecurity.ownerName || 'Parent'}, your MOTHERGUARD backend SMS alert is connected!`
    );
  }, [phoneSecurity.phone, phoneSecurity.ownerName]);

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const saved = saveBackendSettings({ backendUrl, apiKey });
    setBackendUrl(saved.backendUrl);
    setApiKey(saved.apiKey);
    setSavedNotice(`Settings saved (${saved.backendUrl}).`);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      if (mountedRef.current) setSavedNotice(null);
    }, 4000);
  };

  const handleTestConnection = async () => {
    setSavedNotice(null);
    setConnResult(null);
    const saved = saveBackendSettings({ backendUrl, apiKey });
    setTestingConn(true);
    try {
      const res = await testBackendConnection(saved.backendUrl, saved.apiKey);
      if (mountedRef.current) setConnResult(res);
    } finally {
      if (mountedRef.current) setTestingConn(false);
    }
  };

  const handleSendTestSms = async () => {
    setTestSmsResult(null);
    saveBackendSettings({ backendUrl, apiKey });
    setSendingTestSms(true);
    try {
      const res = await sendSms(testPhone, testMessage, {
        recipientName: phoneSecurity.ownerName || 'My Phone',
        category: 'general',
      });
      onSmsLogged();
      if (!mountedRef.current) return;
      if (res.ok) {
        setTestSmsResult({
          ok: true,
          message: `SMS Sent to ${res.to}${res.sid ? ` (SID: ${res.sid})` : ''}.`,
          sid: res.sid,
        });
      } else {
        setTestSmsResult({
          ok: false,
          message: res.error || 'Failed to send test SMS.',
        });
      }
    } finally {
      if (mountedRef.current) setSendingTestSms(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-[#CCDCE1] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <MgIcon name="wrench" badge className="w-11 h-11" />
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#122337]">
              Backend API &amp; SMS Settings
            </h1>
            <p className="mt-1 text-sm text-[#526270]">
              Connect MOTHERGUARD to your backend server for real SMS delivery and mobile OTP login.
            </p>
          </div>
        </div>
        {onOpenOutbox && (
          <button
            type="button"
            onClick={onOpenOutbox}
            className="px-4 py-2.5 rounded-xl bg-[#F8F7F2] hover:bg-[#DCF4EE] border border-[#CCDCE1] text-xs font-bold text-[#122337] cursor-pointer whitespace-nowrap shrink-0"
          >
            View SMS Outbox &amp; Alerts History →
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Backend URL & API Key Form */}
        <form
          onSubmit={handleSaveSettings}
          className="lg:col-span-7 bg-white border border-[#CCDCE1] rounded-2xl p-6 space-y-5"
        >
          <div>
            <h2 className="text-lg font-extrabold text-[#122337]">
              Backend Connection Configuration
            </h2>
            <p className="text-xs text-[#526270] mt-1">
              Stored securely in your browser&apos;s localStorage. Twilio keys never live in the frontend — only your Backend URL and app API key.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label
                htmlFor="settings-backend-url"
                className="block text-xs font-bold text-[#122337] mb-1.5"
              >
                Backend URL
              </label>
              <input
                id="settings-backend-url"
                type="url"
                value={backendUrl}
                onChange={(e) => setBackendUrl(e.target.value)}
                placeholder={envDefaultUrl || 'https://your-backend.example.com'}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm text-[#122337] focus:outline-none focus:ring-2 focus:ring-[#1C9B91]"
              />
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#526270]">
                <span>
                  {envDefaultUrl
                    ? `VITE_API_URL default: ${envDefaultUrl}`
                    : 'Optional VITE_API_URL environment variable can provide a default URL.'}
                </span>
                {typeof window !== 'undefined' && (
                  <button
                    type="button"
                    onClick={() => setBackendUrl(window.location.origin)}
                    className="font-bold text-[#147971] hover:underline cursor-pointer"
                  >
                    Use App Server ({window.location.origin})
                  </button>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="settings-api-key"
                className="block text-xs font-bold text-[#122337] mb-1.5"
              >
                API key (<span className="font-mono">x-api-key</span>)
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="settings-api-key"
                  type={showApiKey ? 'text' : 'password'}
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="Enter your backend app API key"
                  autoComplete="off"
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm text-[#122337] focus:outline-none focus:ring-2 focus:ring-[#1C9B91]"
                />
                <button
                  type="button"
                  onClick={() => setShowApiKey((v) => !v)}
                  className="px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-xs font-bold text-[#122337] cursor-pointer whitespace-nowrap"
                >
                  {showApiKey ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#122337] hover:bg-[#1e3856] text-white text-xs sm:text-sm font-bold cursor-pointer"
            >
              Save Settings
            </button>
            <button
              type="button"
              disabled={testingConn}
              onClick={handleTestConnection}
              className="px-5 py-2.5 rounded-xl bg-[#1C9B91] hover:bg-[#147971] disabled:opacity-60 text-white text-xs sm:text-sm font-bold cursor-pointer"
            >
              {testingConn ? 'Testing connection...' : 'Test connection'}
            </button>
          </div>

          {savedNotice && (
            <div className="p-3.5 rounded-xl bg-[#DCF4EE] border border-[#1C9B91] text-xs font-bold text-[#147971]">
              {savedNotice}
            </div>
          )}

          {connResult && (
            <div
              className={`p-4 rounded-xl border text-xs space-y-1.5 ${
                connResult.ok
                  ? 'bg-[#DCF4EE]/70 border-[#1C9B91] text-[#122337]'
                  : 'bg-[#FFF5F3] border-[#EE7869] text-[#B91C1C]'
              }`}
            >
              <p className="font-extrabold">
                {connResult.ok ? 'Backend Health Check Passed' : 'Backend Connection Failed'}
              </p>
              <p className="font-semibold">{connResult.message}</p>
              {connResult.details && (
                <p className="font-mono text-[11px] opacity-85 break-all">
                  {JSON.stringify(connResult.details)}
                </p>
              )}
            </div>
          )}
        </form>

        {/* Send Test SMS to My Phone */}
        <div className="lg:col-span-5 bg-white border border-[#CCDCE1] rounded-2xl p-6 space-y-4">
          <div className="flex items-start gap-3">
            <MgIcon name="send" badge className="w-10 h-10" />
            <div>
              <h2 className="text-lg font-extrabold text-[#122337]">
                Send test SMS to my phone
              </h2>
              <p className="text-xs text-[#526270]">
                Sends <span className="font-mono">POST /api/sms/send</span> and logs the exact server outcome in Alerts History.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label
                htmlFor="settings-test-phone"
                className="block text-xs font-bold text-[#122337] mb-1"
              >
                My Mobile Number (10-digit Indian numbers auto-format to +91)
              </label>
              <input
                id="settings-test-phone"
                type="tel"
                value={testPhone}
                onChange={(e) => setTestPhone(e.target.value)}
                placeholder="9847021401 or +919847021401"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm tabular-nums text-[#122337]"
              />
              {testPhone.trim() && (
                <p className="mt-1 text-[11px] font-semibold text-[#147971] tabular-nums">
                  Formatted E.164 target: {normalizeIndianPhone(testPhone)}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="settings-test-msg"
                className="block text-xs font-bold text-[#122337] mb-1"
              >
                Test SMS Message
              </label>
              <textarea
                id="settings-test-msg"
                rows={3}
                value={testMessage}
                onChange={(e) => setTestMessage(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-xs sm:text-sm text-[#122337]"
              />
            </div>

            <button
              type="button"
              disabled={sendingTestSms}
              onClick={handleSendTestSms}
              className="w-full py-3 px-4 rounded-xl bg-[#1C9B91] hover:bg-[#147971] disabled:opacity-60 text-white text-sm font-extrabold cursor-pointer transition-colors"
            >
              {sendingTestSms ? 'Sending SMS...' : 'Send test SMS to my phone'}
            </button>
          </div>

          {testSmsResult && (
            <div
              className={`p-3.5 rounded-xl border text-xs font-bold space-y-2 ${
                testSmsResult.ok
                  ? 'bg-[#DCF4EE] border-[#1C9B91] text-[#147971]'
                  : 'bg-[#FFF5F3] border-[#EE7869] text-[#B91C1C]'
              }`}
            >
              <p>{testSmsResult.message}</p>
              {!testSmsResult.ok && (
                <button
                  type="button"
                  disabled={sendingTestSms}
                  onClick={handleSendTestSms}
                  className="px-3 py-1.5 rounded-lg bg-[#B91C1C] text-white text-xs font-bold cursor-pointer"
                >
                  Retry
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
