import React, { useEffect, useState } from 'react';
import {
  Beneficiary,
  CheckupItem,
  Language,
  MaternalHealthRecord,
  NutritionLog,
} from '../../types/motherguard';
import { CARE_PICTURES } from '../../lib/realWorldStandards';
import { formatLocalDate } from '../../services/db';
import { getTranslations } from '../../services/i18n';
import { MgIcon } from './MgIcon';
import { sendSms } from '../../services/sms';

interface PregnancyHealthScreenProps {
  language: Language;
  beneficiaries: Beneficiary[];
  checkups: CheckupItem[];
  maternalRecords: MaternalHealthRecord[];
  nutritionLogs: NutritionLog[];
  onAddMaternalRecord: (rec: Omit<MaternalHealthRecord, 'id'>) => void;
  onMarkCheckupCompleted: (id: string) => void;
  onAddNutritionLog: (log: Omit<NutritionLog, 'id'>) => void;
  onSmsLogged?: () => void;
}

export const PregnancyHealthScreen: React.FC<PregnancyHealthScreenProps> = ({
  language,
  beneficiaries,
  checkups,
  maternalRecords,
  nutritionLogs,
  onAddMaternalRecord,
  onMarkCheckupCompleted,
  onAddNutritionLog,
  onSmsLogged,
}) => {
  const t = getTranslations(language);
  const pregnantOrMothers = beneficiaries.filter(
    (b) => b.category === 'pregnant' || b.category === 'mother'
  );
  const [selectedId, setSelectedId] = useState<string>(pregnantOrMothers[0]?.id || '');
  const activeBen =
    pregnantOrMothers.find((b) => b.id === selectedId) || pregnantOrMothers[0];

  // Maternal record form
  const [bpSystolic, setBpSystolic] = useState('118');
  const [bpDiastolic, setBpDiastolic] = useState('76');
  const [weightKg, setWeightKg] = useState('61.5');
  const [hemoglobin, setHemoglobin] = useState('11.5');
  const [recordNotes, setRecordNotes] = useState('');
  const [recordError, setRecordError] = useState<string | null>(null);

  // Nutrition form
  const [mealType, setMealType] = useState('Mid-day Meal & IFA');
  const [mealItems, setMealItems] = useState('');
  const [caloriesEstimate, setCaloriesEstimate] = useState('550');
  const [ironFolicTaken, setIronFolicTaken] = useState(true);
  const [nutritionNotes, setNutritionNotes] = useState('');
  const [nutritionError, setNutritionError] = useState<string | null>(null);

  // Check-up reminder SMS state
  const [sendingCheckupId, setSendingCheckupId] = useState<string | null>(null);
  const [checkupSmsFeedback, setCheckupSmsFeedback] = useState<{
    ok: boolean;
    text: string;
    checkup?: CheckupItem;
  } | null>(null);

  useEffect(() => {
    if (pregnantOrMothers.length > 0 && !pregnantOrMothers.some((b) => b.id === selectedId)) {
      setSelectedId(pregnantOrMothers[0].id);
    }
  }, [pregnantOrMothers, selectedId]);

  useEffect(() => {
    setRecordError(null);
    setNutritionError(null);
    setCheckupSmsFeedback(null);
  }, [activeBen?.id]);

  if (!activeBen) {
    return (
      <div className="bg-white border border-[#CCDCE1] rounded-2xl p-6 text-sm text-[#526270]">
        No maternal beneficiaries found. Register a beneficiary first.
      </div>
    );
  }

  const week = activeBen.pregnancyWeek || 0;
  const trimester = week > 0 ? (week <= 12 ? 1 : week <= 27 ? 2 : 3) : null;
  const progressPct = week > 0 ? Math.min(100, Math.round((week / 40) * 100)) : 100;

  const benCheckups = checkups.filter((c) => c.beneficiaryId === activeBen.id);
  const benRecords = maternalRecords.filter((r) => r.beneficiaryId === activeBen.id);
  const benNutrition = nutritionLogs.filter((n) => n.beneficiaryId === activeBen.id);

  const handleAddRecord = (e: React.FormEvent) => {
    e.preventDefault();
    setRecordError(null);
    const sys = Number(bpSystolic);
    const dia = Number(bpDiastolic);
    const wt = Number(weightKg);
    const hb = Number(hemoglobin);
    if (sys < 70 || sys > 220 || dia < 40 || dia > 140) {
      setRecordError('Enter valid blood pressure values (e.g. 118 / 76).');
      return;
    }
    if (wt < 30 || wt > 160 || hb < 4 || hb > 20) {
      setRecordError('Enter valid weight (kg) and hemoglobin (g/dL).');
      return;
    }
    onAddMaternalRecord({
      beneficiaryId: activeBen.id,
      recordedDate: formatLocalDate(),
      bpSystolic: sys,
      bpDiastolic: dia,
      weightKg: wt,
      hemoglobin: hb,
      notes: recordNotes.trim() || 'Routine maternal vital check recorded.',
    });
    setRecordNotes('');
  };

  const handleAddNutrition = (e: React.FormEvent) => {
    e.preventDefault();
    setNutritionError(null);
    if (!mealItems.trim()) {
      setNutritionError('Please list meal items or ration consumed.');
      return;
    }
    onAddNutritionLog({
      beneficiaryId: activeBen.id,
      date: formatLocalDate(),
      mealType,
      items: mealItems.trim(),
      ironFolicTaken,
      caloriesEstimate: Math.max(50, Number(caloriesEstimate) || 400),
      notes: nutritionNotes.trim() || 'Logged via MOTHERGUARD',
    });
    setMealItems('');
    setNutritionNotes('');
  };

  const handleSendCheckupReminder = async (chk: CheckupItem) => {
    setCheckupSmsFeedback(null);
    setSendingCheckupId(chk.id);
    try {
      const statusText = chk.status === 'missed' ? 'OVERDUE / MISSED' : 'upcoming';
      const msg = `[MOTHERGUARD ANC Reminder] ${activeBen.name}: Your ${statusText} check-up "${chk.title}" is scheduled for ${chk.dueDate}. ${chk.notes}`;
      const res = await sendSms(activeBen.phone, msg, {
        recipientName: activeBen.name,
        category: 'appointment',
      });
      onSmsLogged?.();
      if (res.ok) {
        setCheckupSmsFeedback({
          ok: true,
          text: `Check-up reminder SMS Sent to ${res.to}${res.sid ? ` (SID: ${res.sid})` : ''}.`,
        });
      } else {
        setCheckupSmsFeedback({
          ok: false,
          text: `Failed to send check-up SMS to ${res.to}: ${res.error || 'Unknown backend error'}`,
          checkup: chk,
        });
      }
    } finally {
      setSendingCheckupId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#CCDCE1] rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-8 p-6 flex flex-col justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#122337]">
              {t.pregnancy.title}
            </h1>
            <p className="mt-1 text-sm text-[#526270]">{t.pregnancy.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="maternal-select" className="text-xs font-bold text-[#526270]">
              Mother:
            </label>
            <select
              id="maternal-select"
              value={activeBen.id}
              onChange={(e) => setSelectedId(e.target.value)}
              className="px-4 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm font-bold text-[#122337]"
            >
              {pregnantOrMothers.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.category === 'pregnant' ? `Week ${b.pregnancyWeek}` : 'Mother'})
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="lg:col-span-4 min-h-[150px]">
          <img
            src={CARE_PICTURES.nutrition.src}
            alt={CARE_PICTURES.nutrition.alt}
            className="w-full h-full object-cover"
            referrerPolicy="no-referrer"
          />
        </div>
      </div>

      {/* Pregnancy Progress Tracker */}
      {activeBen.category === 'pregnant' && (
        <div className="bg-white border border-[#CCDCE1] rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <MgIcon name="heart" badge className="w-11 h-11" />
              <div>
                <h2 className="text-lg font-extrabold text-[#122337]">
                  {activeBen.name} · {t.pregnancy.week} {week} / 40
                </h2>
                <p className="text-sm text-[#526270] tabular-nums">
                  {t.pregnancy.trimester} {trimester} · {t.pregnancy.dueDate}:{' '}
                  <strong className="text-[#122337]">{activeBen.dueDate}</strong>
                </p>
              </div>
            </div>
            <span className="text-sm font-extrabold text-[#1C9B91] tabular-nums">
              {progressPct}% complete
            </span>
          </div>

          <div className="w-full h-3.5 rounded-full bg-[#DCF4EE] overflow-hidden">
            <div
              className="h-full bg-[#1C9B91] rounded-full transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="grid grid-cols-3 text-xs font-semibold text-[#526270]">
            <span>Trimester 1 (Wks 1–12)</span>
            <span className="text-center">Trimester 2 (Wks 13–27)</span>
            <span className="text-right">Trimester 3 (Wks 28–40)</span>
          </div>
        </div>
      )}

      {/* Check-up Schedule + Maternal Vitals */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-white border border-[#CCDCE1] rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-[#122337]">{t.pregnancy.checkupSchedule}</h2>
          {checkupSmsFeedback && (
            <div
              className={`p-3 rounded-xl border text-xs font-bold flex flex-wrap items-center justify-between gap-2 ${
                checkupSmsFeedback.ok
                  ? 'bg-[#DCF4EE] border-[#1C9B91] text-[#147971]'
                  : 'bg-[#FFF5F3] border-[#EE7869] text-[#B91C1C]'
              }`}
            >
              <span>{checkupSmsFeedback.text}</span>
              {!checkupSmsFeedback.ok && checkupSmsFeedback.checkup && (
                <button
                  type="button"
                  onClick={() => handleSendCheckupReminder(checkupSmsFeedback.checkup!)}
                  className="px-3 py-1 rounded-lg bg-[#B91C1C] text-white text-xs font-bold cursor-pointer"
                >
                  Retry
                </button>
              )}
            </div>
          )}
          {benCheckups.length === 0 ? (
            <p className="text-sm text-[#526270]">No check-ups scheduled yet for this profile.</p>
          ) : (
            <div className="space-y-3">
              {benCheckups.map((chk) => {
                const isMissed = chk.status === 'missed';
                const isDone = chk.status === 'completed';
                return (
                  <div
                    key={chk.id}
                    className={`p-4 rounded-xl border space-y-2 ${
                      isMissed
                        ? 'bg-[#FFF5F3] border-[#EE7869]'
                        : isDone
                        ? 'bg-[#DCF4EE]/45 border-[#1C9B91]'
                        : 'bg-[#F8F7F2] border-[#CCDCE1]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-bold text-[#122337]">{chk.title}</p>
                      <span
                        className={`text-xs font-extrabold whitespace-nowrap shrink-0 ${
                          isMissed
                            ? 'text-[#B91C1C]'
                            : isDone
                            ? 'text-[#147971]'
                            : 'text-[#9A6700]'
                        }`}
                      >
                        {isMissed ? t.pregnancy.missedFlag : isDone ? 'Completed' : 'Upcoming'}
                      </span>
                    </div>
                    <p className="text-xs text-[#526270] tabular-nums">
                      Date: {chk.dueDate} · {chk.notes}
                    </p>
                    {!isDone && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => onMarkCheckupCompleted(chk.id)}
                          className="px-3.5 py-2 rounded-lg bg-[#1C9B91] hover:bg-[#147971] text-white text-xs font-bold cursor-pointer"
                        >
                          {t.pregnancy.markCompleted}
                        </button>
                        <button
                          type="button"
                          disabled={sendingCheckupId === chk.id}
                          onClick={() => handleSendCheckupReminder(chk)}
                          className="px-3.5 py-2 rounded-lg bg-[#122337] hover:bg-[#1e3856] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                        >
                          {sendingCheckupId === chk.id ? 'Sending SMS...' : 'Send Reminder SMS'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 bg-white border border-[#CCDCE1] rounded-2xl p-6 space-y-5">
          <h2 className="text-lg font-bold text-[#122337]">{t.pregnancy.maternalRecords}</h2>

          <form onSubmit={handleAddRecord} className="p-4 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] space-y-3">
            <p className="text-sm font-bold text-[#122337]">{t.pregnancy.addHealthLog}</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#526270] mb-1">BP Systolic</label>
                <input
                  type="number"
                  value={bpSystolic}
                  onChange={(e) => setBpSystolic(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-white border border-[#CCDCE1] text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#526270] mb-1">BP Diastolic</label>
                <input
                  type="number"
                  value={bpDiastolic}
                  onChange={(e) => setBpDiastolic(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-white border border-[#CCDCE1] text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#526270] mb-1">Weight (kg)</label>
                <input
                  type="number"
                  step="0.1"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-white border border-[#CCDCE1] text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#526270] mb-1">Hb (g/dL)</label>
                <input
                  type="number"
                  step="0.1"
                  value={hemoglobin}
                  onChange={(e) => setHemoglobin(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-white border border-[#CCDCE1] text-sm tabular-nums"
                />
              </div>
            </div>
            <input
              type="text"
              value={recordNotes}
              onChange={(e) => setRecordNotes(e.target.value)}
              placeholder="Clinical / Anganwadi notes..."
              className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-[#CCDCE1] text-sm"
            />
            {recordError && <p className="text-xs font-semibold text-[#B91C1C]">{recordError}</p>}
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#1C9B91] hover:bg-[#147971] text-white text-sm font-bold cursor-pointer"
            >
              {t.common.save}
            </button>
          </form>

          {benRecords.length === 0 ? (
            <p className="text-sm text-[#526270]">No maternal vitals recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-[#CCDCE1] text-xs text-[#526270]">
                    <th className="py-2.5 pr-3">Date</th>
                    <th className="py-2.5 pr-3 text-right">BP</th>
                    <th className="py-2.5 pr-3 text-right">Weight</th>
                    <th className="py-2.5 pr-3 text-right">Hb</th>
                    <th className="py-2.5">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5EEF1]">
                  {benRecords.map((rec) => (
                    <tr key={rec.id}>
                      <td className="py-3 pr-3 font-medium tabular-nums whitespace-nowrap">
                        {rec.recordedDate}
                      </td>
                      <td className="py-3 pr-3 text-right tabular-nums whitespace-nowrap">
                        {rec.bpSystolic}/{rec.bpDiastolic}
                      </td>
                      <td className="py-3 pr-3 text-right tabular-nums whitespace-nowrap">
                        {rec.weightKg.toFixed(1)} kg
                      </td>
                      <td
                        className={`py-3 pr-3 text-right font-bold tabular-nums whitespace-nowrap ${
                          rec.hemoglobin < 11 ? 'text-[#B91C1C]' : 'text-[#147971]'
                        }`}
                      >
                        {rec.hemoglobin.toFixed(1)}
                      </td>
                      <td className="py-3 text-[#526270]">{rec.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Nutrition Logs */}
      <div className="bg-white border border-[#CCDCE1] rounded-2xl p-6 space-y-5">
        <div className="flex items-center gap-3">
          <MgIcon name="apple" badge className="w-10 h-10" />
          <h2 className="text-lg font-bold text-[#122337]">{t.pregnancy.nutritionLogs}</h2>
        </div>

        <form onSubmit={handleAddNutrition} className="grid grid-cols-1 md:grid-cols-12 gap-3 p-4 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1]">
          <select
            value={mealType}
            onChange={(e) => setMealType(e.target.value)}
            className="md:col-span-3 px-3.5 py-2.5 rounded-xl bg-white border border-[#CCDCE1] text-sm"
          >
            <option value="Mid-day Meal & IFA">Mid-day Meal &amp; IFA</option>
            <option value="Anganwadi Take-Home Ration">Anganwadi Take-Home Ration</option>
            <option value="Breakfast">Breakfast</option>
            <option value="Complementary Feeding">Complementary Feeding</option>
          </select>
          <input
            type="text"
            value={mealItems}
            onChange={(e) => setMealItems(e.target.value)}
            placeholder="Foods consumed (e.g. ragi porridge, egg, greens)"
            className="md:col-span-4 px-3.5 py-2.5 rounded-xl bg-white border border-[#CCDCE1] text-sm"
          />
          <input
            type="number"
            value={caloriesEstimate}
            onChange={(e) => setCaloriesEstimate(e.target.value)}
            placeholder="kcal"
            className="md:col-span-2 px-3.5 py-2.5 rounded-xl bg-white border border-[#CCDCE1] text-sm tabular-nums"
          />
          <label className="md:col-span-2 flex items-center gap-2 px-3 py-2 text-xs font-bold text-[#122337]">
            <input
              type="checkbox"
              checked={ironFolicTaken}
              onChange={(e) => setIronFolicTaken(e.target.checked)}
              className="w-4 h-4 accent-[#1C9B91]"
            />
            IFA Taken
          </label>
          <button
            type="submit"
            className="md:col-span-1 px-4 py-2.5 rounded-xl bg-[#1C9B91] hover:bg-[#147971] text-white text-sm font-bold cursor-pointer"
          >
            Add
          </button>
          {nutritionError && (
            <p className="md:col-span-12 text-xs font-semibold text-[#B91C1C]">{nutritionError}</p>
          )}
        </form>

        {benNutrition.length === 0 ? (
          <p className="text-sm text-[#526270]">No nutrition logs recorded yet for {activeBen.name}.</p>
        ) : (
          <div className="divide-y divide-[#E5EEF1]">
            {benNutrition.map((log) => (
              <div key={log.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-[#122337]">
                    {log.mealType} · <span className="font-normal text-[#526270]">{log.items}</span>
                  </p>
                  <p className="text-xs text-[#526270] tabular-nums">
                    {log.date} · ~{log.caloriesEstimate} kcal · {log.notes}
                  </p>
                </div>
                <span
                  className={`text-xs font-bold whitespace-nowrap shrink-0 ${
                    log.ironFolicTaken ? 'text-[#147971]' : 'text-[#9A6700]'
                  }`}
                >
                  {log.ironFolicTaken ? 'IFA Supplement Taken' : 'IFA Pending'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
