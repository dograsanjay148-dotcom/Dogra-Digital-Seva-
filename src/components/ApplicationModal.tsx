import React, { useEffect, useState } from 'react';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import {
  Check,
  CheckCircle2,
  Copy,
  FileUp,
  MessageCircle,
  Send,
  X,
} from 'lucide-react';
import { JK_DISTRICTS } from '../data/defaultData';
import { UI_COPY } from '../data/i18n';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { Language, LocalEnquiryHistoryItem, ServiceItem, SiteConfig } from '../types';
import {
  buildServiceApplicationWhatsAppMessage,
  buildWhatsAppUrl,
  generateTrackingCode,
  triggerExternalLink,
} from '../utils/whatsapp';

interface ApplicationModalProps {
  isOpen: boolean;
  preselectedService: ServiceItem | null;
  services: ServiceItem[];
  lang: Language;
  siteConfig: SiteConfig;
  onClose: () => void;
  onSubmitted: (entry: LocalEnquiryHistoryItem) => void;
}

const MAX_INLINE_FILE_BYTES = 280 * 1024; // ~280KB -> < 390KB base64, safely inside Firestore 1MB limit

export const ApplicationModal: React.FC<ApplicationModalProps> = ({
  isOpen,
  preselectedService,
  services,
  lang,
  siteConfig,
  onClose,
  onSubmitted,
}) => {
  const t = UI_COPY[lang];
  const activeServices = services.filter((s) => s.isActive);

  const [fullName, setFullName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [applicationNumber, setApplicationNumber] = useState('');
  const [district, setDistrict] = useState('Jammu');
  const [address, setAddress] = useState('');
  const [message, setMessage] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [attachmentType, setAttachmentType] = useState('');
  const [attachmentDataUrl, setAttachmentDataUrl] = useState('');
  const [attachmentNote, setAttachmentNote] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [submittedResult, setSubmittedResult] = useState<{
    trackingCode: string;
    whatsappUrl: string;
    serviceName: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (preselectedService) {
        setSelectedServiceId(preselectedService.id);
      } else if (activeServices.length > 0 && !selectedServiceId) {
        setSelectedServiceId(activeServices[0].id);
      }
      setSubmittedResult(null);
      setErrors({});
      setSubmitError('');
    }
  }, [isOpen, preselectedService]);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      setAttachmentName('');
      setAttachmentType('');
      setAttachmentDataUrl('');
      setAttachmentNote('');
      return;
    }

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowedTypes.includes(file.type)) {
      setErrors((prev) => ({
        ...prev,
        file:
          lang === 'hi'
            ? 'केवल JPG, PNG, WEBP या PDF फ़ाइल अपलोड करें।'
            : 'Please select a JPG, PNG, WEBP, or PDF file.',
      }));
      return;
    }

    setErrors((prev) => {
      const next = { ...prev };
      delete next.file;
      return next;
    });

    setAttachmentName(file.name.slice(0, 180));
    setAttachmentType(file.type.slice(0, 80));

    if (file.size <= MAX_INLINE_FILE_BYTES) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string' && reader.result.length <= 440000) {
          setAttachmentDataUrl(reader.result);
          setAttachmentNote(
            lang === 'hi'
              ? 'दस्तावेज़ आवेदन के साथ सुरक्षित रूप से संलग्न किया जाएगा।'
              : 'Document will be attached directly with your application.'
          );
        } else {
          setAttachmentDataUrl('');
          setAttachmentNote(
            lang === 'hi'
              ? 'फ़ाइल का नाम दर्ज किया गया है; कृपया इसे व्हाट्सएप चैट में सीधे भेजें।'
              : 'File name recorded; please send the file directly in WhatsApp chat after submitting.'
          );
        }
      };
      reader.readAsDataURL(file);
    } else {
      setAttachmentDataUrl('');
      setAttachmentNote(
        lang === 'hi'
          ? 'फ़ाइल 280KB से बड़ी है — नाम दर्ज हो गया है, कृपया सबमिट के बाद व्हाट्सएप पर फ़ाइल भेजें।'
          : 'File exceeds 280KB — file name is saved; please attach the document directly in WhatsApp chat.'
      );
    }
  };

  const validate = (): boolean => {
    const nextErrors: Record<string, string> = {};
    const trimmedName = fullName.trim();
    const cleanedPhone = mobileNumber.replace(/\D/g, '');

    if (trimmedName.length < 2 || trimmedName.length > 120) {
      nextErrors.fullName =
        lang === 'hi' ? 'कृपया अपना पूरा नाम लिखें (कम से कम 2 अक्षर)।' : 'Please enter your full name (2-120 characters).';
    }
    if (cleanedPhone.length < 10 || cleanedPhone.length > 13) {
      nextErrors.mobileNumber =
        lang === 'hi' ? 'कृपया मान्य 10 अंकों का मोबाइल नंबर दर्ज करें।' : 'Please enter a valid 10-digit mobile number.';
    }
    if (!selectedServiceId) {
      nextErrors.selectedService =
        lang === 'hi' ? 'कृपया एक सेवा चुनें।' : 'Please select a service.';
    }
    if (!district.trim()) {
      nextErrors.district =
        lang === 'hi' ? 'कृपया अपना जिला चुनें।' : 'Please select your district.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    if (!validate()) return;

    const chosenService =
      services.find((s) => s.id === selectedServiceId) || activeServices[0];
    const chosenServiceName = chosenService
      ? chosenService.nameEn
      : 'General Cyber Cafe / Digital Seva';

    const trackingCode = generateTrackingCode();
    const safeName = fullName.trim().slice(0, 120);
    const safePhone = mobileNumber.trim().slice(0, 15);
    const safeAppNum = applicationNumber.trim().slice(0, 80);
    const safeDistrict = district.trim().slice(0, 80);
    const safeAddress = address.trim().slice(0, 300);
    const safeMessage = message.trim().slice(0, 2000);
    const customerUid = auth.currentUser?.uid || '';

    setIsSubmitting(true);
    try {
      const batch = writeBatch(db);
      const enquiryRef = doc(db, 'enquiries', trackingCode);
      const statusRef = doc(db, 'enquiry_status', trackingCode);

      batch.set(enquiryRef, {
        trackingCode,
        fullName: safeName,
        mobileNumber: safePhone,
        serviceId: chosenService?.id || 'general-service',
        serviceName: chosenServiceName.slice(0, 160),
        applicationNumber: safeAppNum,
        district: safeDistrict,
        address: safeAddress,
        message: safeMessage,
        attachmentName: attachmentName.slice(0, 200),
        attachmentType: attachmentType.slice(0, 100),
        attachmentDataUrl: attachmentDataUrl.slice(0, 450000),
        status: 'New',
        adminNotes: '',
        customerUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(statusRef, {
        trackingCode,
        serviceName: chosenServiceName.slice(0, 160),
        district: safeDistrict,
        status: 'New',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();

      const waMessage = buildServiceApplicationWhatsAppMessage({
        trackingCode,
        customerName: safeName,
        mobileNumber: safePhone,
        serviceName: chosenServiceName,
        district: safeDistrict,
        applicationNumber: safeAppNum,
        address: safeAddress,
        message: safeMessage,
        attachmentName,
      });

      const whatsappUrl = buildWhatsAppUrl(siteConfig.whatsappNumber, waMessage);

      onSubmitted({
        trackingCode,
        fullName: safeName,
        mobileNumber: safePhone,
        serviceName: chosenServiceName,
        district: safeDistrict,
        status: 'New',
        submittedAtIso: new Date().toISOString(),
      });

      setSubmittedResult({
        trackingCode,
        whatsappUrl,
        serviceName: chosenServiceName,
      });

      triggerExternalLink(whatsappUrl);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, `enquiries/${trackingCode}`);
      } catch (wrappedErr) {
        setSubmitError(
          lang === 'hi'
            ? 'आवेदन जमा करने में त्रुटि हुई। कृपया पुनः प्रयास करें या सीधे व्हाट्सएप पर संपर्क करें।'
            : 'Unable to save request right now. Please try again or contact us directly on WhatsApp.'
        );
        console.error(wrappedErr);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyTracking = async () => {
    if (!submittedResult) return;
    try {
      await navigator.clipboard.writeText(submittedResult.trackingCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  const resetAndClose = () => {
    setFullName('');
    setMobileNumber('');
    setApplicationNumber('');
    setAddress('');
    setMessage('');
    setAttachmentName('');
    setAttachmentType('');
    setAttachmentDataUrl('');
    setAttachmentNote('');
    setSubmittedResult(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#03091D]/75 backdrop-blur-md p-0 sm:p-4 overflow-x-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="application-modal-title"
      onClick={resetAndClose}
    >
      <div
        className="animate-dds-modal w-full max-w-full sm:max-w-2xl max-h-[94vh] bg-white rounded-t-3xl sm:rounded-2xl border border-sky-300/35 shadow-[0_24px_64px_rgba(2,8,28,0.65)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-gradient-to-r from-[#07163E] via-[#0B215A] to-[#113182] text-white px-4 py-4 sm:px-7 flex items-center justify-between gap-3 sm:gap-4 border-b border-sky-400/25">
          <div className="min-w-0 flex-1">
            <h2 id="application-modal-title" className="text-lg sm:text-xl font-bold break-words">
              {t.formTitle}
            </h2>
            <p className="text-xs text-blue-100 mt-0.5 break-words">{t.formSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label={t.close}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {submittedResult ? (
          <div className="p-5 sm:p-8 text-center space-y-5 overflow-y-auto overflow-x-hidden">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-900">{t.submittedTitle}</h3>
              <p className="text-sm text-slate-600 mt-1.5 max-w-md mx-auto">
                {t.submittedDesc}
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 w-full max-w-md mx-auto">
              <div className="text-xs font-medium text-slate-500 mb-1">Tracking ID</div>
              <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
                <span className="font-mono-tabular text-base sm:text-lg font-bold text-[#0B1F4D] break-all">
                  {submittedResult.trackingCode}
                </span>
                <button
                  type="button"
                  onClick={handleCopyTracking}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors shrink-0"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? t.copied : t.copyTracking}</span>
                </button>
              </div>
              <div className="text-xs text-slate-500 mt-2 break-words">{submittedResult.serviceName}</div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-2">
              <a
                href={submittedResult.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="dds-btn-whatsapp dds-glass-reflection w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[48px] rounded-xl text-white text-sm font-semibold"
              >
                <MessageCircle className="w-5 h-5 shrink-0" />
                <span>{t.openWhatsAppNow}</span>
              </a>
              <button
                type="button"
                onClick={resetAndClose}
                className="w-full sm:w-auto inline-flex items-center justify-center px-5 py-3.5 min-h-[48px] rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors"
              >
                {t.close}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden px-4 py-5 sm:px-7 space-y-4">
            {submitError && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm break-words">
                {submitError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="min-w-0">
                <label htmlFor="app-fullname" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t.fullName} <span className="text-red-600">*</span>
                </label>
                <input
                  id="app-fullname"
                  type="text"
                  required
                  maxLength={120}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Rahul Sharma"
                  className="w-full min-w-0 min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#163A8C] focus:border-[#163A8C]"
                />
                {errors.fullName && <p className="text-xs text-red-600 mt-1">{errors.fullName}</p>}
              </div>

              <div className="min-w-0">
                <label htmlFor="app-mobile" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t.mobileNumber} <span className="text-red-600">*</span>
                </label>
                <input
                  id="app-mobile"
                  type="tel"
                  required
                  maxLength={15}
                  value={mobileNumber}
                  onChange={(e) => setMobileNumber(e.target.value)}
                  placeholder="e.g. 9876543210"
                  className="w-full min-w-0 min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[#163A8C] focus:border-[#163A8C]"
                />
                {errors.mobileNumber && <p className="text-xs text-red-600 mt-1">{errors.mobileNumber}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="min-w-0">
                <label htmlFor="app-service" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t.selectedService} <span className="text-red-600">*</span>
                </label>
                <select
                  id="app-service"
                  value={selectedServiceId}
                  onChange={(e) => setSelectedServiceId(e.target.value)}
                  className="w-full min-w-0 max-w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#163A8C] focus:border-[#163A8C]"
                >
                  {activeServices.map((srv) => (
                    <option key={srv.id} value={srv.id}>
                      {lang === 'hi' ? `${srv.nameHi} (${srv.nameEn})` : srv.nameEn}
                    </option>
                  ))}
                </select>
                {errors.selectedService && (
                  <p className="text-xs text-red-600 mt-1">{errors.selectedService}</p>
                )}
              </div>

              <div className="min-w-0">
                <label htmlFor="app-district" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t.district} <span className="text-red-600">*</span>
                </label>
                <select
                  id="app-district"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full min-w-0 max-w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#163A8C] focus:border-[#163A8C]"
                >
                  {JK_DISTRICTS.map((dist) => (
                    <option key={dist} value={dist}>
                      {dist}
                    </option>
                  ))}
                </select>
                {errors.district && <p className="text-xs text-red-600 mt-1">{errors.district}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="min-w-0">
                <label htmlFor="app-number" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t.applicationNumber}{' '}
                  <span className="text-slate-400 font-normal">({t.optionalLabel})</span>
                </label>
                <input
                  id="app-number"
                  type="text"
                  maxLength={80}
                  value={applicationNumber}
                  onChange={(e) => setApplicationNumber(e.target.value)}
                  placeholder="If already applied / existing ID"
                  className="w-full min-w-0 min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#163A8C] focus:border-[#163A8C]"
                />
              </div>

              <div className="min-w-0">
                <label htmlFor="app-address" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t.address}{' '}
                  <span className="text-slate-400 font-normal">({t.optionalLabel})</span>
                </label>
                <input
                  id="app-address"
                  type="text"
                  maxLength={300}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Village / Tehsil / Mohalla"
                  className="w-full min-w-0 min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#163A8C] focus:border-[#163A8C]"
                />
              </div>
            </div>

            <div className="min-w-0">
              <label htmlFor="app-message" className="block text-xs font-semibold text-slate-700 mb-1.5">
                {t.messageLabel}
              </label>
              <textarea
                id="app-message"
                rows={3}
                maxLength={2000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={
                  lang === 'hi'
                    ? 'अपनी आवश्यकता या समस्या के बारे में संक्षेप में लिखें...'
                    : 'Describe your requirement, form details, or question...'
                }
                className="w-full min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#163A8C] focus:border-[#163A8C]"
              />
            </div>

            <div className="min-w-0">
              <label htmlFor="app-file" className="block text-xs font-semibold text-slate-700 mb-1.5">
                {t.documentUpload}{' '}
                <span className="text-slate-400 font-normal">({t.optionalLabel})</span>
              </label>
              <label
                htmlFor="app-file"
                className="w-full min-w-0 overflow-hidden flex items-center gap-3 px-4 py-3 min-h-[48px] rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 cursor-pointer transition-colors"
              >
                <FileUp className="w-5 h-5 text-[#163A8C] shrink-0" />
                <span className="min-w-0 flex-1 text-xs sm:text-sm text-slate-700 truncate">
                  {attachmentName || (lang === 'hi' ? 'दस्तावेज चुनें (JPG, PNG, PDF)' : 'Choose document file (JPG, PNG, PDF)')}
                </span>
                <input
                  id="app-file"
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,.pdf"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
              {errors.file && <p className="text-xs text-red-600 mt-1">{errors.file}</p>}
              {attachmentNote && <p className="text-xs text-slate-600 mt-1 break-words">{attachmentNote}</p>}
            </div>

            <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3">
              <button
                type="button"
                onClick={resetAndClose}
                className="w-full sm:w-auto px-5 py-3 min-h-[46px] rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors"
              >
                {t.close}
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="dds-btn-primary dds-glass-reflection w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[46px] rounded-xl text-white text-sm font-semibold disabled:opacity-60"
              >
                <Send className="w-4 h-4 text-amber-300 shrink-0" />
                <span>{isSubmitting ? t.submitting : t.submitAndWhatsApp}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
