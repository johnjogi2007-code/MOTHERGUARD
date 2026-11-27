import React, { useEffect, useMemo, useRef, useState } from 'react';
import { NearbyCentre, VerifiedPhoneConfig } from '../../types/motherguard';
import { formatLocalDateTime } from '../../services/db';
import {
  SmsGatewayStatus,
  fetchSmsGatewayStatus,
  sendOtpCode,
  sendSms,
  verifyOtpCode,
} from '../../services/sms';
import { MgIcon } from './MgIcon';

interface PhoneSecurityAlertCardProps {
  phoneSecurity: VerifiedPhoneConfig;
  centres: NearbyCentre[];
  onSavePhoneSecurity: (patch: Partial<VerifiedPhoneConfig>) => void;
  onSmsLogged?: () => void;
  onOpenSmsShield?: () => void;
}

const KOCHI_REF = { lat: 9.9816, lng: 76.2999 };

function distKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export const PhoneSecurityAlertCard: React.FC<PhoneSecurityAlertCardProps> = ({
  phoneSecurity,
  centres,
  onSavePhoneSecurity,
  onSmsLogged,
  onOpenSmsShield,
}) => {
  const [phoneInput, setPhoneInput] = useState(phoneSecurity.phone);
  const [ownerInput, setOwnerInput] = useState(phoneSecurity.ownerName);
  const [otpInput, setOtpInput] = useState('');
  const [otpRequested, setOtpRequested] = useState(false);
  const [busyOtp, setBusyOtp] = useState(false);
  const [busyVerify, setBusyVerify] = useState(false);
  const [busyAlert, setBusyAlert] = useState(false);
  const [gatewayStatus, setGatewayStatus] = useState<SmsGatewayStatus | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    fetchSmsGatewayStatus()
      .then((status) => {
        if (mountedRef.current) setGatewayStatus(status);
      })
      .catch(() => undefined);
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    setPhoneInput(phoneSecurity.phone);
    setOwnerInput(phoneSecurity.ownerName);
    setOtpRequested(false);
    setOtpInput('');
  }, [phoneSecurity.phone, phoneSecurity.ownerName]);

  const sortedAnganwadiCentres = useMemo(() => {
    return [...centres]
      .map((c) => ({ ...c, km: distKm(KOCHI_REF.lat, KOCHI_REF.lng, c.latitude, c.longitude) }))
      .sort((a, b) => a.km - b.km);
  }, [centres]);

  const preferredCentre =
    sortedAnganwadiCentres.find((c) => c.id === phoneSecurity.preferredCentreId) ||
    sortedAnganwadiCentres[0];

  const handleRequestOtp = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    const digits = phoneInput.replace(/\D/g, '');
    if (digits.length < 10 || !ownerInput.trim()) {
      setErrorMessage('Enter your name and a valid 10 to 15 digit mobile number to connect.');
      return;
    }

    setBusyOtp(true);
    try {
      const res = await sendOtpCode(phoneInput.trim(), ownerInput.trim());
      if (!mountedRef.current) return;
      if (!res.ok) {
        setErrorMessage(res.error || 'Could not send OTP to this phone number.');
        return;
      }
      setOtpRequested(true);
      setStatusMessage(
        `6-digit OTP SMS sent to ${res.phone}${res.sid ? ` (SID: ${res.sid})` : ''}. Check your phone messages.`
      );
    } catch (err) {
      if (mountedRef.current) {
        setErrorMessage(err instanceof Error ? err.message : 'Unable to send OTP.');
      }
    } finally {
      if (mountedRef.current) setBusyOtp(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    if (!/^\d{6}$/.test(otpInput.trim())) {
      setErrorMessage('Enter the 6-digit numeric OTP code.');
      return;
    }

    setBusyVerify(true);
    try {
      const res = await verifyOtpCode(phoneInput.trim(), otpInput.trim());
      if (!mountedRef.current) return;
      if (!res.valid) {
        setErrorMessage(res.error || 'Incorrect or expired OTP code.');
        return;
      }
      onSavePhoneSecurity({
        phone: res.phone,
        ownerName: ownerInput.trim(),
        verified: true,
        verifiedAt: formatLocalDateTime(new Date()),
        smsAlertsEnabled: true,
      });
      setOtpRequested(false);
      setOtpInput('');
      setStatusMessage(
        `Phone ${res.phone} verified! Vaccination & Anganwadi SMS alerts are now active.`
      );
    } catch (err) {
      if (mountedRef.current) {
        setErrorMessage(err instanceof Error ? err.message : 'Incorrect OTP code.');
      }
    } finally {
      if (mountedRef.current) setBusyVerify(false);
    }
  };

  const handleSendTestAlert = async () => {
    if (!preferredCentre) return;
    setErrorMessage(null);
    setStatusMessage(null);
    const targetPhone = phoneSecurity.verified ? phoneSecurity.phone : phoneInput.trim();
    const targetName = phoneSecurity.verified ? phoneSecurity.ownerName : ownerInput.trim() || 'Parent';

    if (targetPhone.replace(/\D/g, '').length < 10) {
      setErrorMessage('Enter and verify a valid mobile number first.');
      return;
    }

    setBusyAlert(true);
    try {
      const res = await sendSms(
        targetPhone,
        `[MOTHERGUARD UIP Alert] ${targetName}: Next free vaccination & growth check-up is scheduled at ${preferredCentre.name} (${preferredCentre.timings}).`,
        {
          recipientName: targetName,
          category: 'vaccination',
        }
      );
      if (!mountedRef.current) return;
      onSmsLogged?.();

      if (res.ok) {
        setStatusMessage(
          `Vaccination alert SMS Sent to ${res.to}${res.sid ? ` (SID: ${res.sid})` : ''}.`
        );
      } else {
        setErrorMessage(
          `Failed to send vaccination SMS to ${res.to}: ${res.error || 'Server did not return ok: true'}`
        );
      }
    } finally {
      if (mountedRef.current) setBusyAlert(false);
    }
  };

  return (
    <div className="bg-white border border-[#CCDCE1] rounded-2xl p-6 space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <MgIcon name="shield" badge className="w-11 h-11" />
          <div>
            <h2 className="text-lg font-extrabold text-[#122337]">
              Phone Security Verification &amp; Live Handset SMS Alerts
            </h2>
            <p className="text-xs sm:text-sm text-[#526270]">
              Connect your real mobile number with server-verified 6-digit OTP to receive UIP vaccination and SOS alerts for your nearest Anganwadi centre.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          <span
            className={`text-xs font-extrabold px-3 py-1.5 rounded-lg whitespace-nowrap ${
              gatewayStatus?.liveCarrierReady
                ? 'bg-[#DCF4EE] text-[#147971]'
                : 'bg-[#F8F7F2] border border-[#CCDCE1] text-[#526270]'
            }`}
          >
            {gatewayStatus?.liveCarrierReady
              ? `Live SMS Carrier: ${gatewayStatus.activeProvider?.toUpperCase()}`
              : 'SMS Carrier: Secrets Needed'}
          </span>
          <span
            className={`text-xs font-extrabold px-3.5 py-1.5 rounded-lg whitespace-nowrap ${
              phoneSecurity.verified
                ? 'bg-[#DCF4EE] text-[#147971]'
                : 'bg-[#FFF3E0] text-[#9A6700]'
            }`}
          >
            {phoneSecurity.verified ? 'Verified Phone Connected' : 'Verification Pending'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Phone Connection & Server OTP Verification */}
        <div className="lg:col-span-6 p-4 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#526270] mb-1">Parent / User Name</label>
              <input
                type="text"
                value={ownerInput}
                onChange={(e) => setOwnerInput(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#CCDCE1] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#526270] mb-1">
                Mobile Number (with country code)
              </label>
              <input
                type="tel"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="+91 98470 21401"
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#CCDCE1] text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busyOtp}
              onClick={handleRequestOtp}
              className="px-4 py-2 rounded-xl bg-[#122337] hover:bg-[#1e3856] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
            >
              {busyOtp
                ? 'Sending OTP...'
                : otpRequested
                ? 'Resend 6-Digit OTP'
                : 'Send Security OTP'}
            </button>
            {phoneSecurity.verified && (
              <button
                type="button"
                onClick={() => onSavePhoneSecurity({ verified: false })}
                className="px-3.5 py-2 rounded-xl bg-white border border-[#CCDCE1] text-xs font-semibold text-[#526270] cursor-pointer"
              >
                Change / Unverify
              </button>
            )}
          </div>

          {otpRequested && (
            <form onSubmit={handleVerifyOtp} className="flex flex-wrap items-center gap-2 pt-1">
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter 6-digit OTP"
                className="w-40 px-3 py-2 rounded-xl bg-white border border-[#1C9B91] text-sm font-mono tabular-nums"
              />
              <button
                type="submit"
                disabled={busyVerify}
                className="px-4 py-2 rounded-xl bg-[#1C9B91] hover:bg-[#147971] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
              >
                {busyVerify ? 'Verifying...' : 'Verify & Protect'}
              </button>
            </form>
          )}

          <p className="text-[11px] text-[#526270]">
            Scam Shield Active: Official MOTHERGUARD SMS alerts never ask for bank PINs, fees, or prize links.{' '}
            {onOpenSmsShield && (
              <button
                type="button"
                onClick={onOpenSmsShield}
                className="font-bold text-[#147971] hover:underline cursor-pointer"
              >
                Open SMS Scam Shield →
              </button>
            )}
          </p>
        </div>

        {/* Right: Nearest Anganwadi Centre Selector & Alert Dispatch */}
        <div className="lg:col-span-6 p-4 rounded-xl bg-[#DCF4EE]/45 border border-[#1C9B91] space-y-3">
          <label className="block text-xs font-bold text-[#122337]">
            Nearest Anganwadi / Vaccination Centre (Distance Sorted)
          </label>
          <select
            value={preferredCentre?.id || ''}
            onChange={(e) => onSavePhoneSecurity({ preferredCentreId: e.target.value })}
            className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#CCDCE1] text-sm font-semibold text-[#122337]"
          >
            {sortedAnganwadiCentres.map((ctr) => (
              <option key={ctr.id} value={ctr.id}>
                {ctr.name} ({ctr.km.toFixed(1)} km away)
              </option>
            ))}
          </select>

          {preferredCentre && (
            <div className="text-xs text-[#122337] space-y-1">
              <p className="font-semibold">{preferredCentre.address}</p>
              <p className="text-[#526270] tabular-nums">
                {preferredCentre.timings} · {preferredCentre.phone}
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              disabled={busyAlert}
              onClick={handleSendTestAlert}
              className="px-4 py-2.5 rounded-xl bg-[#1C9B91] hover:bg-[#147971] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
            >
              {busyAlert ? 'Dispatching SMS...' : 'Send Vaccination Alert SMS Now'}
            </button>
            {preferredCentre && (
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${preferredCentre.latitude},${preferredCentre.longitude}`}
                target="_blank"
                rel="noreferrer"
                className="px-3.5 py-2.5 rounded-xl bg-white border border-[#CCDCE1] text-xs font-bold text-[#122337]"
              >
                Directions to Centre ↗
              </a>
            )}
          </div>
        </div>
      </div>

      {statusMessage && (
        <div className="p-3.5 rounded-xl bg-[#DCF4EE] border border-[#1C9B91] text-xs font-bold text-[#122337]">
          {statusMessage}
        </div>
      )}
      {errorMessage && (
        <div className="p-3.5 rounded-xl bg-[#FFF5F3] border border-[#EE7869] text-xs font-bold text-[#B91C1C]">
          {errorMessage}
        </div>
      )}
    </div>
  );
};
