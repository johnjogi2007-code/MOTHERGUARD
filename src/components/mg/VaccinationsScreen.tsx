import React, { useState } from 'react';
import {
  ChildRecord,
  Language,
  NearbyCentre,
  VaccinationItem,
  VerifiedPhoneConfig,
} from '../../types/motherguard';
import { CARE_PICTURES, INDIA_UIP_SCHEDULE } from '../../lib/realWorldStandards';
import { getTranslations } from '../../services/i18n';
import { PhoneSecurityAlertCard } from './PhoneSecurityAlertCard';
import { sendSms } from '../../services/sms';

interface VaccinationsScreenProps {
  language: Language;
  childrenList: ChildRecord[];
  vaccinations: VaccinationItem[];
  centres: NearbyCentre[];
  phoneSecurity: VerifiedPhoneConfig;
  onSavePhoneSecurity: (patch: Partial<VerifiedPhoneConfig>) => void;
  onMarkDone: (id: string) => void;
  onSmsLogged: () => void;
  onOpenSmsShield: () => void;
}

export const VaccinationsScreen: React.FC<VaccinationsScreenProps> = ({
  language,
  childrenList,
  vaccinations,
  centres,
  phoneSecurity,
  onSavePhoneSecurity,
  onMarkDone,
  onSmsLogged,
  onOpenSmsShield,
}) => {
  const t = getTranslations(language);
  const [selectedChildId, setSelectedChildId] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | VaccinationItem['status']>('all');
  const [toast, setToast] = useState<{ ok: boolean; text: string; vac?: VaccinationItem } | null>(null);
  const [sendingId, setSendingId] = useState<string | null>(null);

  const preferredCentre =
    centres.find((c) => c.id === phoneSecurity.preferredCentreId) || centres[0];

  const visibleVaccines = vaccinations.filter((v) => {
    const childMatch = selectedChildId === 'all' || v.childId === selectedChildId;
    const statusMatch = statusFilter === 'all' || v.status === statusFilter;
    return childMatch && statusMatch;
  });

  const handleSend = async (vac: VaccinationItem) => {
    const child = childrenList.find((c) => c.id === vac.childId);
    if (!child) return;
    const targetPhone = phoneSecurity.verified ? phoneSecurity.phone : child.motherPhone;
    const targetCentre = preferredCentre?.name || vac.centreName;
    const msg = `[MOTHERGUARD UIP Alert] ${child.name} (${child.ageMonths}m): ${vac.vaccineName} is ${
      vac.status === 'missed' ? 'OVERDUE' : 'due'
    } (${vac.dueDate}). Visit ${targetCentre} for free UIP dose.`;
    setSendingId(vac.id);
    setToast(null);
    try {
      const res = await sendSms(targetPhone, msg, {
        recipientName: child.motherName,
        category: 'vaccination',
      });
      onSmsLogged();
      if (res.ok) {
        setToast({
          ok: true,
          text: `Vaccination alert SMS Sent to ${res.to}${res.sid ? ` (SID: ${res.sid})` : ''}.`,
        });
      } else {
        setToast({
          ok: false,
          text: `Failed to send vaccination SMS to ${res.to}: ${res.error || 'Unknown error'}`,
          vac,
        });
      }
    } finally {
      setSendingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Picturized Header */}
      <div className="bg-white border border-[#CCDCE1] rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-8 p-6 flex flex-col justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#122337]">
              {t.vaccinations.title}
            </h1>
            <p className="mt-1 text-sm text-[#526270]">{t.vaccinations.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={selectedChildId}
              onChange={(e) => setSelectedChildId(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm font-semibold text-[#122337]"
            >
              <option value="all">{t.vaccinations.allChildren}</option>
              {childrenList.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  {ch.name} ({ch.ageMonths}m)
                </option>
              ))}
            </select>

            <div className="inline-flex items-center gap-1 p-1 bg-[#F8F7F2] border border-[#CCDCE1] rounded-xl">
              {(
                [
                  ['all', 'All'],
                  ['missed', t.vaccinations.missed],
                  ['due_soon', t.vaccinations.dueSoon],
                  ['done', t.vaccinations.done],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setStatusFilter(val)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                    statusFilter === val
                      ? 'bg-[#122337] text-white'
                      : 'text-[#526270] hover:text-[#122337]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 min-h-[160px]">
          <img
            src={CARE_PICTURES.vaccine.src}
            alt={CARE_PICTURES.vaccine.alt}
            className="w-full h-full object-cover"
            referrerPolicy="no-referrer"
          />
        </div>
      </div>

      {/* Phone Number Connection, OTP Security & Nearby Anganwadi Centre Alert Card */}
      <PhoneSecurityAlertCard
        phoneSecurity={phoneSecurity}
        centres={centres}
        onSavePhoneSecurity={onSavePhoneSecurity}
        onSmsLogged={onSmsLogged}
        onOpenSmsShield={onOpenSmsShield}
      />

      {toast && (
        <div
          className={`p-4 rounded-xl border text-sm font-semibold flex flex-wrap items-center justify-between gap-3 ${
            toast.ok
              ? 'bg-[#DCF4EE] border-[#1C9B91] text-[#147971]'
              : 'bg-[#FFF5F3] border-[#EE7869] text-[#B91C1C]'
          }`}
        >
          <span>{toast.text}</span>
          {!toast.ok && toast.vac && (
            <button
              type="button"
              disabled={sendingId === toast.vac.id}
              onClick={() => handleSend(toast.vac!)}
              className="px-3.5 py-1.5 rounded-lg bg-[#B91C1C] text-white text-xs font-bold cursor-pointer"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* Active Immunization Tracker */}
      <div className="bg-white border border-[#CCDCE1] rounded-2xl overflow-hidden">
        {visibleVaccines.length === 0 ? (
          <p className="p-6 text-sm text-[#526270]">No vaccination items match this filter.</p>
        ) : (
          <div className="divide-y divide-[#E5EEF1]">
            {visibleVaccines.map((vac) => {
              const child = childrenList.find((c) => c.id === vac.childId);
              const isMissed = vac.status === 'missed';
              const isDone = vac.status === 'done';
              return (
                <div
                  key={vac.id}
                  className={`p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                    isMissed ? 'bg-[#FFF5F3]' : ''
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-extrabold text-[#122337]">
                        {child?.name || 'Child'}
                      </span>
                      <span className="text-xs text-[#526270]">
                        · Parent: {child?.motherName} ({child?.motherPhone})
                      </span>
                    </div>
                    <p className="text-sm font-bold text-[#1C9B91]">{vac.vaccineName}</p>
                    <p className="text-xs text-[#526270] tabular-nums">
                      Stage: {vac.dueAgeLabel} · Due: {vac.dueDate} · {vac.centreName}
                      {vac.completedDate ? ` · Given on ${vac.completedDate}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <span
                      className={`text-xs font-extrabold px-3 py-1.5 rounded-lg ${
                        isMissed
                          ? 'bg-[#FFE4E0] text-[#B91C1C]'
                          : isDone
                          ? 'bg-[#DCF4EE] text-[#147971]'
                          : 'bg-[#FFF3E0] text-[#9A6700]'
                      }`}
                    >
                      {isMissed
                        ? t.vaccinations.missed
                        : isDone
                        ? t.vaccinations.done
                        : t.vaccinations.dueSoon}
                    </span>

                    {!isDone && (
                      <>
                        <button
                          type="button"
                          onClick={() => onMarkDone(vac.id)}
                          className="px-4 py-2.5 rounded-xl bg-[#1C9B91] hover:bg-[#147971] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                        >
                          {t.vaccinations.markDone}
                        </button>
                        <button
                          type="button"
                          disabled={sendingId === vac.id}
                          onClick={() => handleSend(vac)}
                          className="px-4 py-2.5 rounded-xl bg-[#122337] hover:bg-[#1e3856] disabled:opacity-60 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                        >
                          {sendingId === vac.id ? 'Sending...' : t.vaccinations.sendReminder}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Real-World Grounded India UIP Immunization Schedule */}
      <div className="bg-white border border-[#CCDCE1] rounded-2xl p-6 space-y-3">
        <div>
          <h2 className="text-lg font-extrabold text-[#122337]">
            India Universal Immunization Programme (UIP) Reference (0–24 Months)
          </h2>
          <p className="text-xs text-[#526270]">
            Free government immunization schedule provided across ICDS Anganwadi &amp; PHC centres (*JE in endemic districts).
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-[#CCDCE1] text-xs text-[#526270]">
                <th className="py-2 pr-4">Age Stage</th>
                <th className="py-2 pr-4">Core UIP Vaccines</th>
                <th className="py-2">Protection Covered</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5EEF1]">
              {INDIA_UIP_SCHEDULE.map((row) => (
                <tr key={row.stage}>
                  <td className="py-2.5 pr-4 font-bold text-[#122337] whitespace-nowrap">
                    {row.stage}
                  </td>
                  <td className="py-2.5 pr-4 font-semibold text-[#1C9B91]">{row.vaccines}</td>
                  <td className="py-2.5 text-[#526270]">{row.purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
