import React, { useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
} from 'firebase/firestore';
import {
  CheckCircle2,
  Clock,
  Loader2,
  MessageCircle,
  Search,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import { UI_COPY } from '../data/i18n';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  ApplicationStatus,
  EnquiryStatusRecord,
  Language,
  LocalEnquiryHistoryItem,
  SiteConfig,
} from '../types';
import { buildWhatsAppUrl, formatTimestamp } from '../utils/whatsapp';

interface HistoryTrackerModalProps {
  isOpen: boolean;
  lang: Language;
  siteConfig: SiteConfig;
  localHistory: LocalEnquiryHistoryItem[];
  onClose: () => void;
}

export function renderStatusLabel(status: ApplicationStatus): {
  label: string;
  classes: string;
  icon: React.ReactNode;
} {
  switch (status) {
    case 'Completed':
      return {
        label: 'Completed',
        classes: 'text-emerald-800 bg-emerald-50 border-emerald-200',
        icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />,
      };
    case 'Processing':
      return {
        label: 'Processing',
        classes: 'text-blue-800 bg-blue-50 border-blue-200',
        icon: <Loader2 className="w-3.5 h-3.5 text-blue-700" />,
      };
    case 'Pending':
      return {
        label: 'Pending',
        classes: 'text-amber-900 bg-amber-50 border-amber-200',
        icon: <Clock className="w-3.5 h-3.5 text-amber-700" />,
      };
    case 'Rejected':
      return {
        label: 'Rejected',
        classes: 'text-red-800 bg-red-50 border-red-200',
        icon: <XCircle className="w-3.5 h-3.5 text-red-700" />,
      };
    default:
      return {
        label: 'New',
        classes: 'text-[#0B1F4D] bg-slate-100 border-slate-300',
        icon: <Sparkles className="w-3.5 h-3.5 text-amber-600" />,
      };
  }
}

export const HistoryTrackerModal: React.FC<HistoryTrackerModalProps> = ({
  isOpen,
  lang,
  siteConfig,
  localHistory,
  onClose,
}) => {
  const t = UI_COPY[lang];
  const [trackingInput, setTrackingInput] = useState('');
  const [lookupResult, setLookupResult] = useState<EnquiryStatusRecord | null>(null);
  const [lookupError, setLookupError] = useState('');
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [liveStatuses, setLiveStatuses] = useState<Record<string, ApplicationStatus>>({});

  useEffect(() => {
    if (!isOpen) return;

    const refreshHistoryStatuses = async () => {
      const nextMap: Record<string, ApplicationStatus> = {};
      for (const item of localHistory.slice(0, 10)) {
        try {
          const snap = await getDoc(doc(db, 'enquiry_status', item.trackingCode));
          if (snap.exists()) {
            const data = snap.data() as EnquiryStatusRecord;
            nextMap[item.trackingCode] = data.status;
          }
        } catch {
          // Ignore individual lookup errors
        }
      }
      if (auth.currentUser?.emailVerified) {
        try {
          const q = query(
            collection(db, 'enquiries'),
            where('customerUid', '==', auth.currentUser.uid)
          );
          const snap = await getDocs(q);
          snap.forEach((d) => {
            const data = d.data() as { trackingCode?: string; status?: ApplicationStatus };
            if (data.trackingCode && data.status) {
              nextMap[data.trackingCode] = data.status;
            }
          });
        } catch (err) {
          console.warn('Could not fetch signed-in user history:', err);
        }
      }
      setLiveStatuses(nextMap);
    };

    void refreshHistoryStatuses();
  }, [isOpen, localHistory]);

  if (!isOpen) return null;

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = trackingInput.trim().toUpperCase();
    setLookupError('');
    setLookupResult(null);

    if (!/^[A-Z0-9-]+$/.test(cleaned) || cleaned.length < 4) {
      setLookupError(
        lang === 'hi'
          ? 'कृपया मान्य ट्रैकिंग आईडी दर्ज करें।'
          : 'Please enter a valid Tracking ID (e.g. DDS-261130-ABCD).'
      );
      return;
    }

    setIsLookingUp(true);
    try {
      const snap = await getDoc(doc(db, 'enquiry_status', cleaned));
      if (!snap.exists()) {
        setLookupError(
          lang === 'hi'
            ? 'इस ट्रैकिंग आईडी के लिए कोई रिकॉर्ड नहीं मिला।'
            : 'No application found for this Tracking ID.'
        );
      } else {
        setLookupResult(snap.data() as EnquiryStatusRecord);
      }
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.GET, `enquiry_status/${cleaned}`);
      } catch {
        setLookupError(
          lang === 'hi'
            ? 'स्थिति जांचने में त्रुटि हुई।'
            : 'Unable to fetch status right now.'
        );
      }
    } finally {
      setIsLookingUp(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#03091D]/75 backdrop-blur-md p-0 sm:p-4 overflow-x-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tracker-modal-title"
      onClick={onClose}
    >
      <div
        className="animate-dds-modal w-full max-w-full sm:max-w-2xl max-h-[90vh] bg-white rounded-t-3xl sm:rounded-2xl border border-sky-300/35 shadow-[0_24px_64px_rgba(2,8,28,0.65)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-gradient-to-r from-[#07163E] via-[#0B215A] to-[#113182] text-white px-4 py-4 sm:px-7 flex items-center justify-between gap-3 sm:gap-4 border-b border-sky-400/25">
          <div className="min-w-0 flex-1">
            <h2 id="tracker-modal-title" className="text-lg sm:text-xl font-bold break-words">
              {t.trackTitle}
            </h2>
            <p className="text-xs text-blue-100 mt-0.5 break-words">{t.trackSubtitle}</p>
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

        <div className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden px-4 py-5 sm:px-7 sm:py-6 space-y-6">
          {/* Live lookup */}
          <form onSubmit={handleLookup} className="space-y-3">
            <label htmlFor="tracking-lookup-input" className="block text-xs font-semibold text-slate-700">
              {t.trackingCodeLabel}
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                id="tracking-lookup-input"
                type="text"
                value={trackingInput}
                onChange={(e) => setTrackingInput(e.target.value)}
                placeholder="DDS-261130-ABCD"
                className="w-full flex-1 min-w-0 min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono-tabular text-sm uppercase text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#163A8C]"
              />
              <button
                type="submit"
                disabled={isLookingUp}
                className="dds-btn-primary dds-glass-reflection w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl text-white text-sm font-semibold disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <Search className="w-4 h-4 text-amber-300 shrink-0" />
                <span>{t.checkStatus}</span>
              </button>
            </div>
            {lookupError && <p className="text-xs text-red-600 break-words">{lookupError}</p>}
          </form>

          {lookupResult && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-tabular text-sm font-bold text-[#0B1F4D] break-all">
                  {lookupResult.trackingCode}
                </span>
                {(() => {
                  const s = renderStatusLabel(lookupResult.status);
                  return (
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-semibold ${s.classes}`}>
                      {s.icon}
                      <span>{s.label}</span>
                    </span>
                  );
                })()}
              </div>
              <div className="text-sm font-semibold text-slate-900 break-words">{lookupResult.serviceName}</div>
              <div className="text-xs text-slate-600 flex flex-wrap items-center gap-2">
                <span>{lookupResult.district}</span>
                <span aria-hidden="true">·</span>
                <span>Updated {formatTimestamp(lookupResult.updatedAt)}</span>
              </div>
              <div className="pt-1">
                <a
                  href={buildWhatsAppUrl(
                    siteConfig.whatsappNumber,
                    `Hello ${siteConfig.poweredByOne}, I want an update on my Tracking ID: ${lookupResult.trackingCode} (${lookupResult.serviceName}).`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 hover:text-emerald-800 py-1.5"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>Ask update on WhatsApp</span>
                </a>
              </div>
            </div>
          )}

          <hr className="border-slate-200" />

          {/* Local Browser Enquiry History */}
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-[#0B1F4D] mb-3">{t.myHistory}</h3>
            {localHistory.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">{t.noHistory}</p>
            ) : (
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                {localHistory.map((item) => {
                  const currentStatus = liveStatuses[item.trackingCode] || item.status;
                  const s = renderStatusLabel(currentStatus);
                  return (
                    <div
                      key={item.trackingCode}
                      className="p-4 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                          <span className="font-mono-tabular font-semibold text-[#0B1F4D] break-all">
                            {item.trackingCode}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{item.district}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatTimestamp(item.submittedAtIso)}</span>
                        </div>
                        <div className="text-sm font-semibold text-slate-900 truncate">
                          {item.serviceName}
                        </div>
                        <div className="text-xs text-slate-600 mt-0.5 truncate">{item.fullName}</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-semibold ${s.classes}`}>
                          {s.icon}
                          <span>{s.label}</span>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
