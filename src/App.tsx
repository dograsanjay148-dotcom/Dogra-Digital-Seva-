import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { collection, doc, onSnapshot, orderBy, query } from 'firebase/firestore';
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
import { PremiumBackground } from './components/PremiumBackground';
import { ServiceDetailModal } from './components/ServiceDetailModal';
import { SplashScreen } from './components/SplashScreen';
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
  const [showSplash, setShowSplash] = useState(true);
  const [activeSection, setActiveSection] = useState<'services' | 'updates' | 'about'>('services');
  const [cardRipple, setCardRipple] = useState<{
    id: string;
    x: number;
    y: number;
    key: number;
  } | null>(null);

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

  useEffect(() => {
    const onScroll = () => {
      const updatesEl = document.getElementById('updates');
      const aboutEl = document.getElementById('about');
      const scrollMid = window.scrollY + 180;
      if (aboutEl && scrollMid >= aboutEl.offsetTop) {
        setActiveSection('about');
      } else if (updatesEl && scrollMid >= updatesEl.offsetTop) {
        setActiveSection('updates');
      } else {
        setActiveSection('services');
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleCardTap = (e: React.MouseEvent<HTMLElement>, srv: ServiceItem) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setCardRipple({
      id: srv.id,
      x: e.clientX ? e.clientX - rect.left : rect.width / 2,
      y: e.clientY ? e.clientY - rect.top : rect.height / 2,
      key: Date.now(),
    });
    setDetailService(srv);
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
    <div className="relative z-0 w-full max-w-full overflow-x-clip min-h-screen text-white flex flex-col">
      {showSplash && <SplashScreen onDone={() => setShowSplash(false)} />}
      <PremiumBackground />

      {/* Top Bar: Strict 3-zone contract with dark-blue glassmorphism */}
      <header className="sticky top-0 z-40 w-full bg-[#061233]/85 backdrop-blur-xl border-b border-sky-400/20 shadow-[0_8px_32px_rgba(2,8,28,0.55)] pt-[env(safe-area-inset-top)]">
        <div className="w-full max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4 md:gap-8">
          {/* Zone 1: Single-line Brand Wordmark + Illuminated Original 3D Logo */}
          <a
            href="#top"
            className="min-w-0 flex-1 md:flex-initial flex items-center gap-2 sm:gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded-lg"
          >
            {!logoImgFailed ? (
              <span className="p-0.5 rounded-xl bg-white/10 border border-sky-300/35 shadow-[0_0_18px_rgba(56,189,248,0.35)] dds-glass-reflection shrink-0">
                <img
                  src={BRAND_EMBLEM_IMAGE}
                  alt="Dogra Digital Seva Official Logo"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoImgFailed(true)}
                  className="h-8 w-8 sm:h-10 sm:w-10 aspect-square object-contain block"
                />
              </span>
            ) : (
              <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#0B1F4D] border border-sky-400/35 text-amber-300 flex items-center justify-center shrink-0">
                <Award className="w-5 h-5" />
              </span>
            )}
            <span className="font-display font-bold text-sm sm:text-base lg:text-lg tracking-tight text-white truncate drop-shadow-[0_1px_8px_rgba(56,189,248,0.35)]">
              {siteConfig.brandName}
            </span>
          </a>

          {/* Zone 2: 5 concise single-line text nav links with glowing active indicator */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-blue-100/85">
            <a
              href="#services"
              onClick={() => setActiveSection('services')}
              className={`relative py-1.5 transition-colors whitespace-nowrap shrink-0 ${
                activeSection === 'services' ? 'text-sky-300' : 'hover:text-white'
              }`}
            >
              <span>{t.navServices}</span>
              {activeSection === 'services' && (
                <span className="absolute inset-x-0 -bottom-0.5 h-[2px] rounded-full bg-gradient-to-r from-sky-400 to-amber-300 shadow-[0_0_8px_rgba(56,189,248,0.8)]" />
              )}
            </a>
            <a
              href="#updates"
              onClick={() => setActiveSection('updates')}
              className={`relative py-1.5 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                activeSection === 'updates' ? 'text-sky-300' : 'hover:text-white'
              }`}
            >
              <Bell className="w-3.5 h-3.5 text-amber-300 animate-dds-bell shrink-0" />
              <span>{t.navUpdates}</span>
              {activeSection === 'updates' && (
                <span className="absolute inset-x-0 -bottom-0.5 h-[2px] rounded-full bg-gradient-to-r from-sky-400 to-amber-300 shadow-[0_0_8px_rgba(56,189,248,0.8)]" />
              )}
            </a>
            <a
              href="#about"
              onClick={() => setActiveSection('about')}
              className={`relative py-1.5 transition-colors whitespace-nowrap shrink-0 ${
                activeSection === 'about' ? 'text-sky-300' : 'hover:text-white'
              }`}
            >
              <span>{t.navAbout}</span>
              {activeSection === 'about' && (
                <span className="absolute inset-x-0 -bottom-0.5 h-[2px] rounded-full bg-gradient-to-r from-sky-400 to-amber-300 shadow-[0_0_8px_rgba(56,189,248,0.8)]" />
              )}
            </a>
            <button
              type="button"
              onClick={() => setTrackerOpen(true)}
              className="py-1.5 hover:text-sky-300 transition-colors whitespace-nowrap shrink-0"
            >
              {t.navTrack}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('admin')}
              className="py-1.5 hover:text-sky-300 transition-colors whitespace-nowrap shrink-0"
            >
              {t.navAdmin}
            </button>
          </nav>

          {/* Zone 3: 1 primary action + mobile menu button */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openApplyForService(null)}
              className="dds-btn-primary dds-glass-reflection px-2.5 sm:px-4 py-2 min-h-[40px] rounded-xl text-white text-[11px] sm:text-sm font-semibold whitespace-nowrap shrink-0"
            >
              {t.applyOnline}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle Menu"
              className="dds-btn-glass md:hidden min-h-[44px] min-w-[44px] rounded-xl text-white flex items-center justify-center shrink-0"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden w-full border-t border-sky-400/20 bg-[#06153D]/95 backdrop-blur-xl px-4 py-3 space-y-1 animate-dds-fade-up">
            <a
              href="#services"
              onClick={() => {
                setActiveSection('services');
                setMobileMenuOpen(false);
              }}
              className={`flex items-center px-3 py-2.5 min-h-[44px] rounded-lg text-sm font-medium transition-colors ${
                activeSection === 'services'
                  ? 'bg-sky-500/20 text-sky-200 border border-sky-400/30'
                  : 'text-blue-100 hover:bg-white/10'
              }`}
            >
              {t.navServices}
            </a>
            <a
              href="#updates"
              onClick={() => {
                setActiveSection('updates');
                setMobileMenuOpen(false);
              }}
              className={`flex items-center gap-2 px-3 py-2.5 min-h-[44px] rounded-lg text-sm font-medium transition-colors ${
                activeSection === 'updates'
                  ? 'bg-sky-500/20 text-sky-200 border border-sky-400/30'
                  : 'text-blue-100 hover:bg-white/10'
              }`}
            >
              <Bell className="w-4 h-4 text-amber-300 animate-dds-bell shrink-0" />
              <span>{t.navUpdates}</span>
            </a>
            <a
              href="#about"
              onClick={() => {
                setActiveSection('about');
                setMobileMenuOpen(false);
              }}
              className={`flex items-center px-3 py-2.5 min-h-[44px] rounded-lg text-sm font-medium transition-colors ${
                activeSection === 'about'
                  ? 'bg-sky-500/20 text-sky-200 border border-sky-400/30'
                  : 'text-blue-100 hover:bg-white/10'
              }`}
            >
              {t.navAbout}
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setTrackerOpen(true);
              }}
              className="w-full text-left flex items-center px-3 py-2.5 min-h-[44px] rounded-lg text-sm font-medium text-blue-100 hover:bg-white/10"
            >
              {t.navTrack}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setViewMode('admin');
              }}
              className="w-full text-left flex items-center px-3 py-2.5 min-h-[44px] rounded-lg text-sm font-medium text-blue-100 hover:bg-white/10"
            >
              {t.navAdmin}
            </button>
          </div>
        )}
      </header>

      {/* HERO SECTION */}
      <section id="top" className="w-full bg-[#07163E]/35 backdrop-blur-[2px] border-b border-sky-300/15">
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-10 lg:pt-8 lg:pb-14">
          {/* Sub-header Utility Strip: Powered by + Language Switcher */}
          <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 sm:pb-6 mb-6 border-b border-sky-300/15">
            <div className="min-w-0 text-xs sm:text-sm text-blue-100/90 flex flex-wrap items-center justify-center sm:justify-start gap-x-2 gap-y-1 text-center sm:text-left">
              <span className="font-semibold text-sky-300">{siteConfig.poweredByOne}</span>
              <span aria-hidden="true" className="text-amber-300 font-bold">·</span>
              <span className="font-semibold text-amber-300">{siteConfig.poweredByTwo}</span>
              <span aria-hidden="true" className="text-sky-300/40">·</span>
              <span className="font-semibold text-white tracking-wide">SABKA DIGITAL SATHI</span>
              <span aria-hidden="true" className="text-sky-300/40">·</span>
              <span className="text-blue-100">{siteConfig.ownerName}</span>
            </div>

            <div className="flex items-center justify-center sm:justify-end gap-2 w-full sm:w-auto shrink-0">
              <div
                className="inline-flex items-center p-1 bg-[#06153D]/85 backdrop-blur-md rounded-xl border border-sky-400/25 max-w-full"
                role="group"
                aria-label="Language Selector"
              >
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                    lang === 'en'
                      ? 'dds-btn-primary text-white'
                      : 'text-blue-100/80 hover:text-white'
                  }`}
                >
                  <Languages className="w-3.5 h-3.5 shrink-0" />
                  <span>English</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLang('hi')}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                    lang === 'hi'
                      ? 'dds-btn-primary text-white'
                      : 'text-blue-100/80 hover:text-white'
                  }`}
                >
                  <span>हिन्दी</span>
                </button>
              </div>
            </div>
          </div>

          {/* 2-Column Hero Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-10 items-stretch">
            <div className="lg:col-span-6 min-w-0 w-full flex flex-col justify-center space-y-5 sm:space-y-6 animate-dds-fade-up">
              <div className="flex flex-col sm:flex-row items-center sm:items-center gap-4 text-center sm:text-left min-w-0">
                {!logoImgFailed && (
                  <div className="relative shrink-0 mx-auto sm:mx-0">
                    <div
                      aria-hidden="true"
                      className="animate-dds-radial absolute -inset-3 rounded-full pointer-events-none"
                      style={{
                        background:
                          'radial-gradient(circle, rgba(56, 189, 248, 0.42) 0%, rgba(37, 99, 235, 0.14) 58%, transparent 76%)',
                      }}
                    />
                    <div className="relative p-1.5 rounded-2xl bg-white/10 border border-sky-300/35 backdrop-blur-md shadow-[0_14px_34px_rgba(2,8,28,0.6),0_0_26px_rgba(56,189,248,0.3)] dds-glass-reflection animate-dds-logo-float">
                      <img
                        src={BRAND_EMBLEM_IMAGE}
                        alt="Dogra Digital Seva Official 3D Logo"
                        referrerPolicy="no-referrer"
                        onError={() => setLogoImgFailed(true)}
                        className="w-20 h-20 sm:w-24 sm:h-24 aspect-square object-contain block"
                      />
                    </div>
                  </div>
                )}
                <div className="space-y-2.5 min-w-0 w-full">
                  <h1 className="font-display font-extrabold text-[clamp(1.7rem,3.4vw,3.15rem)] leading-[1.14] tracking-tight text-white drop-shadow-[0_2px_14px_rgba(14,165,233,0.32)] [text-wrap:balance] break-words">
                    {lang === 'hi' ? siteConfig.heroTitleHi : siteConfig.heroTitleEn}
                  </h1>
                  <p className="text-sm sm:text-[17px] text-blue-100/90 leading-relaxed max-w-xl mx-auto sm:mx-0 break-words">
                    {lang === 'hi' ? siteConfig.heroSubtitleHi : siteConfig.heroSubtitleEn}
                  </p>
                </div>
              </div>

              {/* Search Bar */}
              <div className="relative w-full max-w-xl mx-auto sm:mx-0">
                <Search className="w-5 h-5 text-sky-300 absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                  className="w-full min-w-0 min-h-[50px] pl-11 sm:pl-12 pr-4 py-3 rounded-xl border border-sky-400/30 bg-[#081A47]/80 backdrop-blur-md text-sm sm:text-base text-white placeholder:text-blue-200/60 shadow-[0_8px_24px_rgba(2,8,28,0.45)] focus:outline-none focus:ring-2 focus:ring-sky-400/50 focus:border-sky-300 transition-all"
                />
              </div>

              {/* Primary + WhatsApp CTAs */}
              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-1 w-full">
                <button
                  type="button"
                  onClick={() => openApplyForService(null)}
                  className="dds-btn-primary dds-glass-reflection w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[48px] rounded-xl text-white text-sm font-semibold whitespace-nowrap"
                >
                  <Send className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>{t.applyOnline}</span>
                </button>
                <a
                  href={generalWhatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="dds-btn-whatsapp dds-glass-reflection w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[48px] rounded-xl text-white text-sm font-semibold whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4 text-white shrink-0" />
                  <span>{t.whatsappContact}</span>
                </a>
                <button
                  type="button"
                  onClick={() => setTrackerOpen(true)}
                  className="dds-btn-glass w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3.5 min-h-[48px] rounded-xl text-white text-sm font-semibold whitespace-nowrap"
                >
                  <ClipboardList className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>{t.navTrack}</span>
                </button>
              </div>
            </div>

            {/* Right Column: Hero Showcase Photograph */}
            <div className="lg:col-span-6 min-w-0 w-full flex animate-dds-fade-up">
              <div className="w-full max-w-full rounded-2xl overflow-hidden border border-sky-300/25 bg-gradient-to-br from-[#07163E] via-[#0E2B72] to-[#07163E] shadow-[0_22px_50px_-14px_rgba(2,8,28,0.8),0_0_30px_-8px_rgba(14,165,233,0.28)] min-h-[240px] sm:min-h-[300px] lg:min-h-[380px] relative">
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
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#03091D]/95 via-[#061336]/65 to-transparent p-4 sm:p-5 text-white">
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
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mt-8 pt-8 border-t border-sky-300/15">
            <div className="min-w-0 space-y-1 rounded-xl bg-[#091D4E]/55 border border-sky-400/18 p-3.5 sm:p-4 backdrop-blur-sm">
              <div className="font-mono-tabular text-xl sm:text-2xl font-bold text-sky-300">
                {activeServices.length}+
              </div>
              <div className="text-xs sm:text-sm font-medium text-blue-100/85 break-words">
                {lang === 'hi' ? 'सत्यापित डिजिटल सेवाएं' : 'Citizen & Student Services'}
              </div>
            </div>
            <div className="min-w-0 space-y-1 rounded-xl bg-[#091D4E]/55 border border-sky-400/18 p-3.5 sm:p-4 backdrop-blur-sm">
              <div className="font-mono-tabular text-xl sm:text-2xl font-bold text-sky-300">
                6
              </div>
              <div className="text-xs sm:text-sm font-medium text-blue-100/85 break-words">
                {lang === 'hi' ? 'प्रमुख सेवा श्रेणियां' : 'Dedicated Service Categories'}
              </div>
            </div>
            <div className="min-w-0 space-y-1 rounded-xl bg-[#091D4E]/55 border border-sky-400/18 p-3.5 sm:p-4 backdrop-blur-sm">
              <div className="text-lg sm:text-2xl font-bold text-emerald-300">WhatsApp</div>
              <div className="text-xs sm:text-sm font-medium text-blue-100/85 break-words">
                {lang === 'hi' ? 'सीधा मालिक संपर्क एवं अपडेट' : 'Direct Pre-Filled Owner Enquiry'}
              </div>
            </div>
            <div className="min-w-0 space-y-1 rounded-xl bg-[#091D4E]/55 border border-sky-400/18 p-3.5 sm:p-4 backdrop-blur-sm">
              <div className="text-lg sm:text-2xl font-bold text-amber-300">
                {lang === 'hi' ? 'हिंदी / English' : 'EN / हिन्दी'}
              </div>
              <div className="text-xs sm:text-sm font-medium text-blue-100/85 break-words">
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
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight break-words">
              {lang === 'hi' ? 'हमारी डिजिटल एवं ऑनलाइन सेवाएं' : 'Explore All Digital Services'}
            </h2>
            <p className="text-sm text-blue-100/80 mt-1 break-words">
              {t.ownerManagedNotice}
            </p>
          </div>
          <div className="text-xs font-mono-tabular font-semibold text-sky-300 px-3 py-1.5 rounded-lg bg-[#0A2056]/75 border border-sky-400/25 self-start md:self-auto shrink-0">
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
            className={`px-3.5 sm:px-4 py-2.5 min-h-[44px] max-w-full rounded-xl text-xs sm:text-sm font-semibold ${
              activeCategory === 'all'
                ? 'dds-btn-primary text-white'
                : 'dds-btn-glass text-blue-100 hover:text-white'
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
                className={`inline-flex items-center gap-2 px-3.5 sm:px-4 py-2.5 min-h-[44px] max-w-full rounded-xl text-xs sm:text-sm font-semibold text-left ${
                  selected
                    ? 'dds-btn-primary text-white'
                    : 'dds-btn-glass text-blue-100 hover:text-white'
                }`}
              >
                <span className={`shrink-0 ${selected ? 'text-amber-300' : 'text-sky-300'}`}>
                  {getCategoryIcon(cat.id)}
                </span>
                <span className="break-words">{lang === 'hi' ? cat.nameHi : cat.nameEn}</span>
              </button>
            );
          })}
        </div>

        {/* Category Banner when a specific category is selected */}
        {activeCategoryMeta && (
          <div className="w-full max-w-full bg-[#0A2056]/80 backdrop-blur-md border border-sky-400/25 rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch shadow-[0_14px_34px_-12px_rgba(2,8,28,0.75)]">
            <div className="md:col-span-8 min-w-0 p-5 sm:p-6 flex flex-col justify-center">
              <div className="text-xs font-semibold text-amber-300 mb-1">
                {siteConfig.brandName}
              </div>
              <h3 className="text-lg sm:text-xl font-bold text-white break-words">
                {lang === 'hi' ? activeCategoryMeta.nameHi : activeCategoryMeta.nameEn}
              </h3>
              <p className="text-sm text-blue-100/85 mt-1 break-words">
                {lang === 'hi' ? activeCategoryMeta.subtitleHi : activeCategoryMeta.subtitleEn}
              </p>
            </div>
            <div className="md:col-span-4 min-w-0 min-h-[140px] bg-[#06153D]">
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
          <div className="w-full bg-[#091C4B]/80 backdrop-blur-md border border-sky-400/25 rounded-2xl p-8 sm:p-10 text-center space-y-4">
            <p className="text-sm text-blue-100/85">{t.noServicesMatch}</p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveCategory('all');
              }}
              className="dds-btn-primary px-5 py-2.5 min-h-[44px] rounded-xl text-white text-sm font-semibold"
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
              const showRipple = cardRipple?.id === srv.id;

              return (
                <article
                  key={srv.id}
                  onClick={(e) => handleCardTap(e, srv)}
                  className="dds-service-card min-w-0 w-full max-w-full group rounded-2xl p-4 sm:p-5 flex flex-col justify-between cursor-pointer overflow-hidden"
                >
                  {showRipple && cardRipple && (
                    <span
                      key={cardRipple.key}
                      aria-hidden="true"
                      className="dds-tap-ripple"
                      style={{ left: cardRipple.x, top: cardRipple.y }}
                    />
                  )}

                  <div className="min-w-0 relative z-10">
                    {/* Metadata kicker with glowing icon medallion */}
                    <div className="flex items-center justify-between gap-2 text-xs text-blue-200/80 mb-2.5 min-w-0">
                      <span className="min-w-0 inline-flex items-center gap-2 font-medium text-sky-300 truncate">
                        <span className="w-7 h-7 rounded-lg bg-sky-500/15 border border-sky-400/30 text-sky-300 flex items-center justify-center shrink-0">
                          {getCategoryIcon(srv.category)}
                        </span>
                        <span className="truncate">{catLabel}</span>
                      </span>
                      {hasLink && (
                        <span className="text-amber-300 font-medium shrink-0">
                          Official Portal
                        </span>
                      )}
                    </div>

                    <h3 className="text-base sm:text-lg font-bold text-white group-hover:text-sky-200 transition-colors leading-snug break-words">
                      {title}
                    </h3>
                    {lang === 'en' && (
                      <div className="text-xs text-sky-200/75 mt-0.5 break-words">{srv.nameHi}</div>
                    )}
                    <p className="text-sm text-blue-100/80 mt-2.5 line-clamp-2 leading-relaxed break-words">
                      {desc}
                    </p>
                  </div>

                  <div
                    className="relative z-10 mt-5 pt-4 border-t border-sky-300/15 flex flex-wrap items-center justify-between gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => setDetailService(srv)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-300 hover:text-white py-2 min-h-[44px] transition-colors"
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
                        className="dds-btn-whatsapp min-h-[44px] min-w-[44px] rounded-lg text-white flex items-center justify-center shrink-0"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </a>
                      <button
                        type="button"
                        onClick={() => openApplyForService(srv)}
                        className="dds-btn-primary dds-glass-reflection px-3.5 py-2 min-h-[44px] rounded-lg text-white text-xs font-semibold whitespace-nowrap shrink-0"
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
      <section className="w-full bg-[#061336]/55 backdrop-blur-sm border-y border-sky-300/15 py-10 sm:py-12">
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 min-w-0">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white break-words">
              {lang === 'hi' ? 'प्रमुख सेवा विभाग' : 'Dedicated Service Desks'}
            </h2>
            <p className="text-xs sm:text-sm text-sky-300/90 break-words">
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
                className="min-w-0 w-full text-left group rounded-2xl border border-sky-400/22 hover:border-sky-300/55 overflow-hidden bg-[#0B2054]/75 backdrop-blur-md shadow-[0_12px_28px_-12px_rgba(2,8,28,0.7)] hover:-translate-y-0.5 transition-all"
              >
                <div className="aspect-[4/3] overflow-hidden bg-[#06153D]">
                  <img
                    src={cat.image}
                    alt={cat.nameEn}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                  />
                </div>
                <div className="p-4 min-w-0">
                  <div className="font-bold text-sm text-white group-hover:text-sky-200 break-words transition-colors">
                    {lang === 'hi' ? cat.nameHi : cat.nameEn}
                  </div>
                  <div className="text-xs text-blue-100/80 mt-1 line-clamp-2 break-words">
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
          <div className="min-w-0 w-full max-w-full bg-[#091C4B]/80 backdrop-blur-md border border-sky-400/25 rounded-2xl p-4 sm:p-6 space-y-5 shadow-[0_16px_38px_-14px_rgba(2,8,28,0.75)]">
            <div className="flex items-center justify-between gap-2 border-b border-sky-300/15 pb-4">
              <div className="min-w-0 flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-sky-500/20 border border-sky-400/35 text-sky-300 flex items-center justify-center shrink-0">
                  <Bell className="w-4 h-4 animate-dds-bell" />
                </span>
                <h2 className="font-display text-lg sm:text-xl font-bold text-white break-words">
                  {t.latestNotifications}
                </h2>
              </div>
              <span className="font-mono-tabular text-xs text-sky-300 shrink-0">
                {visibleNotifications.length}
              </span>
            </div>

            {visibleNotifications.length === 0 ? (
              <p className="text-sm text-blue-100/75">No active notifications right now.</p>
            ) : (
              <div className="divide-y divide-sky-300/15">
                {visibleNotifications.map((item) => {
                  const safeLink = sanitizeExternalUrl(item.linkUrl);
                  return (
                    <div key={item.id} className="py-4 first:pt-0 last:pb-0 space-y-1.5 min-w-0 break-words">
                      <div className="text-xs text-sky-300/85">
                        {item.createdAt ? formatTimestamp(item.createdAt) : 'Active Notice'}
                      </div>
                      <h3 className="text-sm sm:text-base font-bold text-white break-words">
                        {lang === 'hi' ? item.titleHi : item.titleEn}
                      </h3>
                      <p className="text-sm text-blue-100/85 leading-relaxed break-words">
                        {lang === 'hi' ? item.bodyHi : item.bodyEn}
                      </p>
                      {safeLink && (
                        <a
                          href={safeLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 hover:text-amber-200 hover:underline pt-1 min-h-[36px]"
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
          <div className="min-w-0 w-full max-w-full bg-[#091C4B]/80 backdrop-blur-md border border-sky-400/25 rounded-2xl p-4 sm:p-6 space-y-5 shadow-[0_16px_38px_-14px_rgba(2,8,28,0.75)]">
            <div className="flex items-center justify-between gap-2 border-b border-sky-300/15 pb-4">
              <div className="min-w-0 flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-amber-400/15 border border-amber-300/35 text-amber-300 flex items-center justify-center shrink-0">
                  <Megaphone className="w-4 h-4" />
                </span>
                <h2 className="font-display text-lg sm:text-xl font-bold text-white break-words">
                  {t.importantUpdates}
                </h2>
              </div>
              <span className="font-mono-tabular text-xs text-amber-300 shrink-0">
                {visibleUpdates.length}
              </span>
            </div>

            {visibleUpdates.length === 0 ? (
              <p className="text-sm text-blue-100/75">No important updates right now.</p>
            ) : (
              <div className="divide-y divide-sky-300/15">
                {visibleUpdates.map((item) => {
                  const safeLink = sanitizeExternalUrl(item.linkUrl);
                  return (
                    <div key={item.id} className="py-4 first:pt-0 last:pb-0 space-y-1.5 min-w-0 break-words">
                      <div className="text-xs text-amber-300/85">
                        {item.createdAt ? formatTimestamp(item.createdAt) : 'Important Update'}
                      </div>
                      <h3 className="text-sm sm:text-base font-bold text-white break-words">
                        {lang === 'hi' ? item.titleHi : item.titleEn}
                      </h3>
                      <p className="text-sm text-blue-100/85 leading-relaxed break-words">
                        {lang === 'hi' ? item.bodyHi : item.bodyEn}
                      </p>
                      {safeLink && (
                        <a
                          href={safeLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 hover:text-amber-200 hover:underline pt-1 min-h-[36px]"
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
      <section id="about" className="w-full bg-[#07163D]/55 backdrop-blur-sm border-t border-sky-300/15 py-10 sm:py-14">
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="md:col-span-5 min-w-0 flex justify-center">
            {!logoImgFailed ? (
              <div className="relative">
                <div
                  aria-hidden="true"
                  className="animate-dds-radial absolute -inset-4 rounded-full pointer-events-none"
                  style={{
                    background:
                      'radial-gradient(circle, rgba(56, 189, 248, 0.36) 0%, rgba(37, 99, 235, 0.14) 55%, transparent 75%)',
                  }}
                />
                <div className="relative p-3 rounded-3xl bg-white/10 border border-sky-300/35 backdrop-blur-md shadow-[0_24px_56px_rgba(2,8,28,0.7),0_0_36px_rgba(56,189,248,0.3)] dds-glass-reflection animate-dds-logo-float">
                  <img
                    src={BRAND_EMBLEM_IMAGE}
                    alt="Official Dogra Digital Seva & Dogra Students Helping Cyber Cafe Logo"
                    referrerPolicy="no-referrer"
                    onError={() => setLogoImgFailed(true)}
                    className="w-44 h-44 sm:w-60 sm:h-60 lg:w-72 lg:h-72 max-w-full aspect-square object-contain block"
                  />
                </div>
              </div>
            ) : (
              <div className="w-44 h-44 rounded-2xl bg-[#0B1F4D] border border-sky-400/35 text-amber-300 flex items-center justify-center">
                <Award className="w-16 h-16" />
              </div>
            )}
          </div>

          <div className="md:col-span-7 min-w-0 space-y-4">
            <div className="text-xs font-semibold text-amber-300 break-words">
              {siteConfig.poweredByOne} · {siteConfig.poweredByTwo}
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight break-words">
              {lang === 'hi'
                ? 'डोगरा डिजिटल सर्विसेज के बारे में'
                : `About ${siteConfig.brandName}`}
            </h2>
            <p className="text-sm sm:text-base text-blue-100/90 leading-relaxed break-words">
              {lang === 'hi'
                ? 'डोगरा डिजिटल सर्विसेज (डोगरा स्टूडेंट्स हेल्पिंग साइबर कैफे एवं डोगरा डिजिटल सेवा) छात्रों, किसानों और सभी ग्रामीण व शहरी नागरिकों के लिए एक विश्वसनीय डिजिटल सहायता केंद्र है। हम सरकारी नौकरी के फॉर्म, विश्वविद्यालय प्रवेश, प्रमाण पत्र, डिजिटल सरकारी कार्ड और किसान रजिस्ट्री सेवाएं पारदर्शी मार्गदर्शन और सीधे व्हाट्सएप सपोर्ट के साथ प्रदान करते हैं।'
                : 'Dogra Digital Services—powered by Dogra Students Helping Cyber Cafe and Dogra Digital Seva—is a trusted citizen, student, and farmer facilitation desk led by Sanjay Dogra. We assist rural and urban citizens with government recruitment applications, university admissions, revenue certificates, digital government cards, and AgriStack farmer services with direct WhatsApp support.'}
            </p>
            <div className="pt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm text-blue-100/85 border-t border-sky-300/15">
              <div className="min-w-0 break-words">
                <span className="font-semibold text-sky-300">
                  {lang === 'hi' ? 'संचालक:' : 'Owner:'}{' '}
                </span>
                <span className="text-white">{siteConfig.ownerName}</span>
              </div>
              <div className="min-w-0 break-all">
                <span className="font-semibold text-sky-300">
                  {lang === 'hi' ? 'ईमेल:' : 'Email:'}{' '}
                </span>
                <span className="text-white">{siteConfig.email}</span>
              </div>
              <div className="min-w-0 break-words">
                <span className="font-semibold text-sky-300">
                  {lang === 'hi' ? 'व्हाट्सएप एवं कॉल:' : 'WhatsApp & Call:'}{' '}
                </span>
                <span className="font-mono-tabular text-white">{siteConfig.whatsappNumber}</span>
              </div>
              <div className="min-w-0 break-words">
                <span className="font-semibold text-sky-300">
                  {lang === 'hi' ? 'समय:' : 'Hours:'}{' '}
                </span>
                <span className="text-white">{lang === 'hi' ? siteConfig.officeHoursHi : siteConfig.officeHoursEn}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* OWNER CONTACT, LOCATION & DIRECT SUPPORT */}
      <section className="w-full bg-gradient-to-r from-[#081A4B]/90 via-[#0E2970]/90 to-[#081A4B]/90 backdrop-blur-md border-t border-sky-400/25 text-white py-10 sm:py-12 mt-auto">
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
            <p className="text-sm text-blue-100/90 max-w-2xl leading-relaxed break-words">
              {lang === 'hi' ? siteConfig.officeAddressHi : siteConfig.officeAddressEn}
              {' · '}
              {lang === 'hi' ? siteConfig.officeHoursHi : siteConfig.officeHoursEn}
            </p>
            <div className="text-xs text-sky-200/85 pt-1 break-words">
              Email: {siteConfig.email} · WhatsApp &amp; Call: {siteConfig.whatsappNumber}
            </div>
          </div>

          <div className="lg:col-span-5 min-w-0 flex flex-col sm:flex-row sm:flex-wrap gap-3 lg:justify-end">
            <a
              href={generalWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="dds-btn-whatsapp dds-glass-reflection w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[46px] rounded-xl text-white text-sm font-bold whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>{t.whatsappContact}</span>
            </a>
            <a
              href={buildTelUrl(siteConfig.phoneNumber)}
              className="dds-btn-primary dds-glass-reflection w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[46px] rounded-xl text-white text-sm font-bold whitespace-nowrap"
            >
              <Phone className="w-4 h-4 shrink-0" />
              <span>{t.callOwner}</span>
            </a>
            {sanitizeExternalUrl(siteConfig.googleMapsUrl) && (
              <a
                href={sanitizeExternalUrl(siteConfig.googleMapsUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="dds-btn-glass w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[46px] rounded-xl text-white text-sm font-semibold whitespace-nowrap"
              >
                <MapPin className="w-4 h-4 text-amber-300 shrink-0" />
                <span>{t.directionsMaps}</span>
              </a>
            )}
          </div>
        </div>
      </section>

      {/* QUIET FOOTER */}
      <footer className="w-full bg-[#020718]/92 backdrop-blur-md text-blue-100/80 pt-8 pb-24 sm:pb-20 border-t border-sky-400/20">
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="min-w-0 space-y-1">
            <div className="font-display font-bold text-white text-sm break-words">
              {siteConfig.brandName} · <span className="text-amber-300">SABKA DIGITAL SATHI</span>
            </div>
            <div className="text-xs text-blue-200/75 break-words">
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
              className="hover:text-sky-300 transition-colors min-h-[36px] inline-flex items-center"
            >
              {t.navTrack}
            </button>
            <button
              type="button"
              onClick={() => setLegalMode('privacy')}
              className="hover:text-sky-300 transition-colors min-h-[36px] inline-flex items-center"
            >
              {t.privacyPolicy}
            </button>
            <button
              type="button"
              onClick={() => setLegalMode('terms')}
              className="hover:text-sky-300 transition-colors min-h-[36px] inline-flex items-center"
            >
              {t.termsConditions}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('admin')}
              className="inline-flex items-center gap-1 text-sky-300/80 hover:text-white transition-colors min-h-[36px]"
            >
              <Shield className="w-3.5 h-3.5 shrink-0" />
              <span>{t.navAdmin}</span>
            </button>
          </div>
        </div>
      </footer>

      {/* FLOATING WHATSAPP BUTTON WITH PULSE HALO */}
      <div className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-40 max-w-[calc(100vw-2rem)]">
        <span
          aria-hidden="true"
          className="animate-dds-wa-halo absolute inset-0 rounded-full bg-emerald-400/50 pointer-events-none"
        />
        <a
          href={generalWhatsAppUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat on WhatsApp with Sanjay Dogra"
          className="dds-btn-whatsapp dds-glass-reflection relative inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[48px] rounded-full text-white text-xs sm:text-sm font-bold"
        >
          <MessageCircle className="w-5 h-5 shrink-0" />
          <span className="hidden sm:inline">WhatsApp</span>
        </a>
      </div>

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
      <AppContent />
    </ErrorBoundary>
  );
}
