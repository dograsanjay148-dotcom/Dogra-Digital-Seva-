import React from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileText,
  Info,
  ListChecks,
  MessageCircle,
  Send,
  ShieldAlert,
  X,
} from 'lucide-react';
import { CATEGORY_META } from '../data/defaultData';
import { UI_COPY } from '../data/i18n';
import { Language, ServiceItem, SiteConfig } from '../types';
import { buildWhatsAppUrl, sanitizeExternalUrl } from '../utils/whatsapp';

interface ServiceDetailModalProps {
  service: ServiceItem | null;
  lang: Language;
  siteConfig: SiteConfig;
  onClose: () => void;
  onApply: (service: ServiceItem) => void;
}

export const ServiceDetailModal: React.FC<ServiceDetailModalProps> = ({
  service,
  lang,
  siteConfig,
  onClose,
  onApply,
}) => {
  if (!service) return null;

  const t = UI_COPY[lang];
  const category = CATEGORY_META.find((c) => c.id === service.category);
  const serviceName = lang === 'hi' ? service.nameHi : service.nameEn;
  const categoryName = category ? (lang === 'hi' ? category.nameHi : category.nameEn) : service.category;
  const description = lang === 'hi' ? service.descriptionHi : service.descriptionEn;
  const eligibility = lang === 'hi' ? service.eligibilityHi : service.eligibilityEn;
  const requiredDocs = lang === 'hi' ? service.requiredDocumentsHi : service.requiredDocumentsEn;
  const processText = lang === 'hi' ? service.applicationProcessHi : service.applicationProcessEn;
  const instructions = lang === 'hi' ? service.importantInstructionsHi : service.importantInstructionsEn;

  const safeOfficialUrl = sanitizeExternalUrl(service.officialUrl);
  const whatsappUrl = buildWhatsAppUrl(
    siteConfig.whatsappNumber,
    `Hello ${siteConfig.poweredByOne},\nI would like enquiry details for:\nService: ${service.nameEn} (${service.nameHi})\nPlease share guidance and required steps.`
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#03091D]/75 backdrop-blur-md p-0 sm:p-4 overflow-x-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="service-modal-title"
      onClick={onClose}
    >
      <div
        className="animate-dds-modal w-full max-w-full sm:max-w-3xl max-h-[92vh] bg-white rounded-t-3xl sm:rounded-2xl border border-sky-300/35 shadow-[0_24px_64px_rgba(2,8,28,0.65)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="bg-gradient-to-r from-[#07163E] via-[#0B215A] to-[#113182] text-white px-4 py-4 sm:px-7 sm:py-5 flex items-start justify-between gap-3 sm:gap-4 border-b border-sky-400/25">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-amber-300 font-medium mb-1">
              <span>{categoryName}</span>
              <span aria-hidden="true">·</span>
              <span>{siteConfig.brandName}</span>
            </div>
            <h2
              id="service-modal-title"
              className="text-lg sm:text-2xl font-bold text-white leading-snug break-words"
            >
              {serviceName}
            </h2>
            {lang === 'en' && service.nameHi && (
              <p className="text-xs text-blue-100 mt-0.5 break-words">{service.nameHi}</p>
            )}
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

        {/* Scrollable details */}
        <div className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden px-4 py-5 sm:px-7 sm:py-6 space-y-6">
          {/* Complete Description */}
          <section className="min-w-0">
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#0B1F4D] mb-2">
              <Info className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{t.serviceDescription}</span>
            </h3>
            <p className="text-sm sm:text-[15px] text-slate-700 leading-relaxed whitespace-pre-line break-words">
              {description}
            </p>
          </section>

          <hr className="border-slate-100" />

          {/* Eligibility & Required Documents */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <section className="min-w-0">
              <h3 className="flex items-center gap-2 text-sm font-bold text-[#0B1F4D] mb-2">
                <CheckCircle2 className="w-4 h-4 text-amber-600 shrink-0" />
                <span>{t.eligibility}</span>
              </h3>
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line break-words">
                {eligibility}
              </p>
            </section>

            <section className="min-w-0">
              <h3 className="flex items-center gap-2 text-sm font-bold text-[#0B1F4D] mb-2">
                <FileText className="w-4 h-4 text-amber-600 shrink-0" />
                <span>{t.requiredDocuments}</span>
              </h3>
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line break-words">
                {requiredDocs}
              </p>
            </section>
          </div>

          <hr className="border-slate-100" />

          {/* Application Process */}
          <section className="min-w-0">
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#0B1F4D] mb-2">
              <ListChecks className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{t.applicationProcess}</span>
            </h3>
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line break-words">
              {processText}
            </p>
          </section>

          <hr className="border-slate-100" />

          {/* Official Website Link */}
          <section className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0">
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-slate-500 mb-0.5">{t.officialWebsite}</div>
              {safeOfficialUrl ? (
                <p className="text-sm font-medium text-[#163A8C] truncate">{safeOfficialUrl}</p>
              ) : (
                <p className="text-xs text-slate-600">{t.noOfficialLink}</p>
              )}
            </div>
            {safeOfficialUrl && (
              <a
                href={safeOfficialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg bg-white border border-slate-300 text-slate-900 text-xs font-semibold hover:border-[#163A8C] hover:text-[#163A8C] transition-colors whitespace-nowrap shrink-0"
              >
                <ExternalLink className="w-4 h-4" />
                <span>{t.officialWebsite}</span>
              </a>
            )}
          </section>

          {/* Important Instructions */}
          <section className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 min-w-0">
            <h3 className="flex items-center gap-2 text-sm font-bold text-amber-950 mb-1.5">
              <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
              <span>{t.importantInstructions}</span>
            </h3>
            <p className="text-sm text-amber-950/90 leading-relaxed whitespace-pre-line break-words">
              {instructions}
            </p>
          </section>
        </div>

        {/* Sticky action footer */}
        <div className="border-t border-slate-200 bg-white px-4 py-4 sm:px-7 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="dds-btn-whatsapp dds-glass-reflection w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[46px] rounded-xl text-white text-sm font-semibold whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>{t.whatsappEnquiry}</span>
          </a>
          <button
            type="button"
            onClick={() => onApply(service)}
            className="dds-btn-primary dds-glass-reflection w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[46px] rounded-xl text-white text-sm font-semibold whitespace-nowrap"
          >
            <Send className="w-4 h-4 text-amber-300 shrink-0" />
            <span>{t.applyNow}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
