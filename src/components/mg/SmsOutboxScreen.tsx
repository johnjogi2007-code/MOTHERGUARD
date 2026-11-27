import React, { useEffect, useMemo, useState } from 'react';
import { Language, SmsMessage } from '../../types/motherguard';
import { getTranslations } from '../../services/i18n';
import {
  SmsScamVerdict,
  SmsShieldModel,
  classifySmsMessage,
  loadSmsShieldModel,
} from '../../services/smsScamShield';
import {
  SmsGatewayStatus,
  fetchSmsGatewayStatus,
  fetchZohoVoiceLogs,
  normalizeIndianPhone,
  retryFailedSms,
  sendSms,
} from '../../services/sms';
import { MgIcon } from './MgIcon';

interface SmsOutboxScreenProps {
  language: Language;
  messages: SmsMessage[];
  onClearOutbox: () => void;
  onLogsSynced?: () => void;
}

type NormalizedDeliveryStatus = 'Sent' | 'Delivered' | 'Failed';

function normalizeDeliveryStatus(msg: SmsMessage): NormalizedDeliveryStatus {
  if (
    msg.status === 'Delivered' ||
    msg.status === 'Delivered via SMS' ||
    msg.remoteStatus === 'DELIVERED'
  ) {
    return 'Delivered';
  }
  if (
    msg.status === 'Failed' ||
    msg.status === 'Carrier Error (Outbox Saved)' ||
    msg.status === 'Queued (Offline)' ||
    msg.remoteStatus === 'ERROR'
  ) {
    return 'Failed';
  }
  if (msg.status === 'Sent') {
    return 'Sent';
  }
  // Simulated/legacy outbox records without a real server ok:true sid show Failed or Sent accurately
  return msg.sid ? 'Sent' : 'Failed';
}

function last10Digits(phone: string): string {
  return phone.replace(/\D/g, '').slice(-10);
}

export const SmsOutboxScreen: React.FC<SmsOutboxScreenProps> = ({
  language,
  messages,
  onClearOutbox,
  onLogsSynced,
}) => {
  const t = getTranslations(language);

  // Active tab: Alerts History (default) vs Full Outbox & Scam Shield
  const [activeTab, setActiveTab] = useState<'history' | 'outbox'>('history');

  // Alerts History filters: default to all recipients
  const [recipientFilter, setRecipientFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | NormalizedDeliveryStatus>('all');
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [sendingTest, setSendingTest] = useState(false);
  const [historyNotice, setHistoryNotice] = useState<{ ok: boolean; text: string } | null>(null);

  // Outbox & Scam Shield state
  const [catFilter, setCatFilter] = useState<'all' | SmsMessage['category']>('all');
  const [shieldModel, setShieldModel] = useState<SmsShieldModel | null>(null);
  const [shieldError, setShieldError] = useState<string | null>(null);
  const [gatewayStatus, setGatewayStatus] = useState<SmsGatewayStatus | null>(null);
  const [syncingZoho, setSyncingZoho] = useState(false);
  const [zohoNotice, setZohoNotice] = useState<string | null>(null);

  const [scanInput, setScanInput] = useState(
    'WINNER!! As a valued network customer you have been selected to receive a £900 prize reward! Claim code KL341.'
  );
  const [scanResult, setScanResult] = useState<SmsScamVerdict | null>(null);
  const [spamSampleIdx, setSpamSampleIdx] = useState(0);
  const [hamSampleIdx, setHamSampleIdx] = useState(0);

  const handleSyncZohoLogs = async () => {
    setSyncingZoho(true);
    setZohoNotice(null);
    try {
      const res = await fetchZohoVoiceLogs();
      if (!res.configured) {
        setZohoNotice(
          res.message ||
            'Zoho Voice credentials are not set on the server. Add ZOHO_VOICE_SENDER_ID and Zoho OAuth credentials in server .env to sync smsLogQuery.'
        );
      } else if (res.error) {
        setZohoNotice(res.error);
      } else {
        onLogsSynced?.();
        setZohoNotice(`Synced ${res.logs.length} Zoho Voice smsLogQuery records.`);
      }
    } catch {
      setZohoNotice('Unable to sync Zoho Voice logs while offline.');
    } finally {
      setSyncingZoho(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetchSmsGatewayStatus().then((status) => {
      if (active) setGatewayStatus(status);
    });
    loadSmsShieldModel()
      .then((model) => {
        if (!active) return;
        setShieldModel(model);
        setScanResult(classifySmsMessage(scanInput, model));
      })
      .catch(() => {
        if (!active) return;
        setShieldError('Dataset scanner unavailable — domain safety rules remain active.');
        setScanResult(classifySmsMessage(scanInput, null));
      });
    return () => {
      active = false;
    };
  }, []);

  const distinctRecipients = useMemo(() => {
    const map = new Map<string, { key: string; label: string; phone: string; name: string }>();
    for (const msg of messages) {
      const d10 = last10Digits(msg.to);
      if (!d10) continue;
      if (!map.has(d10)) {
        map.set(d10, {
          key: d10,
          label: `${msg.recipientName} (${msg.to})`,
          phone: normalizeIndianPhone(msg.to),
          name: msg.recipientName,
        });
      }
    }
    return Array.from(map.values());
  }, [messages]);

  useEffect(() => {
    if (
      recipientFilter !== 'all' &&
      !distinctRecipients.some((r) => r.key === recipientFilter)
    ) {
      setRecipientFilter('all');
    }
  }, [distinctRecipients, recipientFilter]);

  const historyForRecipient = useMemo(() => {
    return messages.filter((msg) => {
      if (recipientFilter === 'all') return true;
      return last10Digits(msg.to) === recipientFilter;
    });
  }, [messages, recipientFilter]);

  const historySummary = useMemo(() => {
    let sent = 0;
    let delivered = 0;
    let failed = 0;
    for (const msg of historyForRecipient) {
      const norm = normalizeDeliveryStatus(msg);
      if (norm === 'Delivered') delivered += 1;
      else if (norm === 'Sent') sent += 1;
      else failed += 1;
    }
    return { total: historyForRecipient.length, sent, delivered, failed };
  }, [historyForRecipient]);

  const filteredHistory = useMemo(() => {
    return historyForRecipient.filter((msg) => {
      if (statusFilter === 'all') return true;
      return normalizeDeliveryStatus(msg) === statusFilter;
    });
  }, [historyForRecipient, statusFilter]);

  const handleRetryRow = async (msg: SmsMessage) => {
    setHistoryNotice(null);
    setRetryingId(msg.id);
    try {
      const res = await retryFailedSms(msg);
      onLogsSynced?.();
      if (res.ok) {
        setHistoryNotice({
          ok: true,
          text: `Retried SMS to ${res.to} — status: Sent${res.sid ? ` (SID: ${res.sid})` : ''}.`,
        });
      } else {
        setHistoryNotice({
          ok: false,
          text: `Retry failed for ${res.to}: ${res.error || 'Unknown backend error'}`,
        });
      }
    } finally {
      setRetryingId(null);
    }
  };

  const handleSendTestAlert = async () => {
    setHistoryNotice(null);
    const activeRecipient =
      distinctRecipients.find((r) => r.key === recipientFilter) || distinctRecipients[0];
    if (!activeRecipient) {
      setHistoryNotice({
        ok: false,
        text: 'No recipient in Outbox yet. Open Settings to send a test SMS to your mobile number.',
      });
      return;
    }
    const targetPhone = activeRecipient.phone;
    const targetName = activeRecipient.name;

    setSendingTest(true);
    try {
      const res = await sendSms(
        targetPhone,
        `[MOTHERGUARD Alert Verification] Hello ${targetName}, verifying outgoing SMS delivery status.`,
        {
          recipientName: targetName,
          category: 'general',
        }
      );
      onLogsSynced?.();
      if (res.ok) {
        setHistoryNotice({
          ok: true,
          text: `Test SMS Sent to ${res.to}${res.sid ? ` (SID: ${res.sid})` : ''}.`,
        });
      } else {
        setHistoryNotice({
          ok: false,
          text: `Test SMS failed: ${res.error || 'Server did not return ok: true'}`,
        });
      }
    } finally {
      setSendingTest(false);
    }
  };

  const handleScan = (e: React.FormEvent) => {
    e.preventDefault();
    setScanResult(classifySmsMessage(scanInput, shieldModel));
  };

  const handleLoadSpamSample = () => {
    const samples = shieldModel?.stats.sampleSpam || [
      'URGENT! You have won a 1 week FREE membership in our £100,000 Prize Jackpot! Txt CLAIM to 81010',
    ];
    const nextText = samples[spamSampleIdx % samples.length];
    setSpamSampleIdx((i) => i + 1);
    setScanInput(nextText);
    setScanResult(classifySmsMessage(nextText, shieldModel));
  };

  const handleLoadHamSample = () => {
    const samples = shieldModel?.stats.sampleHam || [
      '[MOTHERGUARD UIP Alert] Aarav Krishnan: Pentavalent-3 is due at ICDS Kacheripady Model Anganwadi #14 (Free Government Dose).',
    ];
    const nextText = samples[hamSampleIdx % samples.length];
    setHamSampleIdx((i) => i + 1);
    setScanInput(nextText);
    setScanResult(classifySmsMessage(nextText, shieldModel));
  };

  const filteredOutbox = messages.filter(
    (m) => catFilter === 'all' || m.category === catFilter
  );

  return (
    <div className="space-y-6">
      {/* Header + Main Tab Switcher */}
      <div className="bg-white border border-[#CCDCE1] rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <MgIcon name="message" badge className="w-11 h-11" />
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#122337]">{t.sms.title}</h1>
              <p className="mt-1 text-sm text-[#526270]">{t.sms.subtitle}</p>
              <p className="mt-1 text-xs font-semibold text-[#147971]">
                {gatewayStatus?.liveCarrierReady
                  ? `Backend API Ready: ${gatewayStatus.activeProvider?.replace('_', ' ').toUpperCase()}`
                  : 'No live SMS carrier configured on server — open Settings to connect an external SMS backend or configure carrier secrets'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={syncingZoho}
              onClick={handleSyncZohoLogs}
              className="px-4 py-2 rounded-xl bg-[#F8F7F2] hover:bg-[#DCF4EE] border border-[#CCDCE1] text-xs font-bold text-[#122337] cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              {syncingZoho ? 'Syncing Logs...' : 'Sync Carrier Logs'}
            </button>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={onClearOutbox}
                className="px-4 py-2 rounded-xl bg-[#FFF5F3] border border-[#EE7869] text-xs font-bold text-[#B91C1C] cursor-pointer whitespace-nowrap shrink-0"
              >
                {t.sms.clearLog}
              </button>
            )}
          </div>
        </div>

        {/* Tab Bar: Alerts History vs Full Outbox & Scam Shield */}
        <div
          role="tablist"
          aria-label="SMS Outbox Tabs"
          className="inline-flex items-center gap-1 p-1.5 bg-[#F8F7F2] border border-[#CCDCE1] rounded-2xl"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'history'}
            onClick={() => setActiveTab('history')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
              activeTab === 'history'
                ? 'bg-[#122337] text-white'
                : 'text-[#526270] hover:text-[#122337]'
            }`}
          >
            Alerts History ({historySummary.total})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'outbox'}
            onClick={() => setActiveTab('outbox')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
              activeTab === 'outbox'
                ? 'bg-[#122337] text-white'
                : 'text-[#526270] hover:text-[#122337]'
            }`}
          >
            All Outbox &amp; Scam Shield ({messages.length})
          </button>
        </div>
      </div>

      {zohoNotice && (
        <div className="bg-[#F8F7F2] border border-[#CCDCE1] rounded-xl px-4 py-3 text-xs font-semibold text-[#122337]">
          {zohoNotice}
        </div>
      )}

      {activeTab === 'history' ? (
        <section className="space-y-5">
          {/* Recipient Switcher + Send Test SMS + Summary Counters */}
          <div className="bg-white border border-[#CCDCE1] rounded-2xl p-6 space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <div>
                  <label
                    htmlFor="alerts-history-recipient"
                    className="block text-xs font-bold text-[#526270] mb-1"
                  >
                    Recipient Filter
                  </label>
                  <select
                    id="alerts-history-recipient"
                    value={recipientFilter}
                    onChange={(e) => setRecipientFilter(e.target.value)}
                    className="px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm font-bold text-[#122337]"
                  >
                    {distinctRecipients.map((r) => (
                      <option key={r.key} value={r.key}>
                        {r.label}
                      </option>
                    ))}
                    <option value="all">All Recipients</option>
                  </select>
                </div>

                <div>
                  <span className="block text-xs font-bold text-[#526270] mb-1">
                    Delivery Status
                  </span>
                  <div className="inline-flex items-center gap-1 p-1 bg-[#F8F7F2] border border-[#CCDCE1] rounded-xl">
                    {(['all', 'Sent', 'Delivered', 'Failed'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStatusFilter(st)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                          statusFilter === st
                            ? 'bg-[#122337] text-white'
                            : 'text-[#526270] hover:text-[#122337]'
                        }`}
                      >
                        {st === 'all' ? 'All' : st}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={sendingTest}
                onClick={handleSendTestAlert}
                className="px-5 py-2.5 rounded-xl bg-[#1C9B91] hover:bg-[#147971] disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold cursor-pointer whitespace-nowrap shrink-0"
              >
                {sendingTest ? 'Sending Test SMS...' : 'Send Test SMS'}
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1]">
                <p className="text-[11px] font-bold text-[#526270] uppercase">Total Alerts</p>
                <p className="mt-1 text-2xl font-extrabold text-[#122337] tabular-nums">
                  {historySummary.total}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#EEF3F7] border border-[#CCDCE1]">
                <p className="text-[11px] font-bold text-[#122337] uppercase">Sent</p>
                <p className="mt-1 text-2xl font-extrabold text-[#122337] tabular-nums">
                  {historySummary.sent}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#DCF4EE]/70 border border-[#1C9B91]">
                <p className="text-[11px] font-bold text-[#147971] uppercase">Delivered</p>
                <p className="mt-1 text-2xl font-extrabold text-[#147971] tabular-nums">
                  {historySummary.delivered}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#FFF5F3] border border-[#EE7869]">
                <p className="text-[11px] font-bold text-[#B91C1C] uppercase">Failed</p>
                <p className="mt-1 text-2xl font-extrabold text-[#B91C1C] tabular-nums">
                  {historySummary.failed}
                </p>
              </div>
            </div>

            {historyNotice && (
              <div
                className={`p-3.5 rounded-xl border text-xs font-bold ${
                  historyNotice.ok
                    ? 'bg-[#DCF4EE] border-[#1C9B91] text-[#147971]'
                    : 'bg-[#FFF5F3] border-[#EE7869] text-[#B91C1C]'
                }`}
              >
                {historyNotice.text}
              </div>
            )}
          </div>

          {/* Alerts History Table */}
          <div className="bg-white border border-[#CCDCE1] rounded-2xl overflow-hidden">
            {filteredHistory.length === 0 ? (
              <p className="p-8 text-center text-sm text-[#526270]">
                No alerts recorded for this recipient filter yet. Click &ldquo;Send Test SMS&rdquo; above to verify outgoing delivery.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="border-b border-[#CCDCE1] bg-[#F8F7F2] text-xs text-[#526270]">
                      <th className="py-3 px-4">Timestamp</th>
                      <th className="py-3 px-4">Recipient</th>
                      <th className="py-3 px-4">Message Content</th>
                      <th className="py-3 px-4">Delivery Status</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5EEF1]">
                    {filteredHistory.map((msg) => {
                      const normStatus = normalizeDeliveryStatus(msg);
                      const isFailed = normStatus === 'Failed';
                      const isDelivered = normStatus === 'Delivered';
                      return (
                        <tr key={msg.id} className={isFailed ? 'bg-[#FFF5F3]/50' : ''}>
                          <td className="py-3.5 px-4 text-xs text-[#526270] tabular-nums whitespace-nowrap">
                            {msg.time}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <p className="font-bold text-[#122337]">{msg.recipientName}</p>
                            <p className="text-xs text-[#1C9B91] tabular-nums">{msg.to}</p>
                          </td>
                          <td className="py-3.5 px-4 text-[#122337] max-w-xl">
                            <p className="text-xs sm:text-sm leading-relaxed">{msg.message}</p>
                            {msg.carrierNote && (
                              <p className="mt-1 text-[11px] font-semibold text-[#B91C1C]">
                                Error: {msg.carrierNote}
                              </p>
                            )}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`inline-block text-xs font-extrabold px-2.5 py-1 rounded-lg ${
                                isDelivered
                                  ? 'bg-[#DCF4EE] text-[#147971]'
                                  : isFailed
                                  ? 'bg-[#FFE4E0] text-[#B91C1C]'
                                  : 'bg-[#EEF3F7] text-[#122337]'
                              }`}
                            >
                              {normStatus}
                            </span>
                            {(msg.sid || msg.dispatchId) && (
                              <p className="mt-1 text-[11px] text-[#526270] font-mono">
                                SID: {msg.sid || msg.dispatchId}
                              </p>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            {isFailed ? (
                              <button
                                type="button"
                                disabled={retryingId === msg.id}
                                onClick={() => handleRetryRow(msg)}
                                className="px-3.5 py-2 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                              >
                                {retryingId === msg.id ? 'Retrying...' : 'Retry'}
                              </button>
                            ) : (
                              <span className="text-xs font-semibold text-[#147971]">Verified</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      ) : (
        <>
          {/* SMS Scam Shield powered by attached spam_221ae9a2.json */}
          <section className="bg-white border border-[#CCDCE1] rounded-2xl p-6 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <MgIcon name="shield" badge className="w-11 h-11" />
                <div>
                  <h2 className="text-lg font-extrabold text-[#122337]">
                    SMS Scam Shield (Fake Alert &amp; Phishing Detector)
                  </h2>
                  <p className="text-xs sm:text-sm text-[#526270]">
                    Protects mothers and families from fake vaccination fee scams, prize traps, and phishing links.
                  </p>
                </div>
              </div>

              <p className="text-xs font-semibold text-[#526270] tabular-nums">
                {shieldModel
                  ? `Trained on ${shieldModel.stats.total.toLocaleString()} SMS records (${shieldModel.stats.hamCount.toLocaleString()} safe · ${shieldModel.stats.spamCount.toLocaleString()} spam)`
                  : shieldError || 'Loading SMS scam dataset...'}
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <form onSubmit={handleScan} className="lg:col-span-7 space-y-3">
                <label htmlFor="scam-shield-input" className="block text-xs font-bold text-[#526270]">
                  Paste any SMS received on your phone to verify if it is genuine or a scam
                </label>
                <textarea
                  id="scam-shield-input"
                  rows={3}
                  value={scanInput}
                  onChange={(e) => setScanInput(e.target.value)}
                  placeholder="Paste SMS text here..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm text-[#122337]"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-[#122337] hover:bg-[#1e3856] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    Scan SMS Message
                  </button>
                  <button
                    type="button"
                    onClick={handleLoadSpamSample}
                    className="px-3.5 py-2 rounded-xl bg-[#FFF5F3] border border-[#EE7869] text-xs font-bold text-[#B91C1C] cursor-pointer whitespace-nowrap"
                  >
                    Test Real Spam Sample
                  </button>
                  <button
                    type="button"
                    onClick={handleLoadHamSample}
                    className="px-3.5 py-2 rounded-xl bg-[#DCF4EE] border border-[#1C9B91] text-xs font-bold text-[#147971] cursor-pointer whitespace-nowrap"
                  >
                    Test Real Safe Sample
                  </button>
                </div>
              </form>

              <div className="lg:col-span-5">
                {scanResult && (
                  <div
                    className={`p-4 rounded-xl border space-y-2 ${
                      scanResult.label === 'spam'
                        ? 'bg-[#FFF5F3] border-[#EE7869]'
                        : 'bg-[#DCF4EE]/60 border-[#1C9B91]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-sm font-extrabold ${
                          scanResult.label === 'spam' ? 'text-[#B91C1C]' : 'text-[#147971]'
                        }`}
                      >
                        {scanResult.riskLevel}
                      </span>
                      <span className="text-xs font-bold text-[#122337] tabular-nums">
                        {scanResult.confidencePct}% confidence
                      </span>
                    </div>
                    <ul className="space-y-1 text-xs text-[#122337] list-disc pl-4">
                      {scanResult.reasons.map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                    <p className="text-xs font-semibold text-[#526270] pt-1 border-t border-[#CCDCE1]/60">
                      {scanResult.guidance}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Category Filter + Full Outbox Table */}
          <div className="bg-white border border-[#CCDCE1] rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E5EEF1] bg-[#F8F7F2] flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-bold text-[#122337]">Category Filter</span>
              <div className="inline-flex items-center gap-1 p-1 bg-white border border-[#CCDCE1] rounded-xl">
                {(['all', 'sos', 'vaccination', 'appointment', 'wellness', 'general'] as const).map(
                  (cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCatFilter(cat)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold capitalize cursor-pointer whitespace-nowrap shrink-0 ${
                        catFilter === cat
                          ? 'bg-[#122337] text-white'
                          : 'text-[#526270] hover:text-[#122337]'
                      }`}
                    >
                      {cat}
                    </button>
                  )
                )}
              </div>
            </div>

            {filteredOutbox.length === 0 ? (
              <p className="p-8 text-center text-sm text-[#526270]">{t.sms.empty}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="border-b border-[#CCDCE1] bg-[#F8F7F2] text-xs text-[#526270]">
                      <th className="py-3 px-4">Time</th>
                      <th className="py-3 px-4">To</th>
                      <th className="py-3 px-4">Type</th>
                      <th className="py-3 px-4">Message</th>
                      <th className="py-3 px-4">Scam Shield</th>
                      <th className="py-3 px-4 text-right">Status &amp; Retry</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5EEF1]">
                    {filteredOutbox.map((msg) => {
                      const msgShield = classifySmsMessage(msg.message, shieldModel);
                      const normStatus = normalizeDeliveryStatus(msg);
                      const isFailed = normStatus === 'Failed';
                      return (
                        <tr key={msg.id}>
                          <td className="py-3.5 px-4 text-xs text-[#526270] tabular-nums whitespace-nowrap">
                            {msg.time}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <p className="font-bold text-[#122337]">{msg.recipientName}</p>
                            <p className="text-xs text-[#1C9B91] tabular-nums">{msg.to}</p>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`text-xs font-extrabold uppercase ${
                                msg.category === 'sos' ? 'text-[#B91C1C]' : 'text-[#147971]'
                              }`}
                            >
                              {msg.category}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-[#122337] max-w-xl">
                            <p>{msg.message}</p>
                            {msg.carrierNote && (
                              <p className="mt-1 text-[11px] text-[#B91C1C] font-semibold">
                                Error: {msg.carrierNote}
                              </p>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-xs font-bold whitespace-nowrap">
                            <span
                              className={
                                msgShield.label === 'spam' ? 'text-[#B91C1C]' : 'text-[#147971]'
                              }
                            >
                              {msgShield.label === 'spam' ? 'Flagged' : 'Verified Safe'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right text-xs whitespace-nowrap space-y-1">
                            <p
                              className={`font-extrabold ${
                                normStatus === 'Delivered'
                                  ? 'text-[#147971]'
                                  : normStatus === 'Sent'
                                  ? 'text-[#122337]'
                                  : 'text-[#B91C1C]'
                              }`}
                            >
                              {normStatus}
                            </p>
                            {(msg.sid || msg.dispatchId) && (
                              <p className="text-[11px] text-[#526270] font-mono">
                                {msg.sid || msg.dispatchId}
                              </p>
                            )}
                            {isFailed && (
                              <button
                                type="button"
                                disabled={retryingId === msg.id}
                                onClick={() => handleRetryRow(msg)}
                                className="px-2.5 py-1 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white text-[11px] font-bold cursor-pointer"
                              >
                                {retryingId === msg.id ? 'Retrying...' : 'Retry'}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
