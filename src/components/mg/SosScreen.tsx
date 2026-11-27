import React, { useEffect, useRef, useState } from 'react';
import {
  Beneficiary,
  Language,
  SosContactDelivery,
  SosEvent,
  TrustedContact,
  UserRole,
} from '../../types/motherguard';
import { getTranslations } from '../../services/i18n';
import { MgIcon } from './MgIcon';

interface SosScreenProps {
  language: Language;
  role: UserRole;
  activeBeneficiary?: Beneficiary;
  trustedContacts: TrustedContact[];
  sosEvents: SosEvent[];
  sosDeliveries: SosContactDelivery[];
  onRetrySosContact?: (contactId: string) => void;
  onAddContact: (contact: Omit<TrustedContact, 'id'>) => void;
  onUpdateContact: (id: string, patch: Partial<TrustedContact>) => void;
  onDeleteContact: (id: string) => void;
  onTriggerSosConfirmed: (payload: {
    latitude: number;
    longitude: number;
    mapsUrl: string;
    healthSummary: string;
    triggeredByName: string;
    triggeredByRole: UserRole;
  }) => void;
}

const KOCHI_FALLBACK = { lat: 9.9312, lng: 76.2673 };

export const SosScreen: React.FC<SosScreenProps> = ({
  language,
  role,
  activeBeneficiary,
  trustedContacts,
  sosEvents,
  sosDeliveries,
  onRetrySosContact,
  onAddContact,
  onUpdateContact,
  onDeleteContact,
  onTriggerSosConfirmed,
}) => {
  const t = getTranslations(language);

  const [countdown, setCountdown] = useState<number | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lng: number; source: 'gps' | 'fallback' }>({
    lat: KOCHI_FALLBACK.lat,
    lng: KOCHI_FALLBACK.lng,
    source: 'fallback',
  });
  const [sosError, setSosError] = useState<string | null>(null);

  // Trusted contact form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [relationInput, setRelationInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [priorityInput, setPriorityInput] = useState<'primary' | 'secondary'>('primary');
  const [contactError, setContactError] = useState<string | null>(null);

  const mountedRef = useRef(true);

  const subjectName = activeBeneficiary?.name || 'Ananya Nair';
  const healthSummary = activeBeneficiary
    ? `Name: ${activeBeneficiary.name}, Blood: ${activeBeneficiary.bloodGroup}${
        activeBeneficiary.pregnancyWeek ? `, Pregnancy Week: ${activeBeneficiary.pregnancyWeek}` : ''
      }, Allergies: ${activeBeneficiary.allergies || 'None'}`
    : 'Name: Ananya Nair, Blood: O+, Pregnancy Week: 28, Allergies: Penicillin';

  const latestSosContextRef = useRef({
    coords,
    healthSummary,
    subjectName,
    role,
    onTriggerSosConfirmed,
  });
  latestSosContextRef.current = {
    coords,
    healthSummary,
    subjectName,
    role,
    onTriggerSosConfirmed,
  };

  const captureLocation = () => {
    if (!('geolocation' in navigator)) {
      if (mountedRef.current) {
        setCoords({ lat: KOCHI_FALLBACK.lat, lng: KOCHI_FALLBACK.lng, source: 'fallback' });
      }
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (!mountedRef.current) return;
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
          source: 'gps',
        });
      },
      () => {
        if (!mountedRef.current) return;
        setCoords({ lat: KOCHI_FALLBACK.lat, lng: KOCHI_FALLBACK.lng, source: 'fallback' });
      },
      { enableHighAccuracy: true, timeout: 4000 }
    );
  };

  useEffect(() => {
    mountedRef.current = true;
    captureLocation();
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const handleStartSos = () => {
    setSosError(null);
    if (trustedContacts.length === 0) {
      setSosError(t.sos.noContacts);
      return;
    }
    captureLocation();
    setCountdown(3);
  };

  const handleCancelSos = () => {
    setCountdown(null);
  };

  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      const latest = latestSosContextRef.current;
      const mapsUrl = `https://maps.google.com/?q=${latest.coords.lat},${latest.coords.lng}`;
      latest.onTriggerSosConfirmed({
        latitude: latest.coords.lat,
        longitude: latest.coords.lng,
        mapsUrl,
        healthSummary: latest.healthSummary,
        triggeredByName: latest.subjectName,
        triggeredByRole: latest.role,
      });
      setCountdown(null);
      return;
    }
    const id = window.setTimeout(() => {
      setCountdown((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => window.clearTimeout(id);
  }, [countdown]);

  const resetContactForm = () => {
    setEditingId(null);
    setNameInput('');
    setRelationInput('');
    setPhoneInput('');
    setPriorityInput('primary');
    setContactError(null);
  };

  const handleSaveContact = (e: React.FormEvent) => {
    e.preventDefault();
    setContactError(null);
    const digits = phoneInput.replace(/\D/g, '');
    if (!nameInput.trim() || !relationInput.trim()) {
      setContactError('Name and relationship are required.');
      return;
    }
    if (digits.length < 10) {
      setContactError('Enter a valid 10-digit phone number.');
      return;
    }
    if (editingId) {
      onUpdateContact(editingId, {
        name: nameInput.trim(),
        relation: relationInput.trim(),
        phone: phoneInput.trim(),
        priority: priorityInput,
      });
    } else {
      onAddContact({
        name: nameInput.trim(),
        relation: relationInput.trim(),
        phone: phoneInput.trim(),
        priority: priorityInput,
      });
    }
    resetContactForm();
  };

  const handleEditClick = (contact: TrustedContact) => {
    setEditingId(contact.id);
    setNameInput(contact.name);
    setRelationInput(contact.relation);
    setPhoneInput(contact.phone);
    setPriorityInput(contact.priority);
    setContactError(null);
  };

  const sentCount = sosDeliveries.filter((d) => d.status === 'sent').length;
  const failedCount = sosDeliveries.filter((d) => d.status === 'failed').length;
  const sendingCount = sosDeliveries.filter((d) => d.status === 'sending').length;

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#CCDCE1] rounded-2xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#122337]">{t.sos.title}</h1>
            <p className="mt-2 text-sm sm:text-base text-[#526270]">{t.sos.subtitle}</p>
            <div className="mt-4 p-4 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] space-y-1.5 text-sm">
              <p className="font-semibold text-[#122337]">
                Essential Info Included in SOS SMS:
              </p>
              <p className="text-[#526270]">{healthSummary}</p>
              <p className="text-xs text-[#1C9B91] font-semibold tabular-nums">
                {t.sos.locationReady}: {coords.lat}, {coords.lng} ({coords.source === 'gps' ? t.sos.gpsActive : t.sos.kochiFallback})
              </p>
            </div>
          </div>

          {/* Giant Touch-Friendly One-Touch SOS Action */}
          <div className="flex flex-col items-center justify-center shrink-0">
            {countdown !== null ? (
              <div className="w-full sm:w-72 rounded-3xl bg-[#FFF5F3] border-2 border-[#D65141] p-6 text-center space-y-4">
                <p className="text-sm font-bold text-[#B91C1C]">{t.sos.countdownPrefix}</p>
                <p className="text-5xl font-extrabold text-[#D65141] tabular-nums">{countdown}</p>
                <p className="text-xs text-[#526270]">{t.sos.seconds}</p>
                <button
                  type="button"
                  onClick={handleCancelSos}
                  className="w-full py-3.5 px-5 rounded-xl bg-[#122337] hover:bg-[#1e3856] text-white font-bold text-base cursor-pointer transition-colors"
                >
                  {t.sos.cancelSos}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleStartSos}
                className="w-56 h-56 rounded-full bg-[#EE7869] hover:bg-[#D65141] active:scale-[0.98] text-white shadow-lg flex flex-col items-center justify-center gap-3 p-6 transition-all cursor-pointer border-8 border-[#FFE4E0]"
              >
                <MgIcon name="siren" className="w-14 h-14 [&>svg]:stroke-white" />
                <span className="text-lg font-extrabold text-center leading-snug">
                  {t.sos.holdButton}
                </span>
                <span className="text-xs font-medium text-white/90">
                  Alerts {trustedContacts.length} contact{trustedContacts.length === 1 ? '' : 's'}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Per-Contact Real SMS Delivery Status Panel */}
        {sosDeliveries.length > 0 && (
          <div className="mt-6 p-4 rounded-2xl border border-[#CCDCE1] bg-[#F8F7F2] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-extrabold text-[#122337]">
                Per-Contact SOS SMS Delivery Status
              </p>
              <span className="text-xs font-bold tabular-nums text-[#526270]">
                {sendingCount > 0
                  ? `Sending to ${sosDeliveries.length} contacts...`
                  : `${sentCount} Sent · ${failedCount} Failed`}
              </span>
            </div>

            {sendingCount === 0 && failedCount === 0 && sentCount > 0 && (
              <div className="p-3 rounded-xl bg-[#DCF4EE] border border-[#1C9B91] text-xs font-bold text-[#147971]">
                {t.sos.sentConfirmation}
              </div>
            )}

            {sendingCount === 0 && failedCount > 0 && (
              <div className="p-3 rounded-xl bg-[#FFF5F3] border border-[#EE7869] text-xs font-bold text-[#B91C1C]">
                {sentCount} of {sosDeliveries.length} SOS SMS sent. {failedCount} failed — check Backend URL / SMS settings or tap Retry below.
              </div>
            )}

            <div className="divide-y divide-[#E5EEF1] bg-white border border-[#CCDCE1] rounded-xl">
              {sosDeliveries.map((item) => (
                <div
                  key={item.contactId}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <p className="text-xs sm:text-sm font-bold text-[#122337]">
                      {item.contactName}{' '}
                      <span className="font-medium text-[#526270]">({item.relation})</span>
                    </p>
                    <p className="text-xs text-[#1C9B91] tabular-nums">{item.phone}</p>
                    {item.error && (
                      <p className="mt-1 text-xs font-semibold text-[#B91C1C]">{item.error}</p>
                    )}
                    {item.sid && (
                      <p className="mt-1 text-[11px] font-mono text-[#147971]">SID: {item.sid}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-xs font-extrabold px-2.5 py-1 rounded-lg ${
                        item.status === 'sent'
                          ? 'bg-[#DCF4EE] text-[#147971]'
                          : item.status === 'failed'
                          ? 'bg-[#FFE4E0] text-[#B91C1C]'
                          : 'bg-[#FFF3E0] text-[#9A6700]'
                      }`}
                    >
                      {item.status === 'sending'
                        ? 'Sending...'
                        : item.status === 'sent'
                        ? 'Sent'
                        : 'Failed'}
                    </span>
                    {item.status === 'failed' && onRetrySosContact && (
                      <button
                        type="button"
                        onClick={() => onRetrySosContact(item.contactId)}
                        className="px-3 py-1.5 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-bold cursor-pointer"
                      >
                        Retry
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {sosError && (
          <div className="mt-5 p-4 rounded-xl bg-[#FFF5F3] border border-[#EE7869] text-sm font-semibold text-[#B91C1C]">
            {sosError}
          </div>
        )}
      </div>

      {/* Trusted Contacts CRUD + SOS History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white border border-[#CCDCE1] rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#122337]">{t.sos.trustedContacts}</h2>
            <span className="text-xs font-semibold text-[#526270] tabular-nums">
              {trustedContacts.length} saved
            </span>
          </div>

          <form onSubmit={handleSaveContact} className="p-4 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] space-y-3">
            <p className="text-sm font-bold text-[#122337]">
              {editingId ? 'Edit Trusted Contact' : t.sos.addContact}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Contact full name"
                className="px-3.5 py-2.5 rounded-xl bg-white border border-[#CCDCE1] text-sm text-[#122337]"
              />
              <input
                type="text"
                value={relationInput}
                onChange={(e) => setRelationInput(e.target.value)}
                placeholder="Relation (e.g. Spouse, Mother)"
                className="px-3.5 py-2.5 rounded-xl bg-white border border-[#CCDCE1] text-sm text-[#122337]"
              />
              <input
                type="tel"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="+91 98470 00000"
                className="px-3.5 py-2.5 rounded-xl bg-white border border-[#CCDCE1] text-sm text-[#122337] tabular-nums"
              />
              <select
                value={priorityInput}
                onChange={(e) => setPriorityInput(e.target.value as 'primary' | 'secondary')}
                className="px-3.5 py-2.5 rounded-xl bg-white border border-[#CCDCE1] text-sm text-[#122337]"
              >
                <option value="primary">Primary Emergency Contact</option>
                <option value="secondary">Secondary Contact</option>
              </select>
            </div>
            {contactError && <p className="text-xs font-semibold text-[#B91C1C]">{contactError}</p>}
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[#1C9B91] hover:bg-[#147971] text-white text-sm font-bold cursor-pointer transition-colors"
              >
                {editingId ? 'Update Contact' : t.common.save}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={resetContactForm}
                  className="px-4 py-2.5 rounded-xl bg-white border border-[#CCDCE1] text-sm font-semibold text-[#122337] cursor-pointer"
                >
                  {t.common.cancel}
                </button>
              )}
            </div>
          </form>

          {trustedContacts.length === 0 ? (
            <p className="text-sm text-[#526270] py-4">No trusted contacts added yet.</p>
          ) : (
            <div className="divide-y divide-[#E5EEF1]">
              {trustedContacts.map((contact) => (
                <div
                  key={contact.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-bold text-[#122337]">
                      {contact.name} · <span className="font-medium text-[#526270]">{contact.relation}</span>
                    </p>
                    <p className="text-sm text-[#1C9B91] font-semibold tabular-nums">{contact.phone}</p>
                    <p className="text-xs text-[#526270] capitalize">{contact.priority} priority</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleEditClick(contact)}
                      className="px-3.5 py-2 rounded-lg bg-[#F8F7F2] hover:bg-[#DCF4EE] border border-[#CCDCE1] text-xs font-bold text-[#122337] cursor-pointer"
                    >
                      {t.common.edit}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteContact(contact.id)}
                      className="px-3.5 py-2 rounded-lg bg-[#FFF5F3] hover:bg-[#FFE4E0] border border-[#EE7869] text-xs font-bold text-[#B91C1C] cursor-pointer"
                    >
                      {t.common.delete}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-[#CCDCE1] rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-[#122337]">{t.sos.sosHistory}</h2>
          {sosEvents.length === 0 ? (
            <div className="p-6 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm text-[#526270]">
              No SOS alerts triggered yet. Tap the SOS button above to test the 3-second countdown, GPS location capture, and real SMS dispatch.
            </div>
          ) : (
            <div className="space-y-3">
              {sosEvents.map((ev) => (
                <div key={ev.id} className="p-4 rounded-xl bg-[#FFF5F3] border border-[#EE7869] space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#B91C1C]">SOS Triggered</span>
                    <span className="text-xs text-[#526270] tabular-nums">{ev.timestamp}</span>
                  </div>
                  <p className="text-xs font-semibold text-[#122337]">
                    {ev.triggeredByName} · Targets: {ev.recipientsCount} contact(s)
                  </p>
                  <p className="text-xs text-[#526270]">{ev.healthSummary}</p>
                  <a
                    href={ev.mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block text-xs font-bold text-[#1C9B91] hover:underline"
                  >
                    Open Shared Map Location ({ev.latitude}, {ev.longitude}) →
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
