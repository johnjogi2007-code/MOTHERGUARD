import React from 'react';
import { CheckCircle2, WifiOff } from 'lucide-react';

interface OfflineBannerProps {
  isOnline: boolean;
  queuedCount: number;
  syncNotice?: string | null;
}

export const OfflineBanner: React.FC<OfflineBannerProps> = ({
  isOnline,
  queuedCount,
  syncNotice,
}) => {
  if (!isOnline) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="bg-[#FFF3E0] border-b border-[#E6B55C] px-4 sm:px-6 py-2.5 text-[#122337]"
      >
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-[#E6B55C]/30 text-[#9A6700] shrink-0">
              <WifiOff className="w-3.5 h-3.5" />
            </span>
            <span>
              You are currently offline — Cached MOTHERGUARD records are available, and new SMS alerts will queue locally.
            </span>
          </div>
          {queuedCount > 0 && (
            <span className="px-2.5 py-1 rounded-lg bg-white border border-[#E6B55C] text-[#9A6700] tabular-nums">
              {queuedCount} {queuedCount === 1 ? 'alert' : 'alerts'} queued for sync
            </span>
          )}
        </div>
      </div>
    );
  }

  if (syncNotice) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="bg-[#DCF4EE] border-b border-[#1C9B91] px-4 sm:px-6 py-2 text-[#122337]"
      >
        <div className="max-w-[1440px] mx-auto flex items-center gap-2 text-xs font-bold text-[#147971]">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{syncNotice}</span>
        </div>
      </div>
    );
  }

  return null;
};
