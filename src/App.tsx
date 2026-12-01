import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { collection, doc, onSnapshot, orderBy, query } from 'firebase/firestore';
import { MotionConfig, motion } from 'motion/react';
import {
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  Briefcase,
  ClipboardList,
  ExternalLink,
  FileCheck2,
  Globe,
  Laptop,
  Languages,
  MapPin,
  Megaphone,
  Menu,
  MessageCircle,
  Phone,
  Search,
  Send,
  Shield,
  Sprout,
  Wrench,
  X,
} from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard';
import { ApplicationModal } from './components/ApplicationModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HistoryTrackerModal } from './components/HistoryTrackerModal';
import { LegalModal } from './components/LegalModal';
import { ServiceDetailModal } from './components/ServiceDetailModal';
import {
  BRAND_EMBLEM_IMAGE,
  CATEGORY_META,
  DEFAULT_NOTIFICATIONS,
  DEFAULT_SERVICES,
  DEFAULT_SITE_CONFIG,
  HERO_BANNER_IMAGE,
} from './data/defaultData';
import { UI_COPY } from './data/i18n';
import { auth, db, handleFirestoreError, OperationType } from './lib/firebase';
import {
  Language,
  LocalEnquiryHistoryItem,
  NotificationItem,
  ServiceCategory,
  ServiceItem,
  SiteConfig,
} from './types';
import {
  buildTelUrl,
  buildWhatsAppUrl,
  formatTimestamp,
  sanitizeExternalUrl,
} from './utils/whatsapp';

const LOCAL_HISTORY_KEY = 'dogra_enquiry_history_v1';

function getCategoryIcon(cat: ServiceCategory): React.ReactNode {
  switch (cat) {
    case 'govt_jobs':
      return <Briefcase className="w-4 h-4" />;
    case 'education':
      return <BookOpen className="w-4 h-4" />;
    case 'certificates':
      return <FileCheck2 className="w-4 h-4" />;
    case 'digital_govt':
      return <Laptop className="w-4 h-4" />;
    case 'farmer':
      return <Sprout className="w-4 h-4" />;
    default:
      return <Wrench className="w-4 h-4" />;
  }
}

export function AppContent() {
  const [lang, setLang] = useState<Language>('en');
  const [viewMode, setViewMode] = useState<'public' | 'admin'>('public');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Auth state
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  // Firestore data state (falls back cleanly to verified defaults before initial admin seed)
  const [services, setServices] = useState<ServiceItem[]>(DEFAULT_SERVICES);
  const [notifications, setNotifications] = useState<NotificationItem[]>(DEFAULT_NOTIFICATIONS);
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG);

  // Filters & search
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<'all' | ServiceCategory>('all');

  // Modals
  const [detailService, setDetailService] = useState<ServiceItem | null>(null);
  const [applyModalOpen, setApplyModalOpen] = useState(false);
  const [applyPreselected, setApplyPreselected] = useState<ServiceItem | null>(null);
  const [trackerOpen, setTrackerOpen] = useState(false);
  const [legalMode, setLegalMode] = useState<'privacy' | 'terms' | null>(null);

  // Image fallback state
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [logoImgFailed, setLogoImgFailed] = useState(false);

  // Local enquiry history
  const [localHistory, setLocalHistory] = useState<LocalEnquiryHistoryItem[]>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_HISTORY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage error
    }
    return [];
  });

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const servicesQ = query(collection(db, 'services'), orderBy('sortOrder', 'asc'));
    const unsubServices = onSnapshot(
      servicesQ,
      (snap) => {
        if (!snap.empty) {
          const loaded: ServiceItem[] = [];
          snap.forEach((docSnap) => {
            loaded.push({ id: docSnap.id, ...(docSnap.data() as Omit<ServiceItem, 'id'>) });
          });
          setServices(loaded);
        }
      },
      (err) => {
        console.warn('Services listener notice:', err.message);
      }
    );

    const notifQ = query(collection(db, 'notifications'), orderBy('createdAt', 'desc'));
    const unsubNotifications = onSnapshot(
      notifQ,
      (snap) => {
        if (!snap.empty) {
          const loaded: NotificationItem[] = [];
          snap.forEach((docSnap) => {
            loaded.push({
              id: docSnap.id,
              ...(docSnap.data() as Omit<NotificationItem, 'id'>),
            });
          });
          setNotifications(loaded);
        }
      },
      (err) => {
        console.warn('Notifications listener notice:', err.message);
      }
    );

    const unsubConfig = onSnapshot(
      doc(db, 'site_config', 'main'),
      (docSnap) => {
        if (docSnap.exists()) {
          setSiteConfig({
            ...DEFAULT_SITE_CONFIG,
            ...(docSnap.data() as Partial<SiteConfig>),
          });
        }
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.GET, 'site_config/main');
        } catch {
          // Keep defaults if offline or uninitialized
        }
      }
    );

    return () => {
      unsubServices();
      unsubNotifications();
      unsubConfig();
    };
  }, []);

  const handleRecordSubmitted = (entry: LocalEnquiryHistoryItem) => {
    setLocalHistory((prev) => {
      const next = [entry, ...prev].slice(0, 25);
      try {
        localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(next));
      } catch {
        // Ignore quota error
      }
      return next;
    });
  };

  const openApplyForService = (srv: ServiceItem | null) => {
    setDetailService(null);
    setApplyPreselected(srv);
    setApplyModalOpen(true);
  };

  const t = UI_COPY[lang];

  const activeServices = useMemo(() => services.filter((s) => s.isActive), [services]);

  const filteredServices = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return activeServices.filter((srv) => {
      if (activeCategory !== 'all' && srv.category !== activeCategory) return false;
      if (!q) return true;
      const cat = CATEGORY_META.find((c) => c.id === srv.category);
      return (
        srv.nameEn.toLowerCase().includes(q) ||
        srv.nameHi.toLowerCase().includes(q) ||
        srv.descriptionEn.toLowerCase().includes(q) ||
        srv.descriptionHi.toLowerCase().includes(q) ||
        (cat?.nameEn.toLowerCase().includes(q) ?? false) ||
        (cat?.nameHi.toLowerCase().includes(q) ?? false)
      );
    });
  }, [activeServices, activeCategory, searchQuery]);

  const visibleNotifications = useMemo(
    () => notifications.filter((n) => n.isActive && n.kind === 'notification'),
    [notifications]
  );

  const visibleUpdates = useMemo(
    () => notifications.filter((n) => n.isActive && n.kind === 'update'),
    [notifications]
  );

  const generalWhatsAppUrl = buildWhatsAppUrl(
    siteConfig.whatsappNumber,
    `Hello ${siteConfig.poweredByOne},\nI visited ${siteConfig.brandName} and would like assistance with a digital service.`
  );

  const activeCategoryMeta =
    activeCategory !== 'all'
      ? CATEGORY_META.find((c) => c.id === activeCategory)
      : undefined;

  const socialLinks = [
    { label: 'Facebook', url: sanitizeExternalUrl(siteConfig.facebookUrl) },
    { label: 'Instagram', url: sanitizeExternalUrl(siteConfig.instagramUrl) },
    { label: 'YouTube', url: sanitizeExternalUrl(siteConfig.youtubeUrl) },
    { label: 'WhatsApp Channel', url: sanitizeExternalUrl(siteConfig.whatsappChannelUrl) },
  ].filter((item) => Boolean(item.url));

  if (viewMode === 'admin') {
    return (
      <AdminDashboard
        user={user}
        authReady={authReady}
        services={services}
        notifications={notifications}
        siteConfig={siteConfig}
        onExitAdmin={() => setViewMode('public')}
      />
    );
  }

  return (
    <div className="w-full max-w-full overflow-x-clip min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar: Strict 3-zone contract */}
      <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="w-full max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4 md:gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#top"
            className="min-w-0 flex-1 md:flex-initial flex items-center gap-2 sm:gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#163A8C] rounded-lg"
          >
            {!logoImgFailed ? (
              <img
                src={BRAND_EMBLEM_IMAGE}
                alt="Dogra Digital Seva Official Logo"
                referrerPolicy="no-referrer"
                onError={() => setLogoImgFailed(true)}
                className="h-9 w-9 sm:h-11 sm:w-11 aspect-square object-contain shrink-0"
              />
            ) : (
              <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#0B1F4D] text-amber-300 flex items-center justify-center shrink-0">
                <Award className="w-5 h-5" />
              </span>
            )}
            <span className="font-display font-bold text-sm sm:text-base lg:text-lg tracking-tight text-[#0B1F4D] truncate">
              {siteConfig.brandName}
            </span>
          </a>

          {/* Zone 2: 5 concise single-line text nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a
              href="#services"
              className="hover:text-[#0B1F4D] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {t.navServices}
            </a>
            <a
              href="#updates"
              className="hover:text-[#0B1F4D] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {t.navUpdates}
            </a>
            <a
              href="#about"
              className="hover:text-[#0B1F4D] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {t.navAbout}
            </a>
            <button
              type="button"
              onClick={() => setTrackerOpen(true)}
              className="hover:text-[#0B1F4D] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {t.navTrack}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('admin')}
              className="hover:text-[#0B1F4D] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {t.navAdmin}
            </button>
          </nav>

          {/* Zone 3: 1 primary action + mobile menu button */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openApplyForService(null)}
              className="px-2.5 sm:px-4 py-2 min-h-[40px] rounded-xl bg-[#0B1F4D] text-white text-[11px] sm:text-sm font-semibold hover:bg-[#163A8C] transition-colors whitespace-nowrap shrink-0"
            >
              {t.applyOnline}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle Menu"
              className="md:hidden min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 text-slate-700 flex items-center justify-center shrink-0"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden w-full border-t border-slate-200 bg-white px-4 py-3 space-y-1">
            <a
              href="#services"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center px-3 py-2.5 min-h-[44px] rounded-lg text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              {t.navServices}
            </a>
            <a
              href="#updates"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center px-3 py-2.5 min-h-[44px] rounded-lg text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              {t.navUpdates}
            </a>
            <a
              href="#about"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center px-3 py-2.5 min-h-[44px] rounded-lg text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              {t.navAbout}
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setTrackerOpen(true);
              }}
              className="w-full text-left flex items-center px-3 py-2.5 min-h-[44px] rounded-lg text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              {t.navTrack}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setViewMode('admin');
              }}
              className="w-full text-left flex items-center px-3 py-2.5 min-h-[44px] rounded-lg text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              {t.navAdmin}
            </button>
          </div>
        )}
      </header>

      {/* HERO SECTION */}
      <section id="top" className="w-full bg-white border-b border-slate-200">
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-10 lg:pt-8 lg:pb-14">
          {/* Sub-header Utility Strip: Powered by + Language Switcher */}
          <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 sm:pb-6 mb-6 border-b border-slate-100">
            <div className="min-w-0 text-xs sm:text-sm text-slate-600 flex flex-wrap items-center justify-center sm:justify-start gap-x-2 gap-y-1 text-center sm:text-left">
              <span className="font-semibold text-[#0B1F4D]">{siteConfig.poweredByOne}</span>
              <span aria-hidden="true" className="text-amber-600 font-bold">·</span>
              <span className="font-semibold text-[#163A8C]">{siteConfig.poweredByTwo}</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span>{siteConfig.ownerName}</span>
            </div>

            <div className="flex items-center justify-center sm:justify-end gap-2 w-full sm:w-auto shrink-0">
              <div
                className="inline-flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200 max-w-full"
                role="group"
                aria-label="Language Selector"
              >
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    lang === 'en'
                      ? 'bg-[#0B1F4D] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Languages className="w-3.5 h-3.5 shrink-0" />
                  <span>English</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLang('hi')}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    lang === 'hi'
                      ? 'bg-[#0B1F4D] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>हिन्दी</span>
                </button>
              </div>
            </div>
          </div>

          {/* 2-Column Hero Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-10 items-stretch">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="lg:col-span-6 min-w-0 w-full flex flex-col justify-center space-y-5 sm:space-y-6"
            >
              <div className="flex flex-col sm:flex-row items-center sm:items-center gap-4 text-center sm:text-left min-w-0">
                {!logoImgFailed && (
                  <img
                    src={BRAND_EMBLEM_IMAGE}
                    alt="Dogra Digital Seva Official 3D Logo"
                    referrerPolicy="no-referrer"
                    onError={() => setLogoImgFailed(true)}
                    className="w-20 h-20 sm:w-24 sm:h-24 aspect-square object-contain shrink-0 mx-auto sm:mx-0"
                  />
                )}
                <div className="space-y-2.5 min-w-0 w-full">
                  <h1 className="font-display font-extrabold text-[clamp(1.7rem,3.4vw,3.15rem)] leading-[1.14] tracking-tight text-[#0B1F4D] [text-wrap:balance] break-words">
                    {lang === 'hi' ? siteConfig.heroTitleHi : siteConfig.heroTitleEn}
                  </h1>
                  <p className="text-sm sm:text-[17px] text-slate-600 leading-relaxed max-w-xl mx-auto sm:mx-0 break-words">
                    {lang === 'hi' ? siteConfig.heroSubtitleHi : siteConfig.heroSubtitleEn}
                  </p>
                </div>
              </div>

              {/* Search Bar */}
              <div className="relative w-full max-w-xl mx-auto sm:mx-0">
                <Search className="w-5 h-5 text-slate-400 absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    const el = document.getElementById('services');
                    if (e.target.value.trim().length === 1 && el) {
                      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }
                  }}
                  placeholder={t.searchPlaceholder}
                  aria-label={t.searchPlaceholder}
                  className="w-full min-w-0 min-h-[50px] pl-11 sm:pl-12 pr-4 py-3 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-sm sm:text-base text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#163A8C] focus:border-[#163A8C] transition-colors"
                />
              </div>

              {/* Primary + WhatsApp CTAs */}
              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-1 w-full">
                <button
                  type="button"
                  onClick={() => openApplyForService(null)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[48px] rounded-xl bg-[#0B1F4D] text-white text-sm font-semibold hover:bg-[#163A8C] transition-colors whitespace-nowrap"
                >
                  <Send className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>{t.applyOnline}</span>
                </button>
                <a
                  href={generalWhatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[48px] rounded-xl border border-emerald-600 bg-emerald-50 text-emerald-900 text-sm font-semibold hover:bg-emerald-100 transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>{t.whatsappContact}</span>
                </a>
                <button
                  type="button"
                  onClick={() => setTrackerOpen(true)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3.5 min-h-[48px] rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:border-[#163A8C] hover:text-[#0B1F4D] transition-colors whitespace-nowrap"
                >
                  <ClipboardList className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>{t.navTrack}</span>
                </button>
              </div>
            </motion.div>

            {/* Right Column: Hero Showcase Photograph */}
            <div className="lg:col-span-6 min-w-0 w-full flex">
              <div className="w-full max-w-full rounded-2xl overflow-hidden border border-slate-200 bg-gradient-to-br from-[#0B1F4D] via-[#163A8C] to-[#0B1F4D] min-h-[240px] sm:min-h-[300px] lg:min-h-[380px] relative">
                {!heroImgFailed ? (
                  <img
                    src={HERO_BANNER_IMAGE}
                    alt="Dogra Digital Services & Students Helping Cyber Cafe Centre"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 sm:p-8 text-center text-white">
                    <Award className="w-12 h-12 text-amber-300 mb-3" />
                    <div className="text-xl font-bold">{siteConfig.brandName}</div>
                    <div className="text-sm text-blue-100 mt-1">{siteConfig.poweredByOne}</div>
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-transparent p-4 sm:p-5 text-white">
                  <div className="text-xs font-medium text-amber-300 break-words">
                    {siteConfig.poweredByOne} · {siteConfig.poweredByTwo}
                  </div>
                  <div className="text-sm sm:text-base font-semibold mt-0.5 break-words">
                    {siteConfig.ownerName} · {siteConfig.whatsappNumber}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 4-column Key Service Pillars Strip below Hero */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-8 pt-8 border-t border-slate-200">
            <div className="min-w-0 space-y-1">
              <div className="font-mono-tabular text-xl sm:text-2xl font-bold text-[#0B1F4D]">
                {activeServices.length}+
              </div>
              <div className="text-xs sm:text-sm font-medium text-slate-600 break-words">
                {lang === 'hi' ? 'सत्यापित डिजिटल सेवाएं' : 'Citizen & Student Services'}
              </div>
            </div>
            <div className="min-w-0 space-y-1">
              <div className="font-mono-tabular text-xl sm:text-2xl font-bold text-[#0B1F4D]">
                6
              </div>
              <div className="text-xs sm:text-sm font-medium text-slate-600 break-words">
                {lang === 'hi' ? 'प्रमुख सेवा श्रेणियां' : 'Dedicated Service Categories'}
              </div>
            </div>
            <div className="min-w-0 space-y-1">
              <div className="text-lg sm:text-2xl font-bold text-[#0B1F4D]">WhatsApp</div>
              <div className="text-xs sm:text-sm font-medium text-slate-600 break-words">
                {lang === 'hi' ? 'सीधा मालिक संपर्क एवं अपडेट' : 'Direct Pre-Filled Owner Enquiry'}
              </div>
            </div>
            <div className="min-w-0 space-y-1">
              <div className="text-lg sm:text-2xl font-bold text-[#0B1F4D]">
                {lang === 'hi' ? 'हिंदी / English' : 'EN / हिन्दी'}
              </div>
              <div className="text-xs sm:text-sm font-medium text-slate-600 break-words">
                {lang === 'hi' ? 'ग्रामीण और शहरी नागरिकों के लिए आसान' : 'Bilingual Rural & Urban Access'}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SERVICES DIRECTORY SECTION */}
      <section id="services" className="py-10 sm:py-14 max-w-7xl w-full mx-auto px-4 sm:px-6 space-y-6 sm:space-y-7">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 sm:gap-4 min-w-0">
          <div className="min-w-0">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1F4D] tracking-tight break-words">
              {lang === 'hi' ? 'हमारी डिजिटल एवं ऑनलाइन सेवाएं' : 'Explore All Digital Services'}
            </h2>
            <p className="text-sm text-slate-600 mt-1 break-words">
              {t.ownerManagedNotice}
            </p>
          </div>
          <div className="text-xs font-mono-tabular font-semibold text-slate-600 shrink-0">
            {filteredServices.length} {t.servicesFound}
          </div>
        </div>

        {/* Category Filter Segmented Controls (Wrapping on mobile to prevent horizontal scroll) */}
        <div className="w-full max-w-full flex flex-wrap items-center gap-2" role="tablist" aria-label="Service Categories">
          <button
            type="button"
            role="tab"
            aria-selected={activeCategory === 'all'}
            onClick={() => setActiveCategory('all')}
            className={`px-3.5 sm:px-4 py-2.5 min-h-[44px] max-w-full rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
              activeCategory === 'all'
                ? 'bg-[#0B1F4D] text-white border-[#0B1F4D]'
                : 'bg-white text-slate-700 border-slate-200 hover:border-[#163A8C] hover:text-[#0B1F4D]'
            }`}
          >
            {t.allCategories}
          </button>
          {CATEGORY_META.map((cat) => {
            const selected = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveCategory(cat.id)}
                className={`inline-flex items-center gap-2 px-3.5 sm:px-4 py-2.5 min-h-[44px] max-w-full rounded-xl text-xs sm:text-sm font-semibold border transition-colors text-left ${
                  selected
                    ? 'bg-[#0B1F4D] text-white border-[#0B1F4D]'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-[#163A8C] hover:text-[#0B1F4D]'
                }`}
              >
                <span className={`shrink-0 ${selected ? 'text-amber-300' : 'text-[#163A8C]'}`}>
                  {getCategoryIcon(cat.id)}
                </span>
                <span className="break-words">{lang === 'hi' ? cat.nameHi : cat.nameEn}</span>
              </button>
            );
          })}
        </div>

        {/* Category Banner when a specific category is selected */}
        {activeCategoryMeta && (
          <div className="w-full max-w-full bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch">
            <div className="md:col-span-8 min-w-0 p-5 sm:p-6 flex flex-col justify-center">
              <div className="text-xs font-semibold text-amber-700 mb-1">
                {siteConfig.brandName}
              </div>
              <h3 className="text-lg sm:text-xl font-bold text-[#0B1F4D] break-words">
                {lang === 'hi' ? activeCategoryMeta.nameHi : activeCategoryMeta.nameEn}
              </h3>
              <p className="text-sm text-slate-600 mt-1 break-words">
                {lang === 'hi' ? activeCategoryMeta.subtitleHi : activeCategoryMeta.subtitleEn}
              </p>
            </div>
            <div className="md:col-span-4 min-w-0 min-h-[140px] bg-slate-100">
              {activeCategoryMeta.image ? (
                <img
                  src={activeCategoryMeta.image}
                  alt={activeCategoryMeta.nameEn}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover max-h-44"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#0B1F4D] to-[#163A8C] text-amber-300 p-6">
                  <Wrench className="w-10 h-10" />
                </div>
              )}
            </div>
          </div>
        )}

        {/* Services Grid */}
        {filteredServices.length === 0 ? (
          <div className="w-full bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 text-center space-y-4">
            <p className="text-sm text-slate-600">{t.noServicesMatch}</p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveCategory('all');
              }}
              className="px-5 py-2.5 min-h-[44px] rounded-xl bg-[#0B1F4D] text-white text-sm font-semibold hover:bg-[#163A8C]"
            >
              {t.clearFilters}
            </button>
          </div>
        ) : (
          <div className="w-full grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {filteredServices.map((srv) => {
              const cat = CATEGORY_META.find((c) => c.id === srv.category);
              const catLabel = cat ? (lang === 'hi' ? cat.nameHi : cat.nameEn) : srv.category;
              const title = lang === 'hi' ? srv.nameHi : srv.nameEn;
              const desc = lang === 'hi' ? srv.descriptionHi : srv.descriptionEn;
              const hasLink = Boolean(sanitizeExternalUrl(srv.officialUrl));

              return (
                <article
                  key={srv.id}
                  onClick={() => setDetailService(srv)}
                  className="min-w-0 w-full max-w-full group bg-white border border-slate-200 hover:border-[#163A8C] rounded-2xl p-4 sm:p-5 flex flex-col justify-between transition-all duration-150 cursor-pointer hover:-translate-y-0.5"
                >
                  <div className="min-w-0">
                    {/* Quiet unboxed metadata kicker */}
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-2 min-w-0">
                      <span className="min-w-0 inline-flex items-center gap-1.5 font-medium text-[#163A8C] truncate">
                        <span className="shrink-0">{getCategoryIcon(srv.category)}</span>
                        <span className="truncate">{catLabel}</span>
                      </span>
                      {hasLink && (
                        <span className="text-amber-700 font-medium shrink-0">
                          Official Portal
                        </span>
                      )}
                    </div>

                    <h3 className="text-base sm:text-lg font-bold text-slate-900 group-hover:text-[#0B1F4D] transition-colors leading-snug break-words">
                      {title}
                    </h3>
                    {lang === 'en' && (
                      <div className="text-xs text-slate-500 mt-0.5 break-words">{srv.nameHi}</div>
                    )}
                    <p className="text-sm text-slate-600 mt-2.5 line-clamp-2 leading-relaxed break-words">
                      {desc}
                    </p>
                  </div>

                  <div
                    className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => setDetailService(srv)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B1F4D] hover:text-[#163A8C] py-2 min-h-[44px]"
                    >
                      <span>{t.viewDetails}</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={buildWhatsAppUrl(
                          siteConfig.whatsappNumber,
                          `Hello ${siteConfig.poweredByOne},\nI need enquiry details for ${srv.nameEn}.`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`WhatsApp enquiry for ${srv.nameEn}`}
                        className="min-h-[44px] min-w-[44px] rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 flex items-center justify-center transition-colors shrink-0"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </a>
                      <button
                        type="button"
                        onClick={() => openApplyForService(srv)}
                        className="px-3.5 py-2 min-h-[44px] rounded-lg bg-[#0B1F4D] text-white text-xs font-semibold hover:bg-[#163A8C] transition-colors whitespace-nowrap shrink-0"
                      >
                        {t.applyNow}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* CATEGORY SHOWCASE OVERVIEW (Visual Section Rhythm) */}
      <section className="w-full bg-white border-y border-slate-200 py-10 sm:py-12">
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 min-w-0">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0B1F4D] break-words">
              {lang === 'hi' ? 'प्रमुख सेवा विभाग' : 'Dedicated Service Desks'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 break-words">
              {siteConfig.poweredByOne} · {siteConfig.poweredByTwo}
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {CATEGORY_META.filter((c) => c.image && c.id !== 'digital_govt').map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setActiveCategory(cat.id);
                  document.getElementById('services')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="min-w-0 w-full text-left group rounded-2xl border border-slate-200 overflow-hidden bg-slate-50 hover:border-[#163A8C] transition-colors"
              >
                <div className="aspect-[4/3] overflow-hidden bg-slate-200">
                  <img
                    src={cat.image}
                    alt={cat.nameEn}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                  />
                </div>
                <div className="p-4 min-w-0">
                  <div className="font-bold text-sm text-[#0B1F4D] break-words">
                    {lang === 'hi' ? cat.nameHi : cat.nameEn}
                  </div>
                  <div className="text-xs text-slate-600 mt-1 line-clamp-2 break-words">
                    {lang === 'hi' ? cat.subtitleHi : cat.subtitleEn}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* LATEST NOTIFICATIONS & IMPORTANT UPDATES */}
      <section id="updates" className="py-10 sm:py-14 max-w-7xl w-full mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
          {/* Latest Notifications */}
          <div className="min-w-0 w-full max-w-full bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-5">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div className="min-w-0 flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-[#0B1F4D] text-amber-300 flex items-center justify-center shrink-0">
                  <Bell className="w-4 h-4" />
                </span>
                <h2 className="font-display text-lg sm:text-xl font-bold text-[#0B1F4D] break-words">
                  {t.latestNotifications}
                </h2>
              </div>
              <span className="font-mono-tabular text-xs text-slate-500 shrink-0">
                {visibleNotifications.length}
              </span>
            </div>

            {visibleNotifications.length === 0 ? (
              <p className="text-sm text-slate-500">No active notifications right now.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {visibleNotifications.map((item) => {
                  const safeLink = sanitizeExternalUrl(item.linkUrl);
                  return (
                    <div key={item.id} className="py-4 first:pt-0 last:pb-0 space-y-1.5 min-w-0 break-words">
                      <div className="text-xs text-slate-500">
                        {item.createdAt ? formatTimestamp(item.createdAt) : 'Active Notice'}
                      </div>
                      <h3 className="text-sm sm:text-base font-bold text-slate-900 break-words">
                        {lang === 'hi' ? item.titleHi : item.titleEn}
                      </h3>
                      <p className="text-sm text-slate-600 leading-relaxed break-words">
                        {lang === 'hi' ? item.bodyHi : item.bodyEn}
                      </p>
                      {safeLink && (
                        <a
                          href={safeLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#163A8C] hover:underline pt-1 min-h-[36px]"
                        >
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                          <span>{t.officialWebsite}</span>
                        </a>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Important Updates */}
          <div className="min-w-0 w-full max-w-full bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-5">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div className="min-w-0 flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                  <Megaphone className="w-4 h-4" />
                </span>
                <h2 className="font-display text-lg sm:text-xl font-bold text-[#0B1F4D] break-words">
                  {t.importantUpdates}
                </h2>
              </div>
              <span className="font-mono-tabular text-xs text-slate-500 shrink-0">
                {visibleUpdates.length}
              </span>
            </div>

            {visibleUpdates.length === 0 ? (
              <p className="text-sm text-slate-500">No important updates right now.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {visibleUpdates.map((item) => {
                  const safeLink = sanitizeExternalUrl(item.linkUrl);
                  return (
                    <div key={item.id} className="py-4 first:pt-0 last:pb-0 space-y-1.5 min-w-0 break-words">
                      <div className="text-xs text-slate-500">
                        {item.createdAt ? formatTimestamp(item.createdAt) : 'Important Update'}
                      </div>
                      <h3 className="text-sm sm:text-base font-bold text-slate-900 break-words">
                        {lang === 'hi' ? item.titleHi : item.titleEn}
                      </h3>
                      <p className="text-sm text-slate-600 leading-relaxed break-words">
                        {lang === 'hi' ? item.bodyHi : item.bodyEn}
                      </p>
                      {safeLink && (
                        <a
                          href={safeLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#163A8C] hover:underline pt-1 min-h-[36px]"
                        >
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                          <span>{t.officialWebsite}</span>
                        </a>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ABOUT SECTION */}
      <section id="about" className="w-full bg-white border-t border-slate-200 py-10 sm:py-14">
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="md:col-span-5 min-w-0 flex justify-center">
            {!logoImgFailed ? (
              <img
                src={BRAND_EMBLEM_IMAGE}
                alt="Official Dogra Digital Seva & Dogra Students Helping Cyber Cafe Logo"
                referrerPolicy="no-referrer"
                onError={() => setLogoImgFailed(true)}
                className="w-44 h-44 sm:w-60 sm:h-60 lg:w-72 lg:h-72 max-w-full aspect-square object-contain"
              />
            ) : (
              <div className="w-44 h-44 rounded-2xl bg-[#0B1F4D] text-amber-300 flex items-center justify-center">
                <Award className="w-16 h-16" />
              </div>
            )}
          </div>

          <div className="md:col-span-7 min-w-0 space-y-4">
            <div className="text-xs font-semibold text-amber-700 break-words">
              {siteConfig.poweredByOne} · {siteConfig.poweredByTwo}
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1F4D] tracking-tight break-words">
              {lang === 'hi'
                ? 'डोगरा डिजिटल सर्विसेज के बारे में'
                : `About ${siteConfig.brandName}`}
            </h2>
            <p className="text-sm sm:text-base text-slate-700 leading-relaxed break-words">
              {lang === 'hi'
                ? 'डोगरा डिजिटल सर्विसेज (डोगरा स्टूडेंट्स हेल्पिंग साइबर कैफे एवं डोगरा डिजिटल सेवा) छात्रों, किसानों और सभी ग्रामीण व शहरी नागरिकों के लिए एक विश्वसनीय डिजिटल सहायता केंद्र है। हम सरकारी नौकरी के फॉर्म, विश्वविद्यालय प्रवेश, प्रमाण पत्र, डिजिटल सरकारी कार्ड और किसान रजिस्ट्री सेवाएं पारदर्शी मार्गदर्शन और सीधे व्हाट्सएप सपोर्ट के साथ प्रदान करते हैं।'
                : 'Dogra Digital Services—powered by Dogra Students Helping Cyber Cafe and Dogra Digital Seva—is a trusted citizen, student, and farmer facilitation desk led by Sanjay Dogra. We assist rural and urban citizens with government recruitment applications, university admissions, revenue certificates, digital government cards, and AgriStack farmer services with direct WhatsApp support.'}
            </p>
            <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm text-slate-600 border-t border-slate-100">
              <div className="min-w-0 break-words">
                <span className="font-semibold text-[#0B1F4D]">
                  {lang === 'hi' ? 'संचालक:' : 'Owner:'}{' '}
                </span>
                <span>{siteConfig.ownerName}</span>
              </div>
              <div className="min-w-0 break-all">
                <span className="font-semibold text-[#0B1F4D]">
                  {lang === 'hi' ? 'ईमेल:' : 'Email:'}{' '}
                </span>
                <span>{siteConfig.email}</span>
              </div>
              <div className="min-w-0 break-words">
                <span className="font-semibold text-[#0B1F4D]">
                  {lang === 'hi' ? 'व्हाट्सएप एवं कॉल:' : 'WhatsApp & Call:'}{' '}
                </span>
                <span className="font-mono-tabular">{siteConfig.whatsappNumber}</span>
              </div>
              <div className="min-w-0 break-words">
                <span className="font-semibold text-[#0B1F4D]">
                  {lang === 'hi' ? 'समय:' : 'Hours:'}{' '}
                </span>
                <span>{lang === 'hi' ? siteConfig.officeHoursHi : siteConfig.officeHoursEn}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* OWNER CONTACT, LOCATION & DIRECT SUPPORT */}
      <section className="w-full bg-[#0B1F4D] text-white py-10 sm:py-12 mt-auto">
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center">
          <div className="lg:col-span-7 min-w-0 space-y-3">
            <div className="text-xs font-semibold text-amber-300 break-words">
              {siteConfig.poweredByOne} · {siteConfig.poweredByTwo}
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight break-words">
              {lang === 'hi'
                ? 'सीधे मालिक संजय डोगरा से सहायता प्राप्त करें'
                : `Need Help? Contact ${siteConfig.ownerName} Directly`}
            </h2>
            <p className="text-sm text-blue-100 max-w-2xl leading-relaxed break-words">
              {lang === 'hi' ? siteConfig.officeAddressHi : siteConfig.officeAddressEn}
              {' · '}
              {lang === 'hi' ? siteConfig.officeHoursHi : siteConfig.officeHoursEn}
            </p>
            <div className="text-xs text-blue-200 pt-1 break-words">
              Email: {siteConfig.email} · WhatsApp &amp; Call: {siteConfig.whatsappNumber}
            </div>
          </div>

          <div className="lg:col-span-5 min-w-0 flex flex-col sm:flex-row sm:flex-wrap gap-3 lg:justify-end">
            <a
              href={generalWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[46px] rounded-xl bg-emerald-500 text-slate-950 text-sm font-bold hover:bg-emerald-400 transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>{t.whatsappContact}</span>
            </a>
            <a
              href={buildTelUrl(siteConfig.phoneNumber)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[46px] rounded-xl bg-white text-[#0B1F4D] text-sm font-bold hover:bg-amber-50 transition-colors whitespace-nowrap"
            >
              <Phone className="w-4 h-4 shrink-0" />
              <span>{t.callOwner}</span>
            </a>
            {sanitizeExternalUrl(siteConfig.googleMapsUrl) && (
              <a
                href={sanitizeExternalUrl(siteConfig.googleMapsUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[46px] rounded-xl border border-white/25 bg-white/10 text-white text-sm font-semibold hover:bg-white/20 transition-colors whitespace-nowrap"
              >
                <MapPin className="w-4 h-4 text-amber-300 shrink-0" />
                <span>{t.directionsMaps}</span>
              </a>
            )}
          </div>
        </div>
      </section>

      {/* QUIET FOOTER */}
      <footer className="w-full bg-slate-950 text-slate-300 pt-8 pb-20 border-t border-slate-800">
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="min-w-0 space-y-1">
            <div className="font-display font-bold text-white text-sm break-words">
              {siteConfig.brandName}
            </div>
            <div className="text-xs text-slate-400 break-words">
              {siteConfig.poweredByOne} · {siteConfig.poweredByTwo} · {siteConfig.ownerName}
            </div>
          </div>

          <div className="w-full md:w-auto flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium">
            {socialLinks.map((soc) => (
              <a
                key={soc.label}
                href={soc.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-amber-300 hover:text-amber-200 inline-flex items-center gap-1 min-h-[36px]"
              >
                <Globe className="w-3.5 h-3.5 shrink-0" />
                <span>{soc.label}</span>
              </a>
            ))}
            <button
              type="button"
              onClick={() => setTrackerOpen(true)}
              className="hover:text-white transition-colors min-h-[36px] inline-flex items-center"
            >
              {t.navTrack}
            </button>
            <button
              type="button"
              onClick={() => setLegalMode('privacy')}
              className="hover:text-white transition-colors min-h-[36px] inline-flex items-center"
            >
              {t.privacyPolicy}
            </button>
            <button
              type="button"
              onClick={() => setLegalMode('terms')}
              className="hover:text-white transition-colors min-h-[36px] inline-flex items-center"
            >
              {t.termsConditions}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('admin')}
              className="inline-flex items-center gap-1 text-slate-400 hover:text-white transition-colors min-h-[36px]"
            >
              <Shield className="w-3.5 h-3.5 shrink-0" />
              <span>{t.navAdmin}</span>
            </button>
          </div>
        </div>
      </footer>

      {/* FLOATING WHATSAPP BUTTON */}
      <a
        href={generalWhatsAppUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat on WhatsApp with Sanjay Dogra"
        className="fixed bottom-4 right-4 z-40 max-w-[calc(100vw-2rem)] inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[48px] rounded-full bg-emerald-600 text-white shadow-lg shadow-emerald-950/25 hover:bg-emerald-700 hover:scale-[1.03] transition-all text-xs sm:text-sm font-bold"
      >
        <MessageCircle className="w-5 h-5 shrink-0" />
        <span className="hidden sm:inline">WhatsApp</span>
      </a>

      {/* MODALS */}
      <ServiceDetailModal
        service={detailService}
        lang={lang}
        siteConfig={siteConfig}
        onClose={() => setDetailService(null)}
        onApply={(srv) => openApplyForService(srv)}
      />

      <ApplicationModal
        isOpen={applyModalOpen}
        preselectedService={applyPreselected}
        services={services}
        lang={lang}
        siteConfig={siteConfig}
        onClose={() => setApplyModalOpen(false)}
        onSubmitted={handleRecordSubmitted}
      />

      <HistoryTrackerModal
        isOpen={trackerOpen}
        lang={lang}
        siteConfig={siteConfig}
        localHistory={localHistory}
        onClose={() => setTrackerOpen(false)}
      />

      <LegalModal
        mode={legalMode}
        lang={lang}
        siteConfig={siteConfig}
        onClose={() => setLegalMode(null)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <AppContent />
      </MotionConfig>
    </ErrorBoundary>
  );
}
