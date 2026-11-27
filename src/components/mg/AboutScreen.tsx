import React, { useState } from 'react';
import { infographics, motherguardData, svgToDataUri } from '../../lib/motherguard-assets';
import { Language } from '../../types/motherguard';
import { getTranslations } from '../../services/i18n';
import { MgIcon } from './MgIcon';

interface AboutScreenProps {
  language: Language;
}

const SLIDE_KEYS: Array<{ key: keyof typeof infographics; label: string }> = [
  { key: '01-cover', label: '01 · Cover' },
  { key: '02-problem', label: '02 · Problem' },
  { key: '03-solution-ecosystem', label: '03 · Solution Ecosystem' },
  { key: '04-four-modules', label: '04 · Four Modules' },
  { key: '05-user-journey', label: '05 · User Journey' },
  { key: '06-ai-layer', label: '06 · AI Layer' },
  { key: '07-technical-approach', label: '07 · Tech Stack' },
  { key: '08-users-and-customers', label: '08 · Users & Customers' },
  { key: '09-business-model', label: '09 · Business Model' },
  { key: '10-why-different', label: '10 · Why Different' },
];

export const AboutScreen: React.FC<AboutScreenProps> = ({ language }) => {
  const t = getTranslations(language);
  const [activeSlideKey, setActiveSlideKey] = useState<string>('01-cover');

  const activeIndex = SLIDE_KEYS.findIndex((s) => s.key === activeSlideKey);

  return (
    <div className="space-y-6">
      <div className="bg-[#122337] text-white rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="max-w-2xl">
          <p className="text-xs font-bold text-[#E6B55C] uppercase tracking-widest">
            IDEA SPARK PROJECT PROTOTYPE
          </p>
          <h1 className="mt-2 text-2xl sm:text-4xl font-extrabold">{t.about.title}</h1>
          <p className="mt-2 text-sm sm:text-base text-[#DCF4EE]">{motherguardData.tagline}</p>
          <p className="mt-3 text-xs text-[#9fb0b8]">
            Presented by {motherguardData.team.join(' & ')}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {motherguardData.modules.map((mod) => (
            <div
              key={mod.no}
              className="px-4 py-3 rounded-xl bg-[#1F3D5E] border border-[#2f5278] text-xs font-bold"
            >
              <span className="text-[#E6B55C]">{mod.no}</span> · {mod.title}
            </div>
          ))}
        </div>
      </div>

      {/* Interactive Presentation Gallery */}
      <div className="bg-white border border-[#CCDCE1] rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold text-[#122337]">{t.about.galleryTitle}</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const prev = (activeIndex - 1 + SLIDE_KEYS.length) % SLIDE_KEYS.length;
                setActiveSlideKey(SLIDE_KEYS[prev].key);
              }}
              className="px-3.5 py-2 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-xs font-bold text-[#122337] cursor-pointer"
            >
              ← Prev
            </button>
            <button
              type="button"
              onClick={() => {
                const next = (activeIndex + 1) % SLIDE_KEYS.length;
                setActiveSlideKey(SLIDE_KEYS[next].key);
              }}
              className="px-3.5 py-2 rounded-xl bg-[#1C9B91] text-white text-xs font-bold cursor-pointer"
            >
              Next →
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {SLIDE_KEYS.map((slide) => (
            <button
              key={slide.key}
              type="button"
              onClick={() => setActiveSlideKey(slide.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                activeSlideKey === slide.key
                  ? 'bg-[#122337] text-white'
                  : 'bg-[#F8F7F2] text-[#526270] hover:text-[#122337]'
              }`}
            >
              {slide.label}
            </button>
          ))}
        </div>

        <div className="rounded-2xl overflow-hidden border border-[#CCDCE1] bg-[#122337]">
          <img
            src={svgToDataUri(infographics[activeSlideKey])}
            alt={SLIDE_KEYS[activeIndex]?.label || 'MOTHERGUARD Infographic'}
            className="w-full h-auto block"
            referrerPolicy="no-referrer"
          />
        </div>
      </div>

      {/* Scrollable Thumbnail Grid of All 10 Infographics */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {SLIDE_KEYS.map((slide) => (
          <button
            key={slide.key}
            type="button"
            onClick={() => setActiveSlideKey(slide.key)}
            className={`text-left rounded-2xl overflow-hidden border-2 transition-all cursor-pointer bg-white ${
              activeSlideKey === slide.key
                ? 'border-[#1C9B91]'
                : 'border-[#CCDCE1] hover:border-[#122337]'
            }`}
          >
            <img
              src={svgToDataUri(infographics[slide.key])}
              alt={slide.label}
              className="w-full h-auto block"
              referrerPolicy="no-referrer"
            />
            <div className="p-3 text-xs font-bold text-[#122337] bg-[#F8F7F2] border-t border-[#CCDCE1]">
              {slide.label}
            </div>
          </button>
        ))}
      </div>

      {/* Business Model Summary Cards */}
      <div className="bg-white border border-[#CCDCE1] rounded-2xl p-6 space-y-4">
        <h2 className="text-lg font-extrabold text-[#122337]">Proposed Institutional Model</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {motherguardData.business_model.map((item) => (
            <div key={item.title} className="p-4 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] space-y-2">
              <MgIcon name={item.icon} badge className="w-10 h-10" />
              <h3 className="text-sm font-extrabold text-[#122337]">{item.title}</h3>
              <p className="text-xs text-[#526270]">{item.text}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
