import React, { useMemo, useState } from 'react';
import {
  Beneficiary,
  CheckupItem,
  ChildRecord,
  GrowthRecord,
  Language,
  MaternalHealthRecord,
  VaccinationItem,
} from '../../types/motherguard';
import {
  AI_DISCLAIMER,
  AiAssistResult,
  AnonymizedCareMetrics,
  askCareAssistant,
  askCareWebSearch,
  generateGrowthTrendHighlight,
  generateMissedAppointmentFollowUp,
  generatePersonalizedReminder,
} from '../../services/ai';
import { assessGrowthTrend } from '../../services/db';
import { SendSmsResult } from '../../services/sms';
import { getTranslations } from '../../services/i18n';
import { MgIcon } from './MgIcon';

interface AiAssistantScreenProps {
  language: Language;
  beneficiaries: Beneficiary[];
  checkups: CheckupItem[];
  maternalRecords: MaternalHealthRecord[];
  childrenList: ChildRecord[];
  growthRecords: GrowthRecord[];
  vaccinations: VaccinationItem[];
  onSendSmsDraft: (payload: {
    to: string;
    recipientName: string;
    message: string;
  }) => Promise<SendSmsResult>;
}

export const AiAssistantScreen: React.FC<AiAssistantScreenProps> = ({
  language,
  beneficiaries,
  checkups,
  maternalRecords,
  childrenList,
  growthRecords,
  vaccinations,
  onSendSmsDraft,
}) => {
  const t = getTranslations(language);
  const [selectedBenId, setSelectedBenId] = useState<string>(beneficiaries[0]?.id || '');
  const [question, setQuestion] = useState('');
  const [useWebSearch, setUseWebSearch] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AiAssistResult | null>(null);
  const [sendingSms, setSendingSms] = useState(false);
  const [smsNotice, setSmsNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const selectedBen = beneficiaries.find((b) => b.id === selectedBenId) || beneficiaries[0];

  const anonymizedMetrics: AnonymizedCareMetrics = useMemo(() => {
    if (!selectedBen) {
      return {
        ageLabel: '26 yrs',
        category: 'pregnant',
        missedCheckupsCount: 0,
        missedVaccinesCount: 0,
        dueSoonVaccinesCount: 0,
      };
    }

    const latestVitals = maternalRecords.find((r) => r.beneficiaryId === selectedBen.id);
    const missedCheckupsCount = checkups.filter(
      (c) => c.beneficiaryId === selectedBen.id && c.status === 'missed'
    ).length;

    const linkedChildren = childrenList.filter((ch) => ch.beneficiaryId === selectedBen.id);
    const childIds = new Set(linkedChildren.map((c) => c.id));
    const childVaccines = vaccinations.filter((v) => childIds.has(v.childId));
    const missedVaccinesCount = childVaccines.filter((v) => v.status === 'missed').length;
    const dueSoonVaccinesCount = childVaccines.filter((v) => v.status === 'due_soon').length;

    const firstChild = linkedChildren[0] || childrenList[0];
    const childGrowth = firstChild
      ? growthRecords.filter((g) => g.childId === firstChild.id)
      : [];
    const growthAssess = assessGrowthTrend(childGrowth);

    return {
      ageLabel:
        selectedBen.category === 'pregnant'
          ? `${selectedBen.age} yrs (Week ${selectedBen.pregnancyWeek || 20})`
          : firstChild
          ? `Mother ${selectedBen.age} yrs / Child ${firstChild.ageMonths} months`
          : `${selectedBen.age} yrs`,
      category: selectedBen.category,
      pregnancyWeek: selectedBen.pregnancyWeek,
      hemoglobin: latestVitals?.hemoglobin,
      bpReading: latestVitals ? `${latestVitals.bpSystolic}/${latestVitals.bpDiastolic}` : undefined,
      missedCheckupsCount,
      missedVaccinesCount,
      dueSoonVaccinesCount,
      growthStatusNote: growthAssess.reason,
      weightTrendKg: growthAssess.weightDeltaKg,
    };
  }, [selectedBen, maternalRecords, checkups, childrenList, vaccinations, growthRecords]);

  const runTask = async (kind: 'reminder' | 'followup' | 'growth' | 'ask') => {
    setLoading(true);
    setSmsNotice(null);
    try {
      let res: AiAssistResult;
      if (kind === 'reminder') {
        res = await generatePersonalizedReminder(anonymizedMetrics, language);
      } else if (kind === 'followup') {
        res = await generateMissedAppointmentFollowUp(anonymizedMetrics, language);
      } else if (kind === 'growth') {
        res = await generateGrowthTrendHighlight(anonymizedMetrics, language);
      } else if (useWebSearch) {
        res = await askCareWebSearch(question, anonymizedMetrics, language);
      } else {
        res = await askCareAssistant(question, anonymizedMetrics, language);
      }
      setResult(res);
    } finally {
      setLoading(false);
    }
  };

  const handleDispatchSms = async () => {
    if (!result || !selectedBen) return;
    setSendingSms(true);
    setSmsNotice(null);
    try {
      const res = await onSendSmsDraft({
        to: selectedBen.phone,
        recipientName: selectedBen.name,
        message: result.text.slice(0, 320),
      });
      if (res.ok) {
        setSmsNotice({
          ok: true,
          text: `SMS Sent to ${selectedBen.name} (${res.to})${res.sid ? ` · SID: ${res.sid}` : ''}.`,
        });
      } else {
        setSmsNotice({
          ok: false,
          text: `SMS Failed for ${selectedBen.name} (${res.to}): ${res.error || 'Unknown error'}`,
        });
      }
    } finally {
      setSendingSms(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#CCDCE1] rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <MgIcon name="cpu" badge className="w-11 h-11" />
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#122337]">{t.ai.title}</h1>
            <p className="mt-1 text-sm text-[#526270]">{t.ai.subtitle}</p>
          </div>
        </div>

        <select
          value={selectedBen?.id || ''}
          onChange={(e) => setSelectedBenId(e.target.value)}
          className="px-4 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm font-bold text-[#122337]"
        >
          {beneficiaries.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name} ({b.category})
            </option>
          ))}
        </select>
      </div>

      {/* Anonymized Privacy Shield Preview */}
      <div className="bg-[#DCF4EE]/60 border border-[#1C9B91] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-sm font-extrabold text-[#122337]">{t.ai.privacyNote}</p>
          <p className="text-xs font-mono text-[#122337] tabular-nums">
            Sent metrics only: age="{anonymizedMetrics.ageLabel}" · Hb={anonymizedMetrics.hemoglobin ?? 'N/A'} · MissedCheckups={anonymizedMetrics.missedCheckupsCount} · MissedVaccines={anonymizedMetrics.missedVaccinesCount}
          </p>
        </div>
        <span className="text-xs font-extrabold px-3 py-1.5 rounded-lg bg-[#122337] text-white whitespace-nowrap shrink-0">
          Zero PII Shared
        </span>
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          type="button"
          disabled={loading}
          onClick={() => runTask('reminder')}
          className="p-5 rounded-2xl bg-white border border-[#CCDCE1] hover:border-[#1C9B91] text-left space-y-2 transition-colors cursor-pointer disabled:opacity-60"
        >
          <MgIcon name="bell" badge className="w-10 h-10" />
          <h2 className="text-base font-bold text-[#122337]">{t.ai.genReminder}</h2>
          <p className="text-xs text-[#526270]">
            Creates a warm reminder based on pregnancy week, hemoglobin, or due vaccines.
          </p>
        </button>

        <button
          type="button"
          disabled={loading}
          onClick={() => runTask('followup')}
          className="p-5 rounded-2xl bg-white border border-[#CCDCE1] hover:border-[#EE7869] text-left space-y-2 transition-colors cursor-pointer disabled:opacity-60"
        >
          <MgIcon name="alert-triangle" badge className="w-10 h-10" />
          <h2 className="text-base font-bold text-[#122337]">{t.ai.genFollowUp}</h2>
          <p className="text-xs text-[#526270]">
            Drafts an Anganwadi worker follow-up checklist for any missed appointments.
          </p>
        </button>

        <button
          type="button"
          disabled={loading}
          onClick={() => runTask('growth')}
          className="p-5 rounded-2xl bg-white border border-[#CCDCE1] hover:border-[#E6B55C] text-left space-y-2 transition-colors cursor-pointer disabled:opacity-60"
        >
          <MgIcon name="trending-up" badge className="w-10 h-10" />
          <h2 className="text-base font-bold text-[#122337]">{t.ai.genGrowth}</h2>
          <p className="text-xs text-[#526270]">
            Summarizes child weight/height trajectory for quick care-team attention.
          </p>
        </button>
      </div>

      {/* Custom Safe Prompt + Optional Google Web Search Grounding */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (question.trim()) runTask('ask');
        }}
        className="bg-white border border-[#CCDCE1] rounded-2xl p-4 space-y-3"
      >
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={t.ai.askPlaceholder}
            className="flex-1 px-4 py-3 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm text-[#122337]"
          />
          <button
            type="submit"
            disabled={loading || !question.trim()}
            className="px-6 py-3 rounded-xl bg-[#1C9B91] hover:bg-[#147971] text-white font-bold text-sm cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            {loading
              ? t.common.loading
              : useWebSearch
              ? 'Search Web & Ask'
              : t.ai.askButton}
          </button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#526270]">
          <label className="inline-flex items-center gap-2 font-semibold text-[#122337] cursor-pointer">
            <input
              type="checkbox"
              checked={useWebSearch}
              onChange={(e) => setUseWebSearch(e.target.checked)}
              className="w-4 h-4 accent-[#1C9B91] rounded cursor-pointer"
            />
            <span>Include Live Google Web Search Sources (uses server GEMINI_API_KEY)</span>
          </label>
          <span>No names or phone numbers are sent</span>
        </div>
      </form>

      {/* Output Box */}
      {result && (
        <div className="bg-white border-2 border-[#122337] rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span
                className={`text-xs font-extrabold px-3 py-1 rounded-md ${
                  result.badge === 'AI'
                    ? 'bg-[#1C9B91] text-white'
                    : 'bg-[#E6B55C] text-[#122337]'
                }`}
              >
                {result.badge === 'AI' ? t.ai.modeAi : t.ai.modeBasic}
              </span>
              <span className="text-xs font-semibold text-[#526270]">
                {result.badge === 'AI'
                  ? 'Generated by Gemini Server Proxy'
                  : 'Rule-based offline/fallback support'}
              </span>
            </div>

            {result.text && (
              <button
                type="button"
                disabled={sendingSms}
                onClick={handleDispatchSms}
                className="px-4 py-2 rounded-xl bg-[#122337] hover:bg-[#1e3856] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
              >
                {sendingSms ? 'Sending SMS...' : `Send to ${selectedBen?.name} via SMS`}
              </button>
            )}
          </div>

          {result.error ? (
            <div className="p-3.5 rounded-xl bg-[#FFF5F3] border border-[#EE7869] text-xs font-bold text-[#B91C1C]">
              {result.error}
            </div>
          ) : (
            <p className="text-base text-[#122337] leading-relaxed whitespace-pre-line">{result.text}</p>
          )}

          {result.webSources && result.webSources.length > 0 && (
            <div className="p-3.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] space-y-2">
              <p className="text-xs font-extrabold text-[#122337]">Verified Web Sources</p>
              <ul className="space-y-1 text-xs">
                {result.webSources.map((src, idx) => (
                  <li key={`${src.uri}-${idx}`}>
                    <a
                      href={src.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#147971] hover:underline break-all"
                    >
                      {src.title || src.uri} ↗
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {smsNotice && (
            <div
              className={`p-3 rounded-xl border text-xs font-bold ${
                smsNotice.ok
                  ? 'bg-[#DCF4EE] border-[#1C9B91] text-[#147971]'
                  : 'bg-[#FFF5F3] border-[#EE7869] text-[#B91C1C]'
              }`}
            >
              {smsNotice.text}
            </div>
          )}

          <div className="p-3.5 rounded-xl bg-[#FFF3E0] border border-[#E6B55C] text-xs font-semibold text-[#122337]">
            {result.disclaimer || AI_DISCLAIMER}
          </div>
        </div>
      )}

      {!result && (
        <div className="p-4 rounded-xl bg-[#FFF3E0] border border-[#E6B55C] text-xs font-semibold text-[#122337]">
          {AI_DISCLAIMER}
        </div>
      )}
    </div>
  );
};
