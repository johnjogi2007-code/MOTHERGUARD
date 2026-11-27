import React, { useState } from 'react';
import {
  Beneficiary,
  BeneficiaryCategory,
  CheckupItem,
  ChildRecord,
  Language,
  MaternalHealthRecord,
  NutritionLog,
  UserRole,
} from '../../types/motherguard';
import { CARE_PICTURES } from '../../lib/realWorldStandards';
import { getTranslations } from '../../services/i18n';
import { MgIcon } from './MgIcon';

interface BeneficiariesScreenProps {
  language: Language;
  role: UserRole;
  beneficiaries: Beneficiary[];
  checkups: CheckupItem[];
  maternalRecords: MaternalHealthRecord[];
  nutritionLogs: NutritionLog[];
  childrenList: ChildRecord[];
  onRegisterBeneficiary: (
    data: Omit<Beneficiary, 'id' | 'registeredAt'>,
    childExtra?: { childName: string; childAgeMonths: number; childGender: 'girl' | 'boy' }
  ) => void;
}

export const BeneficiariesScreen: React.FC<BeneficiariesScreenProps> = ({
  language,
  role,
  beneficiaries,
  checkups,
  maternalRecords,
  nutritionLogs,
  childrenList,
  onRegisterBeneficiary,
}) => {
  const t = getTranslations(language);
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState<'all' | BeneficiaryCategory>('all');
  const [selectedId, setSelectedId] = useState<string>(beneficiaries[0]?.id || '');
  const [showForm, setShowForm] = useState(false);

  // Registration form fields
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [age, setAge] = useState('25');
  const [bloodGroup, setBloodGroup] = useState('O+');
  const [category, setCategory] = useState<BeneficiaryCategory>('pregnant');
  const [pregnancyWeek, setPregnancyWeek] = useState('20');
  const [dueDate, setDueDate] = useState('2026-09-15');
  const [allergies, setAllergies] = useState('None reported');
  const [anganwadiCentre, setAnganwadiCentre] = useState('Kacheripady Anganwadi Centre #14');
  const [ward, setWard] = useState('Ward 14 — Kacheripady');
  const [guardianName, setGuardianName] = useState('');
  const [childName, setChildName] = useState('');
  const [childAgeMonths, setChildAgeMonths] = useState('6');
  const [childGender, setChildGender] = useState<'girl' | 'boy'>('girl');
  const [formError, setFormError] = useState<string | null>(null);

  const filtered = beneficiaries.filter((b) => {
    const matchesCat = filterCat === 'all' || b.category === filterCat;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      b.name.toLowerCase().includes(q) ||
      b.phone.toLowerCase().includes(q) ||
      b.ward.toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  const activeProfile =
    beneficiaries.find((b) => b.id === selectedId) || filtered[0] || beneficiaries[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const digits = phone.replace(/\D/g, '');
    const parsedAge = Number(age);
    if (!name.trim() || !guardianName.trim()) {
      setFormError('Beneficiary name and family/guardian name are required.');
      return;
    }
    if (digits.length < 10) {
      setFormError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!Number.isFinite(parsedAge) || parsedAge < 1 || parsedAge > 60) {
      setFormError('Please enter a valid age.');
      return;
    }
    if (category === 'child' && !childName.trim()) {
      setFormError('Please enter the child name.');
      return;
    }

    onRegisterBeneficiary(
      {
        name: name.trim(),
        phone: phone.trim(),
        age: parsedAge,
        bloodGroup,
        category,
        pregnancyWeek: category === 'pregnant' ? Number(pregnancyWeek) || 12 : undefined,
        dueDate: category === 'pregnant' ? dueDate : undefined,
        allergies: allergies.trim() || 'None reported',
        anganwadiCentre: anganwadiCentre.trim(),
        ward: ward.trim(),
        guardianName: guardianName.trim(),
      },
      category === 'child' || category === 'mother'
        ? childName.trim()
          ? {
              childName: childName.trim(),
              childAgeMonths: Math.max(0, Number(childAgeMonths) || 0),
              childGender,
            }
          : undefined
        : undefined
    );

    setName('');
    setPhone('');
    setGuardianName('');
    setChildName('');
    setShowForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#CCDCE1] rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-8 p-6 flex flex-col justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#122337]">
              {t.beneficiaries.title}
            </h1>
            <p className="mt-1 text-sm text-[#526270]">{t.beneficiaries.subtitle}</p>
          </div>
          {(role === 'worker' || role === 'admin' || role === 'beneficiary') && (
            <div>
              <button
                type="button"
                onClick={() => setShowForm((v) => !v)}
                className="px-5 py-3 rounded-xl bg-[#1C9B91] hover:bg-[#147971] text-white font-bold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <MgIcon name="user-plus" className="w-5 h-5 [&>svg]:stroke-white" />
                <span>{showForm ? t.common.close : t.beneficiaries.registerNew}</span>
              </button>
            </div>
          )}
        </div>
        <div className="lg:col-span-4 min-h-[150px]">
          <img
            src={CARE_PICTURES.anganwadi.src}
            alt={CARE_PICTURES.anganwadi.alt}
            className="w-full h-full object-cover"
            referrerPolicy="no-referrer"
          />
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border-2 border-[#1C9B91] rounded-2xl p-6 space-y-4"
        >
          <h2 className="text-lg font-bold text-[#122337]">{t.beneficiaries.registerNew}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#526270] mb-1">Full Name *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Priya Suresh"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#526270] mb-1">Mobile Phone *</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98470 55123"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#526270] mb-1">Category *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as BeneficiaryCategory)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm"
              >
                <option value="pregnant">Pregnant Woman</option>
                <option value="mother">New Mother</option>
                <option value="child">Child / Infant Family</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#526270] mb-1">Age (years)</label>
              <input
                type="number"
                min={1}
                max={60}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#526270] mb-1">Blood Group</label>
              <select
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm"
              >
                {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#526270] mb-1">
                Guardian / Family Contact *
              </label>
              <input
                type="text"
                value={guardianName}
                onChange={(e) => setGuardianName(e.target.value)}
                placeholder="e.g. Suresh Babu (Spouse)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm"
              />
            </div>

            {category === 'pregnant' && (
              <>
                <div>
                  <label className="block text-xs font-bold text-[#526270] mb-1">
                    Pregnancy Week (1–42)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={42}
                    value={pregnancyWeek}
                    onChange={(e) => setPregnancyWeek(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#526270] mb-1">
                    Expected Due Date
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm tabular-nums"
                  />
                </div>
              </>
            )}

            {(category === 'child' || category === 'mother') && (
              <>
                <div>
                  <label className="block text-xs font-bold text-[#526270] mb-1">
                    Child Name {category === 'child' ? '*' : '(optional)'}
                  </label>
                  <input
                    type="text"
                    value={childName}
                    onChange={(e) => setChildName(e.target.value)}
                    placeholder="e.g. Devika Suresh"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#526270] mb-1">
                    Child Age (months)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={childAgeMonths}
                    onChange={(e) => setChildAgeMonths(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#526270] mb-1">
                    Child Gender
                  </label>
                  <select
                    value={childGender}
                    onChange={(e) => setChildGender(e.target.value as 'girl' | 'boy')}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm"
                  >
                    <option value="girl">Girl</option>
                    <option value="boy">Boy</option>
                  </select>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-bold text-[#526270] mb-1">Allergies</label>
              <input
                type="text"
                value={allergies}
                onChange={(e) => setAllergies(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#526270] mb-1">Anganwadi Centre</label>
              <input
                type="text"
                value={anganwadiCentre}
                onChange={(e) => setAnganwadiCentre(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#526270] mb-1">Ward / Area</label>
              <input
                type="text"
                value={ward}
                onChange={(e) => setWard(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm"
              />
            </div>
          </div>

          {formError && <p className="text-sm font-semibold text-[#B91C1C]">{formError}</p>}

          <div className="flex items-center gap-3">
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-[#1C9B91] hover:bg-[#147971] text-white font-bold text-sm cursor-pointer"
            >
              Save Beneficiary
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm font-semibold text-[#122337] cursor-pointer"
            >
              {t.common.cancel}
            </button>
          </div>
        </form>
      )}

      {/* Search + Category Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t.beneficiaries.searchPlaceholder}
          className="w-full md:max-w-md px-4 py-2.5 rounded-xl bg-white border border-[#CCDCE1] text-sm text-[#122337]"
        />
        <div className="inline-flex items-center gap-1 p-1 bg-white border border-[#CCDCE1] rounded-xl self-start">
          {(['all', 'pregnant', 'mother', 'child'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilterCat(cat)}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                filterCat === cat
                  ? 'bg-[#122337] text-white'
                  : 'text-[#526270] hover:text-[#122337]'
              }`}
            >
              {t.beneficiaries[cat]}
            </button>
          ))}
        </div>
      </div>

      {/* Master-Detail Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white border border-[#CCDCE1] rounded-2xl divide-y divide-[#E5EEF1]">
          {filtered.length === 0 ? (
            <p className="p-6 text-sm text-[#526270]">{t.beneficiaries.empty}</p>
          ) : (
            filtered.map((ben) => {
              const isSelected = activeProfile?.id === ben.id;
              const benMissed = checkups.filter(
                (c) => c.beneficiaryId === ben.id && c.status === 'missed'
              ).length;
              return (
                <button
                  key={ben.id}
                  type="button"
                  onClick={() => setSelectedId(ben.id)}
                  className={`w-full text-left p-4 flex items-center justify-between gap-4 transition-colors cursor-pointer ${
                    isSelected ? 'bg-[#DCF4EE]/55' : 'hover:bg-[#F8F7F2]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-base font-bold text-[#122337] truncate">{ben.name}</p>
                      {benMissed > 0 && (
                        <span className="text-xs font-bold text-[#B91C1C]">
                          · {benMissed} Missed
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#526270] mt-0.5 tabular-nums">
                      {ben.category === 'pregnant' && ben.pregnancyWeek
                        ? `Pregnant · Week ${ben.pregnancyWeek}`
                        : ben.category === 'mother'
                        ? 'New Mother'
                        : 'Child Care'}{' '}
                      · Age {ben.age} · Blood {ben.bloodGroup} · {ben.ward}
                    </p>
                    <p className="text-xs text-[#1C9B91] font-medium mt-0.5 tabular-nums">
                      {ben.phone}
                    </p>
                  </div>
                  <span className="text-xs font-bold text-[#122337] whitespace-nowrap shrink-0">
                    {t.beneficiaries.viewProfile} →
                  </span>
                </button>
              );
            })
          )}
        </div>

        {/* Profile Detail Panel */}
        <div className="lg:col-span-5 bg-white border border-[#CCDCE1] rounded-2xl p-6 space-y-5">
          {activeProfile ? (
            <>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-[#1C9B91] uppercase tracking-wide">
                    {activeProfile.category}
                  </p>
                  <h2 className="text-xl font-extrabold text-[#122337] mt-0.5">
                    {activeProfile.name}
                  </h2>
                  <p className="text-xs text-[#526270] mt-1">{activeProfile.anganwadiCentre}</p>
                </div>
                <MgIcon name="user" badge className="w-11 h-11" />
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm bg-[#F8F7F2] rounded-xl p-4 border border-[#CCDCE1]">
                <div>
                  <p className="text-xs text-[#526270]">Phone</p>
                  <p className="font-semibold text-[#122337] tabular-nums">{activeProfile.phone}</p>
                </div>
                <div>
                  <p className="text-xs text-[#526270]">Blood &amp; Age</p>
                  <p className="font-semibold text-[#122337] tabular-nums">
                    {activeProfile.bloodGroup} · {activeProfile.age} yrs
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#526270]">Guardian</p>
                  <p className="font-semibold text-[#122337]">{activeProfile.guardianName}</p>
                </div>
                <div>
                  <p className="text-xs text-[#526270]">Allergies</p>
                  <p className="font-semibold text-[#122337]">{activeProfile.allergies}</p>
                </div>
              </div>

              <div>
                <h3 className="text-sm font-bold text-[#122337] mb-2">Linked Care Summary</h3>
                <ul className="space-y-1.5 text-sm text-[#526270]">
                  <li className="tabular-nums">
                    ANC / Health Records:{' '}
                    <strong className="text-[#122337]">
                      {maternalRecords.filter((r) => r.beneficiaryId === activeProfile.id).length}
                    </strong>
                  </li>
                  <li className="tabular-nums">
                    Check-up Visits:{' '}
                    <strong className="text-[#122337]">
                      {checkups.filter((c) => c.beneficiaryId === activeProfile.id).length}
                    </strong>
                  </li>
                  <li className="tabular-nums">
                    Nutrition Logs:{' '}
                    <strong className="text-[#122337]">
                      {nutritionLogs.filter((n) => n.beneficiaryId === activeProfile.id).length}
                    </strong>
                  </li>
                  <li className="tabular-nums">
                    Registered Children:{' '}
                    <strong className="text-[#122337]">
                      {childrenList
                        .filter((ch) => ch.beneficiaryId === activeProfile.id)
                        .map((c) => c.name)
                        .join(', ') || 'None'}
                    </strong>
                  </li>
                </ul>
              </div>
            </>
          ) : (
            <p className="text-sm text-[#526270]">Select a beneficiary to view details.</p>
          )}
        </div>
      </div>
    </div>
  );
};
