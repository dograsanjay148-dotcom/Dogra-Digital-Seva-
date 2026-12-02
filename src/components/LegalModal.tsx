import React from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { UI_COPY } from '../data/i18n';
import { Language, SiteConfig } from '../types';

interface LegalModalProps {
  mode: 'privacy' | 'terms' | null;
  lang: Language;
  siteConfig: SiteConfig;
  onClose: () => void;
}

export const LegalModal: React.FC<LegalModalProps> = ({
  mode,
  lang,
  siteConfig,
  onClose,
}) => {
  if (!mode) return null;

  const t = UI_COPY[lang];
  const title = mode === 'privacy' ? t.privacyPolicy : t.termsConditions;
  const body =
    mode === 'privacy'
      ? lang === 'hi'
        ? siteConfig.privacyPolicyHi
        : siteConfig.privacyPolicyEn
      : lang === 'hi'
        ? siteConfig.termsHi
        : siteConfig.termsEn;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#03091D]/75 backdrop-blur-md p-0 sm:p-4 overflow-x-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
      onClick={onClose}
    >
      <div
        className="animate-dds-modal w-full max-w-full sm:max-w-xl max-h-[85vh] bg-white rounded-t-3xl sm:rounded-2xl border border-sky-300/35 shadow-[0_24px_64px_rgba(2,8,28,0.65)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-gradient-to-r from-[#07163E] via-[#0B215A] to-[#113182] text-white px-4 py-4 sm:px-6 flex items-center justify-between gap-3 sm:gap-4 border-b border-sky-400/25">
          <div className="min-w-0 flex-1 flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-amber-300 shrink-0" />
            <h2 id="legal-modal-title" className="text-base sm:text-lg font-bold truncate">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden p-5 sm:p-6 space-y-4">
          <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line break-words">{body}</p>
          <div className="pt-4 border-t border-slate-200 text-xs text-slate-600 space-y-1 break-words">
            <div className="font-semibold text-slate-900">{siteConfig.brandName}</div>
            <div>
              {siteConfig.ownerName} · {siteConfig.whatsappNumber} · {siteConfig.email}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
