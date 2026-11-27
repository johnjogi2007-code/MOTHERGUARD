import React, { useEffect, useState } from 'react';
import { SmsFailedEventDetail, sendSms } from '../../services/sms';

interface SmsRetryToastProps {
  onRetryComplete?: () => void;
  onOpenSettings?: () => void;
}

export const SmsRetryToast: React.FC<SmsRetryToastProps> = ({
  onRetryComplete,
  onOpenSettings,
}) => {
  const [failedItem, setFailedItem] = useState<SmsFailedEventDetail | null>(null);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    const handler = (ev: Event) => {
      const custom = ev as CustomEvent<SmsFailedEventDetail>;
      if (custom.detail) {
        setFailedItem(custom.detail);
      }
    };
    window.addEventListener('motherguard:sms-failed', handler as EventListener);
    return () => {
      window.removeEventListener('motherguard:sms-failed', handler as EventListener);
    };
  }, []);

  if (!failedItem) return null;

  const handleRetry = async () => {
    setRetrying(true);
    try {
      const res = await sendSms(failedItem.to, failedItem.message, {
        recipientName: failedItem.recipientName,
        category: failedItem.category,
        existingOutboxId: failedItem.outboxId,
      });
      onRetryComplete?.();
      if (res.ok) {
        setFailedItem(null);
      }
    } finally {
      setRetrying(false);
    }
  };

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="fixed bottom-20 lg:bottom-6 right-4 left-4 sm:left-auto sm:max-w-md z-50 bg-[#B91C1C] text-white rounded-2xl shadow-xl border border-[#FCA5A5] p-4 space-y-2.5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#FEE2E2]">
            SMS Failed · {failedItem.to}
          </p>
          <p className="mt-1 text-sm font-semibold text-white break-words">
            {failedItem.error}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setFailedItem(null)}
          aria-label="Dismiss SMS error toast"
          className="px-2 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-bold cursor-pointer shrink-0"
        >
          Dismiss
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={retrying}
          onClick={handleRetry}
          className="px-4 py-2 rounded-xl bg-white text-[#B91C1C] hover:bg-[#FEE2E2] disabled:opacity-60 text-xs font-extrabold cursor-pointer"
        >
          {retrying ? 'Retrying...' : 'Retry'}
        </button>
        {onOpenSettings && failedItem.error.toLowerCase().includes('settings') && (
          <button
            type="button"
            onClick={() => {
              setFailedItem(null);
              onOpenSettings();
            }}
            className="px-3.5 py-2 rounded-xl bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-xs font-bold border border-white/30 cursor-pointer"
          >
            Open Settings
          </button>
        )}
      </div>
    </div>
  );
};
