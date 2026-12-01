import React, { useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { signInWithPopup, signOut, User } from 'firebase/auth';
import {
  ArrowLeft,
  Bell,
  DatabaseBackup,
  Download,
  ExternalLink,
  FileText,
  Globe,
  Inbox,
  Layers,
  LogIn,
  LogOut,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import {
  CATEGORY_META,
  DEFAULT_NOTIFICATIONS,
  DEFAULT_SERVICES,
} from '../data/defaultData';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  OWNER_ADMIN_EMAIL,
} from '../lib/firebase';
import {
  ApplicationStatus,
  CustomerEnquiry,
  NotificationItem,
  ServiceCategory,
  ServiceItem,
  SiteConfig,
} from '../types';
import {
  buildTelUrl,
  buildWhatsAppUrl,
  downloadEnquiriesCsv,
  downloadJsonBackup,
  formatTimestamp,
  sanitizeExternalUrl,
} from '../utils/whatsapp';
import { renderStatusLabel } from './HistoryTrackerModal';

interface AdminDashboardProps {
  user: User | null;
  authReady: boolean;
  services: ServiceItem[];
  notifications: NotificationItem[];
  siteConfig: SiteConfig;
  onExitAdmin: () => void;
}

type AdminTab =
  | 'applications'
  | 'services'
  | 'notifications'
  | 'customers'
  | 'content'
  | 'backup';

const STATUS_OPTIONS: ApplicationStatus[] = [
  'New',
  'Pending',
  'Processing',
  'Completed',
  'Rejected',
];

function slugifyId(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  user,
  authReady,
  services,
  notifications,
  siteConfig,
  onExitAdmin,
}) => {
  const isOwnerAdmin = Boolean(
    user && user.emailVerified && user.email?.toLowerCase() === OWNER_ADMIN_EMAIL
  );

  const [activeTab, setActiveTab] = useState<AdminTab>('applications');
  const [authError, setAuthError] = useState('');
  const [bannerFeedback, setBannerFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Enquiries live subscription (only attached when authenticated as Admin)
  const [enquiries, setEnquiries] = useState<CustomerEnquiry[]>([]);
  const [enquiriesLoading, setEnquiriesLoading] = useState(false);
  const [enquirySearch, setEnquirySearch] = useState('');
  const [enquiryStatusFilter, setEnquiryStatusFilter] = useState<string>('All');
  const [editingNotes, setEditingNotes] = useState<Record<string, string>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Service Editor State
  const [serviceSearch, setServiceSearch] = useState('');
  const [serviceCatFilter, setServiceCatFilter] = useState<string>('all');
  const [editingService, setEditingService] = useState<ServiceItem | null>(null);
  const [isNewService, setIsNewService] = useState(false);
  const [savingService, setSavingService] = useState(false);
  const [seedingDefaults, setSeedingDefaults] = useState(false);

  // Notification Editor State
  const [editingNotification, setEditingNotification] = useState<NotificationItem | null>(null);
  const [isNewNotification, setIsNewNotification] = useState(false);
  const [savingNotification, setSavingNotification] = useState(false);

  // Site Config Editor State
  const [configDraft, setConfigDraft] = useState<SiteConfig>(siteConfig);
  const [savingConfig, setSavingConfig] = useState(false);

  useEffect(() => {
    setConfigDraft(siteConfig);
  }, [siteConfig]);

  useEffect(() => {
    if (!authReady || !isOwnerAdmin) {
      setEnquiries([]);
      return;
    }

    setEnquiriesLoading(true);
    const q = query(collection(db, 'enquiries'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const list: CustomerEnquiry[] = [];
        snapshot.forEach((docSnap) => {
          list.push({ id: docSnap.id, ...(docSnap.data() as Omit<CustomerEnquiry, 'id'>) });
        });
        setEnquiries(list);
        setEnquiriesLoading(false);
      },
      (err) => {
        setEnquiriesLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'enquiries');
      }
    );

    return () => unsub();
  }, [authReady, isOwnerAdmin]);

  const showToast = (type: 'success' | 'error', text: string) => {
    setBannerFeedback({ type, text });
    setTimeout(() => setBannerFeedback(null), 4000);
  };

  const handleGoogleLogin = async () => {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Unable to sign in with Google.'
      );
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  // --- Enquiry Actions ---
  const handleStatusChange = async (enquiry: CustomerEnquiry, nextStatus: ApplicationStatus) => {
    try {
      const batch = writeBatch(db);
      const enquiryRef = doc(db, 'enquiries', enquiry.trackingCode);
      const statusRef = doc(db, 'enquiry_status', enquiry.trackingCode);

      batch.update(enquiryRef, {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      batch.set(
        statusRef,
        {
          trackingCode: enquiry.trackingCode,
          serviceName: enquiry.serviceName,
          district: enquiry.district,
          status: nextStatus,
          createdAt: enquiry.createdAt || serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      await batch.commit();
      showToast('success', `Updated ${enquiry.trackingCode} status to ${nextStatus}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `enquiries/${enquiry.trackingCode}`);
    }
  };

  const handleSaveNotes = async (enquiry: CustomerEnquiry) => {
    const notes = (editingNotes[enquiry.trackingCode] ?? enquiry.adminNotes).slice(0, 1000);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'enquiries', enquiry.trackingCode), {
        adminNotes: notes,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      showToast('success', `Saved notes for ${enquiry.trackingCode}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `enquiries/${enquiry.trackingCode}`);
    }
  };

  const handleDeleteEnquiry = async (trackingCode: string) => {
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'enquiries', trackingCode));
      batch.delete(doc(db, 'enquiry_status', trackingCode));
      await batch.commit();
      setConfirmDeleteId(null);
      showToast('success', `Deleted enquiry ${trackingCode}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `enquiries/${trackingCode}`);
    }
  };

  // --- Service Actions ---
  const openNewServiceEditor = () => {
    setIsNewService(true);
    setEditingService({
      id: '',
      category: 'govt_jobs',
      nameEn: '',
      nameHi: '',
      descriptionEn: '',
      descriptionHi: '',
      eligibilityEn:
        'Eligibility depends on the latest official department or portal notification.',
      eligibilityHi: 'पात्रता संबंधित विभाग की नवीनतम आधिकारिक अधिसूचना के अनुसार लागू होती है।',
      requiredDocumentsEn:
        'Verify required documents in the official notification or contact Dogra Digital Services.',
      requiredDocumentsHi:
        'आवश्यक दस्तावेज आधिकारिक अधिसूचना के अनुसार या हमारे केंद्र पर सत्यापित करें।',
      applicationProcessEn:
        '1. Submit online request via Dogra Digital Services.\n2. Verify documents on WhatsApp.\n3. Confirm final submission & collect receipt.',
      applicationProcessHi:
        '1. ऑनलाइन आवेदन अनुरोध जमा करें।\n2. व्हाट्सएप पर दस्तावेज सत्यापित करें।\n3. अंतिम सबमिशन के बाद रसीद प्राप्त करें।',
      importantInstructionsEn:
        'Double-check spelling, date of birth, and category certificate validity before submission.',
      importantInstructionsHi:
        'सबमिशन से पहले नाम, जन्मतिथि और प्रमाण पत्र की वैधता की जांच अवश्य करें।',
      officialUrl: '',
      isActive: true,
      isFeatured: false,
      sortOrder: services.length + 1,
    });
  };

  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingService) return;
    const finalId = isNewService
      ? slugifyId(editingService.id || editingService.nameEn) || `service-${Date.now()}`
      : editingService.id;

    if (!editingService.nameEn.trim() || !editingService.nameHi.trim()) {
      showToast('error', 'Service English and Hindi names are required.');
      return;
    }

    setSavingService(true);
    try {
      await setDoc(doc(db, 'services', finalId), {
        id: finalId,
        category: editingService.category,
        nameEn: editingService.nameEn.trim().slice(0, 160),
        nameHi: editingService.nameHi.trim().slice(0, 160),
        descriptionEn: editingService.descriptionEn.trim().slice(0, 1500),
        descriptionHi: editingService.descriptionHi.trim().slice(0, 1500),
        eligibilityEn: editingService.eligibilityEn.trim().slice(0, 1500),
        eligibilityHi: editingService.eligibilityHi.trim().slice(0, 1500),
        requiredDocumentsEn: editingService.requiredDocumentsEn.trim().slice(0, 1500),
        requiredDocumentsHi: editingService.requiredDocumentsHi.trim().slice(0, 1500),
        applicationProcessEn: editingService.applicationProcessEn.trim().slice(0, 1500),
        applicationProcessHi: editingService.applicationProcessHi.trim().slice(0, 1500),
        importantInstructionsEn: editingService.importantInstructionsEn.trim().slice(0, 1500),
        importantInstructionsHi: editingService.importantInstructionsHi.trim().slice(0, 1500),
        officialUrl: sanitizeExternalUrl(editingService.officialUrl).slice(0, 500),
        isActive: Boolean(editingService.isActive),
        isFeatured: Boolean(editingService.isFeatured),
        sortOrder: Number(editingService.sortOrder) || 1,
        updatedAt: serverTimestamp(),
      });
      setEditingService(null);
      setIsNewService(false);
      showToast('success', `Saved service "${editingService.nameEn}".`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `services/${finalId}`);
    } finally {
      setSavingService(false);
    }
  };

  const handleDeleteService = async (serviceId: string) => {
    try {
      await deleteDoc(doc(db, 'services', serviceId));
      setConfirmDeleteId(null);
      showToast('success', 'Service removed from database.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `services/${serviceId}`);
    }
  };

  const handleSeedDefaultCatalog = async () => {
    setSeedingDefaults(true);
    try {
      const batch = writeBatch(db);
      for (const srv of DEFAULT_SERVICES) {
        batch.set(doc(db, 'services', srv.id), {
          ...srv,
          updatedAt: serverTimestamp(),
        });
      }
      for (const notif of DEFAULT_NOTIFICATIONS) {
        batch.set(doc(db, 'notifications', notif.id), {
          titleEn: notif.titleEn,
          titleHi: notif.titleHi,
          bodyEn: notif.bodyEn,
          bodyHi: notif.bodyHi,
          kind: notif.kind,
          linkUrl: notif.linkUrl,
          isActive: notif.isActive,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      batch.set(doc(db, 'site_config', 'main'), {
        ...siteConfig,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      showToast('success', `Synced all ${DEFAULT_SERVICES.length} default services & updates to Firestore.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'services/seed');
    } finally {
      setSeedingDefaults(false);
    }
  };

  // --- Notification Actions ---
  const openNewNotification = () => {
    setIsNewNotification(true);
    setEditingNotification({
      id: `notice-${Date.now()}`,
      titleEn: '',
      titleHi: '',
      bodyEn: '',
      bodyHi: '',
      kind: 'notification',
      linkUrl: '',
      isActive: true,
    });
  };

  const handleSaveNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingNotification) return;
    if (!editingNotification.titleEn.trim() || !editingNotification.titleHi.trim()) {
      showToast('error', 'Notification English and Hindi titles are required.');
      return;
    }

    setSavingNotification(true);
    try {
      const notifId = editingNotification.id || `notice-${Date.now()}`;
      await setDoc(doc(db, 'notifications', notifId), {
        titleEn: editingNotification.titleEn.trim().slice(0, 200),
        titleHi: editingNotification.titleHi.trim().slice(0, 200),
        bodyEn: editingNotification.bodyEn.trim().slice(0, 1000),
        bodyHi: editingNotification.bodyHi.trim().slice(0, 1000),
        kind: editingNotification.kind,
        linkUrl: sanitizeExternalUrl(editingNotification.linkUrl).slice(0, 500),
        isActive: Boolean(editingNotification.isActive),
        createdAt: isNewNotification
          ? serverTimestamp()
          : editingNotification.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setEditingNotification(null);
      setIsNewNotification(false);
      showToast('success', 'Notification saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `notifications/${editingNotification.id}`);
    } finally {
      setSavingNotification(false);
    }
  };

  const handleDeleteNotification = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'notifications', id));
      setConfirmDeleteId(null);
      showToast('success', 'Notification deleted.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `notifications/${id}`);
    }
  };

  // --- Site Config Actions ---
  const handleSaveSiteConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      await setDoc(doc(db, 'site_config', 'main'), {
        brandName: configDraft.brandName.trim().slice(0, 120),
        poweredByOne: configDraft.poweredByOne.trim().slice(0, 120),
        poweredByTwo: configDraft.poweredByTwo.trim().slice(0, 120),
        ownerName: configDraft.ownerName.trim().slice(0, 100),
        whatsappNumber: configDraft.whatsappNumber.trim().slice(0, 25),
        phoneNumber: configDraft.phoneNumber.trim().slice(0, 25),
        email: configDraft.email.trim().slice(0, 120),
        heroTitleEn: configDraft.heroTitleEn.trim().slice(0, 200),
        heroTitleHi: configDraft.heroTitleHi.trim().slice(0, 200),
        heroSubtitleEn: configDraft.heroSubtitleEn.trim().slice(0, 600),
        heroSubtitleHi: configDraft.heroSubtitleHi.trim().slice(0, 600),
        officeAddressEn: configDraft.officeAddressEn.trim().slice(0, 300),
        officeAddressHi: configDraft.officeAddressHi.trim().slice(0, 300),
        officeHoursEn: configDraft.officeHoursEn.trim().slice(0, 120),
        officeHoursHi: configDraft.officeHoursHi.trim().slice(0, 120),
        googleMapsUrl: sanitizeExternalUrl(configDraft.googleMapsUrl).slice(0, 500),
        facebookUrl: sanitizeExternalUrl(configDraft.facebookUrl).slice(0, 500),
        instagramUrl: sanitizeExternalUrl(configDraft.instagramUrl).slice(0, 500),
        youtubeUrl: sanitizeExternalUrl(configDraft.youtubeUrl).slice(0, 500),
        whatsappChannelUrl: sanitizeExternalUrl(configDraft.whatsappChannelUrl).slice(0, 500),
        privacyPolicyEn: configDraft.privacyPolicyEn.trim().slice(0, 4000),
        privacyPolicyHi: configDraft.privacyPolicyHi.trim().slice(0, 4000),
        termsEn: configDraft.termsEn.trim().slice(0, 4000),
        termsHi: configDraft.termsHi.trim().slice(0, 4000),
        updatedAt: serverTimestamp(),
      });
      showToast('success', 'Website content & social links updated.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'site_config/main');
    } finally {
      setSavingConfig(false);
    }
  };

  // Filtered Lists
  const filteredEnquiries = useMemo(() => {
    const q = enquirySearch.toLowerCase().trim();
    return enquiries.filter((item) => {
      if (enquiryStatusFilter !== 'All' && item.status !== enquiryStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.fullName.toLowerCase().includes(q) ||
        item.mobileNumber.toLowerCase().includes(q) ||
        item.trackingCode.toLowerCase().includes(q) ||
        item.serviceName.toLowerCase().includes(q) ||
        item.district.toLowerCase().includes(q)
      );
    });
  }, [enquiries, enquirySearch, enquiryStatusFilter]);

  const filteredServices = useMemo(() => {
    const q = serviceSearch.toLowerCase().trim();
    return services.filter((srv) => {
      if (serviceCatFilter !== 'all' && srv.category !== serviceCatFilter) return false;
      if (!q) return true;
      return (
        srv.nameEn.toLowerCase().includes(q) ||
        srv.nameHi.toLowerCase().includes(q) ||
        srv.officialUrl.toLowerCase().includes(q)
      );
    });
  }, [services, serviceSearch, serviceCatFilter]);

  const customerRecords = useMemo(() => {
    const map = new Map<
      string,
      {
        mobileNumber: string;
        fullName: string;
        district: string;
        count: number;
        latestService: string;
        latestStatus: ApplicationStatus;
        lastSeen: unknown;
      }
    >();

    for (const enq of enquiries) {
      const key = enq.mobileNumber.replace(/\D/g, '').slice(-10) || enq.fullName;
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          mobileNumber: enq.mobileNumber,
          fullName: enq.fullName,
          district: enq.district,
          count: 1,
          latestService: enq.serviceName,
          latestStatus: enq.status,
          lastSeen: enq.createdAt,
        });
      } else {
        existing.count += 1;
      }
    }
    return Array.from(map.values());
  }, [enquiries]);

  // --- Auth Gate ---
  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-sm font-medium text-slate-600">Checking administrator session...</div>
      </div>
    );
  }

  if (!user || !isOwnerAdmin) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 sm:p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onExitAdmin}
              className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-[#0B1F4D] min-h-[44px]"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Public Portal</span>
            </button>
          </div>

          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-xl bg-[#0B1F4D] text-amber-300 flex items-center justify-center mx-auto">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">Owner Admin Panel</h1>
            <p className="text-sm text-slate-600">
              Restricted to authorized owner account ({OWNER_ADMIN_EMAIL}) for managing services, official links, enquiries, and notifications.
            </p>
          </div>

          {user && !isOwnerAdmin && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-2">
              <p>
                Signed in as <strong>{user.email}</strong>, which does not have owner privileges.
              </p>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 font-semibold text-[#0B1F4D] underline"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign out and switch account</span>
              </button>
            </div>
          )}

          {authError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
              {authError}
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleLogin}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-xl bg-[#0B1F4D] text-white text-sm font-semibold hover:bg-[#163A8C] transition-colors"
          >
            <LogIn className="w-4 h-4 text-amber-300" />
            <span>Sign in with Google (Owner)</span>
          </button>
        </div>
      </div>
    );
  }

  const navItems: { id: AdminTab; label: string; icon: React.ReactNode; count?: number }[] = [
    {
      id: 'applications',
      label: 'Applications',
      icon: <Inbox className="w-4 h-4" />,
      count: enquiries.filter((e) => e.status === 'New').length,
    },
    {
      id: 'services',
      label: 'Services & Links',
      icon: <Layers className="w-4 h-4" />,
      count: services.length,
    },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: <Bell className="w-4 h-4" />,
      count: notifications.length,
    },
    {
      id: 'customers',
      label: 'Customer Records',
      icon: <Users className="w-4 h-4" />,
      count: customerRecords.length,
    },
    { id: 'content', label: 'Website Content', icon: <Globe className="w-4 h-4" /> },
    { id: 'backup', label: 'Data Backup', icon: <DatabaseBackup className="w-4 h-4" /> },
  ];

  return (
    <div className="w-full max-w-full overflow-x-clip min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full max-w-full lg:w-64 bg-[#0B1F4D] text-white flex flex-col shrink-0 border-b lg:border-b-0 lg:border-r border-[#1E3A8A]">
        <div className="px-4 sm:px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3 lg:block">
          <div className="min-w-0 flex-1">
            <div className="text-sm font-bold tracking-tight text-white">DOGRA ADMIN</div>
            <div className="text-xs text-blue-200 truncate">{user.email}</div>
          </div>
          <button
            type="button"
            onClick={onExitAdmin}
            className="lg:hidden inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg bg-white/10 text-xs font-medium text-white shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Portal</span>
          </button>
        </div>

        <nav className="w-full flex flex-wrap lg:flex-col px-3 py-2.5 lg:py-4 gap-1.5">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center justify-between gap-2 px-3 py-2 min-h-[42px] rounded-xl text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-[#0B1F4D] font-semibold'
                    : 'text-blue-100 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {typeof item.count === 'number' && (
                  <span
                    className={`font-mono-tabular text-xs ${
                      active ? 'text-[#163A8C]' : 'text-amber-300'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="hidden lg:flex flex-col gap-2 mt-auto p-4 border-t border-white/10">
          <button
            type="button"
            onClick={onExitAdmin}
            className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>View Public Website</span>
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-white/20 hover:bg-white/10 text-xs font-medium text-blue-100 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-full min-w-0 flex flex-col">
        {/* Top bar */}
        <header className="w-full bg-white border-b border-slate-200 px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
          <div className="min-w-0 text-sm text-slate-600">
            <span className="font-semibold text-slate-900">Admin Console</span>
            <span className="mx-2" aria-hidden="true">/</span>
            <span>{navItems.find((n) => n.id === activeTab)?.label}</span>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleSeedDefaultCatalog}
              disabled={seedingDefaults}
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${seedingDefaults ? 'animate-spin' : ''}`} />
              <span>Sync Default Catalog to DB</span>
            </button>
          </div>
        </header>

        {bannerFeedback && (
          <div
            className={`mx-4 sm:mx-5 mt-4 px-4 py-3 rounded-xl border text-sm font-medium break-words ${
              bannerFeedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            {bannerFeedback.text}
          </div>
        )}

        <div className="w-full max-w-full min-w-0 p-4 sm:p-7 space-y-6 flex-1">
          {/* TAB 1: APPLICATIONS */}
          {activeTab === 'applications' && (
            <div className="space-y-5">
              {/* Summary metrics */}
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                {(['All', 'New', 'Pending', 'Processing', 'Completed'] as const).map((st) => {
                  const count =
                    st === 'All'
                      ? enquiries.length
                      : enquiries.filter((e) => e.status === st).length;
                  const active = enquiryStatusFilter === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setEnquiryStatusFilter(st)}
                      className={`text-left p-4 rounded-xl border transition-colors ${
                        active
                          ? 'bg-[#0B1F4D] text-white border-[#0B1F4D]'
                          : 'bg-white text-slate-900 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className={`text-xs font-medium ${active ? 'text-blue-200' : 'text-slate-500'}`}>
                        {st} Requests
                      </div>
                      <div className="text-2xl font-bold font-mono-tabular mt-1">{count}</div>
                    </button>
                  );
                })}
              </div>

              {/* Search & Status filter */}
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={enquirySearch}
                    onChange={(e) => setEnquirySearch(e.target.value)}
                    placeholder="Search customer name, mobile, tracking ID, service, district..."
                    className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#163A8C]"
                  />
                </div>
                <select
                  value={enquiryStatusFilter}
                  onChange={(e) => setEnquiryStatusFilter(e.target.value)}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900"
                >
                  <option value="All">All Statuses</option>
                  {STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              {enquiriesLoading ? (
                <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
                  Loading customer applications...
                </div>
              ) : filteredEnquiries.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
                  No customer applications match your current filter.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredEnquiries.map((enq) => {
                    const statusBadge = renderStatusLabel(enq.status);
                    const noteValue = editingNotes[enq.trackingCode] ?? enq.adminNotes;
                    const replyWa = buildWhatsAppUrl(
                      enq.mobileNumber,
                      `Hello ${enq.fullName},\nRegarding your application (${enq.trackingCode}) for *${enq.serviceName}* at Dogra Digital Services:\nCurrent Status: *${enq.status}*.\n`
                    );

                    return (
                      <div
                        key={enq.trackingCode}
                        className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
                      >
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                              <span className="font-mono-tabular font-bold text-[#0B1F4D]">
                                {enq.trackingCode}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{formatTimestamp(enq.createdAt)}</span>
                              <span aria-hidden="true">·</span>
                              <span>{enq.district}</span>
                            </div>
                            <h3 className="text-base font-bold text-slate-900">
                              {enq.fullName}{' '}
                              <span className="font-mono-tabular text-sm font-medium text-slate-600">
                                ({enq.mobileNumber})
                              </span>
                            </h3>
                            <div className="text-sm font-semibold text-[#163A8C]">
                              {enq.serviceName}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-semibold ${statusBadge.classes}`}
                            >
                              {statusBadge.icon}
                              <span>{statusBadge.label}</span>
                            </span>
                            <select
                              aria-label={`Change status for ${enq.trackingCode}`}
                              value={enq.status}
                              onChange={(e) =>
                                handleStatusChange(enq, e.target.value as ApplicationStatus)
                              }
                              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800"
                            >
                              {STATUS_OPTIONS.map((st) => (
                                <option key={st} value={st}>
                                  Set: {st}
                                </option>
                              ))}
                            </select>
                            <a
                              href={replyWa}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition-colors"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>WhatsApp</span>
                            </a>
                            <a
                              href={buildTelUrl(enq.mobileNumber)}
                              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 transition-colors"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              <span>Call</span>
                            </a>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                          <div>
                            <span className="font-semibold text-slate-900">Application No: </span>
                            <span className="font-mono-tabular">
                              {enq.applicationNumber || 'Not provided'}
                            </span>
                          </div>
                          <div>
                            <span className="font-semibold text-slate-900">Address: </span>
                            <span>{enq.address || 'Not provided'}</span>
                          </div>
                          <div className="md:col-span-2">
                            <span className="font-semibold text-slate-900">Message: </span>
                            <span>{enq.message || 'No message'}</span>
                          </div>
                          {enq.attachmentName && (
                            <div className="md:col-span-2 flex flex-wrap items-center gap-3 pt-1">
                              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                                <FileText className="w-3.5 h-3.5 text-[#163A8C]" />
                                Attachment: {enq.attachmentName}
                              </span>
                              {enq.attachmentDataUrl && (
                                <a
                                  href={enq.attachmentDataUrl}
                                  download={enq.attachmentName}
                                  className="inline-flex items-center gap-1 text-[#163A8C] font-semibold underline"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>Download Uploaded Document</span>
                                </a>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                          <input
                            type="text"
                            value={noteValue}
                            onChange={(e) =>
                              setEditingNotes((prev) => ({
                                ...prev,
                                [enq.trackingCode]: e.target.value,
                              }))
                            }
                            placeholder="Internal admin note / receipt reference..."
                            className="flex-1 min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveNotes(enq)}
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg bg-[#0B1F4D] text-white text-xs font-semibold hover:bg-[#163A8C] transition-colors whitespace-nowrap"
                          >
                            <Save className="w-3.5 h-3.5" />
                            <span>Save Note</span>
                          </button>

                          {confirmDeleteId === enq.trackingCode ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleDeleteEnquiry(enq.trackingCode)}
                                className="px-3 py-2 min-h-[40px] rounded-lg bg-red-600 text-white text-xs font-semibold"
                              >
                                Confirm Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-3 py-2 min-h-[40px] rounded-lg border border-slate-300 text-xs font-medium"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(enq.trackingCode)}
                              className="inline-flex items-center justify-center gap-1 px-3 py-2 min-h-[40px] rounded-lg border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: SERVICES & OFFICIAL LINKS */}
          {activeTab === 'services' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-col sm:flex-row gap-3 flex-1">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={serviceSearch}
                      onChange={(e) => setServiceSearch(e.target.value)}
                      placeholder="Search service name or official URL..."
                      className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                    />
                  </div>
                  <select
                    value={serviceCatFilter}
                    onChange={(e) => setServiceCatFilter(e.target.value)}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                  >
                    <option value="all">All Categories</option>
                    {CATEGORY_META.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nameEn}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={openNewServiceEditor}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#0B1F4D] text-white text-sm font-semibold hover:bg-[#163A8C] transition-colors whitespace-nowrap"
                >
                  <Plus className="w-4 h-4 text-amber-300" />
                  <span>Add New Service</span>
                </button>
              </div>

              {editingService && (
                <form
                  onSubmit={handleSaveService}
                  className="bg-white border border-slate-300 rounded-2xl p-5 sm:p-6 space-y-4"
                >
                  <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                    <h3 className="text-base font-bold text-[#0B1F4D]">
                      {isNewService ? 'Add New Service' : `Edit: ${editingService.nameEn}`}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setEditingService(null)}
                      className="text-xs font-semibold text-slate-600 hover:text-slate-900"
                    >
                      Cancel
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Category
                      </label>
                      <select
                        value={editingService.category}
                        onChange={(e) =>
                          setEditingService({
                            ...editingService,
                            category: e.target.value as ServiceCategory,
                          })
                        }
                        className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                      >
                        {CATEGORY_META.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.nameEn}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Service Name (English) *
                      </label>
                      <input
                        type="text"
                        required
                        value={editingService.nameEn}
                        onChange={(e) =>
                          setEditingService({ ...editingService, nameEn: e.target.value })
                        }
                        className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Service Name (Hindi) *
                      </label>
                      <input
                        type="text"
                        required
                        value={editingService.nameHi}
                        onChange={(e) =>
                          setEditingService({ ...editingService, nameHi: e.target.value })
                        }
                        className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Official Website Link (Verified HTTPS URL)
                      </label>
                      <input
                        type="url"
                        value={editingService.officialUrl}
                        onChange={(e) =>
                          setEditingService({ ...editingService, officialUrl: e.target.value })
                        }
                        placeholder="https://..."
                        className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
                      />
                    </div>
                    <div className="flex items-end gap-4 pb-2">
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editingService.isActive}
                          onChange={(e) =>
                            setEditingService({ ...editingService, isActive: e.target.checked })
                          }
                        />
                        <span>Active</span>
                      </label>
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editingService.isFeatured}
                          onChange={(e) =>
                            setEditingService({
                              ...editingService,
                              isFeatured: e.target.checked,
                            })
                          }
                        />
                        <span>Featured</span>
                      </label>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Description (English)
                      </label>
                      <textarea
                        rows={2}
                        value={editingService.descriptionEn}
                        onChange={(e) =>
                          setEditingService({ ...editingService, descriptionEn: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Description (Hindi)
                      </label>
                      <textarea
                        rows={2}
                        value={editingService.descriptionHi}
                        onChange={(e) =>
                          setEditingService({ ...editingService, descriptionHi: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Eligibility (English)
                      </label>
                      <textarea
                        rows={2}
                        value={editingService.eligibilityEn}
                        onChange={(e) =>
                          setEditingService({ ...editingService, eligibilityEn: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Eligibility (Hindi)
                      </label>
                      <textarea
                        rows={2}
                        value={editingService.eligibilityHi}
                        onChange={(e) =>
                          setEditingService({ ...editingService, eligibilityHi: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Required Documents (English)
                      </label>
                      <textarea
                        rows={2}
                        value={editingService.requiredDocumentsEn}
                        onChange={(e) =>
                          setEditingService({
                            ...editingService,
                            requiredDocumentsEn: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Required Documents (Hindi)
                      </label>
                      <textarea
                        rows={2}
                        value={editingService.requiredDocumentsHi}
                        onChange={(e) =>
                          setEditingService({
                            ...editingService,
                            requiredDocumentsHi: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Application Process (English)
                      </label>
                      <textarea
                        rows={3}
                        value={editingService.applicationProcessEn}
                        onChange={(e) =>
                          setEditingService({
                            ...editingService,
                            applicationProcessEn: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Application Process (Hindi)
                      </label>
                      <textarea
                        rows={3}
                        value={editingService.applicationProcessHi}
                        onChange={(e) =>
                          setEditingService({
                            ...editingService,
                            applicationProcessHi: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Important Instructions (English)
                      </label>
                      <textarea
                        rows={2}
                        value={editingService.importantInstructionsEn}
                        onChange={(e) =>
                          setEditingService({
                            ...editingService,
                            importantInstructionsEn: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Important Instructions (Hindi)
                      </label>
                      <textarea
                        rows={2}
                        value={editingService.importantInstructionsHi}
                        onChange={(e) =>
                          setEditingService({
                            ...editingService,
                            importantInstructionsHi: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setEditingService(null)}
                      className="px-4 py-2.5 min-h-[44px] rounded-xl border border-slate-300 text-sm font-semibold text-slate-700"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingService}
                      className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#0B1F4D] text-white text-sm font-semibold hover:bg-[#163A8C] disabled:opacity-60"
                    >
                      <Save className="w-4 h-4 text-amber-300" />
                      <span>{savingService ? 'Saving...' : 'Save Service'}</span>
                    </button>
                  </div>
                </form>
              )}

              <div className="w-full max-w-full bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="w-full max-w-full overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                        <th className="py-3 px-4">Service Name</th>
                        <th className="py-3 px-4">Category</th>
                        <th className="py-3 px-4">Official Website Link</th>
                        <th className="py-3 px-4">State</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-sm">
                      {filteredServices.map((srv) => {
                        const cat = CATEGORY_META.find((c) => c.id === srv.category);
                        return (
                          <tr key={srv.id} className="hover:bg-slate-50/70">
                            <td className="py-3 px-4">
                              <div className="font-semibold text-slate-900">{srv.nameEn}</div>
                              <div className="text-xs text-slate-500">{srv.nameHi}</div>
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-700">
                              {cat?.nameEn || srv.category}
                            </td>
                            <td className="py-3 px-4 text-xs">
                              {srv.officialUrl ? (
                                <a
                                  href={sanitizeExternalUrl(srv.officialUrl)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[#163A8C] hover:underline max-w-[220px] truncate"
                                >
                                  <ExternalLink className="w-3 h-3 shrink-0" />
                                  <span className="truncate">{srv.officialUrl}</span>
                                </a>
                              ) : (
                                <span className="text-slate-400">Not linked</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-xs font-medium">
                              {srv.isActive ? 'Active' : 'Hidden'}
                              {srv.isFeatured ? ' · Featured' : ''}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setIsNewService(false);
                                    setEditingService(srv);
                                  }}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                  <span>Edit</span>
                                </button>
                                {confirmDeleteId === srv.id ? (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteService(srv.id)}
                                    className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold"
                                  >
                                    Confirm
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(srv.id)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 text-xs font-semibold text-red-700 hover:bg-red-50"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: NOTIFICATIONS & UPDATES */}
          {activeTab === 'notifications' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-bold text-slate-900">
                  Latest Notifications & Important Updates
                </h2>
                <button
                  type="button"
                  onClick={openNewNotification}
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#0B1F4D] text-white text-sm font-semibold hover:bg-[#163A8C] shrink-0"
                >
                  <Plus className="w-4 h-4 text-amber-300" />
                  <span>Add Notification</span>
                </button>
              </div>

              {editingNotification && (
                <form
                  onSubmit={handleSaveNotification}
                  className="bg-white border border-slate-300 rounded-2xl p-5 space-y-4"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Type
                      </label>
                      <select
                        value={editingNotification.kind}
                        onChange={(e) =>
                          setEditingNotification({
                            ...editingNotification,
                            kind: e.target.value as 'notification' | 'update',
                          })
                        }
                        className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                      >
                        <option value="notification">Latest Notification</option>
                        <option value="update">Important Update</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Official Link (Optional)
                      </label>
                      <input
                        type="url"
                        value={editingNotification.linkUrl}
                        onChange={(e) =>
                          setEditingNotification({
                            ...editingNotification,
                            linkUrl: e.target.value,
                          })
                        }
                        placeholder="https://..."
                        className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
                      />
                    </div>
                    <div className="flex items-end pb-2">
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editingNotification.isActive}
                          onChange={(e) =>
                            setEditingNotification({
                              ...editingNotification,
                              isActive: e.target.checked,
                            })
                          }
                        />
                        <span>Show on Home Page</span>
                      </label>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Title (English) *
                      </label>
                      <input
                        type="text"
                        required
                        value={editingNotification.titleEn}
                        onChange={(e) =>
                          setEditingNotification({
                            ...editingNotification,
                            titleEn: e.target.value,
                          })
                        }
                        className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Title (Hindi) *
                      </label>
                      <input
                        type="text"
                        required
                        value={editingNotification.titleHi}
                        onChange={(e) =>
                          setEditingNotification({
                            ...editingNotification,
                            titleHi: e.target.value,
                          })
                        }
                        className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Details (English)
                      </label>
                      <textarea
                        rows={2}
                        value={editingNotification.bodyEn}
                        onChange={(e) =>
                          setEditingNotification({
                            ...editingNotification,
                            bodyEn: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Details (Hindi)
                      </label>
                      <textarea
                        rows={2}
                        value={editingNotification.bodyHi}
                        onChange={(e) =>
                          setEditingNotification({
                            ...editingNotification,
                            bodyHi: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setEditingNotification(null)}
                      className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingNotification}
                      className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#0B1F4D] text-white text-sm font-semibold"
                    >
                      <Save className="w-4 h-4 text-amber-300" />
                      <span>{savingNotification ? 'Saving...' : 'Save Notification'}</span>
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-3">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-xs text-slate-500 mb-1">
                        <span>{n.kind === 'notification' ? 'Latest Notification' : 'Important Update'}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{n.isActive ? 'Visible' : 'Hidden'}</span>
                      </div>
                      <div className="font-semibold text-slate-900">{n.titleEn}</div>
                      <div className="text-xs text-slate-600 mt-0.5">{n.bodyEn}</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setIsNewNotification(false);
                          setEditingNotification(n);
                        }}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
                      >
                        Edit
                      </button>
                      {confirmDeleteId === n.id ? (
                        <button
                          type="button"
                          onClick={() => handleDeleteNotification(n.id)}
                          className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold"
                        >
                          Confirm
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(n.id)}
                          className="px-3 py-1.5 rounded-lg border border-red-200 text-xs font-semibold text-red-700"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: CUSTOMER RECORDS */}
          {activeTab === 'customers' && (
            <div className="w-full max-w-full bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-slate-900">Customer Records Directory</h2>
                <span className="text-xs font-mono-tabular text-slate-600">
                  {customerRecords.length} customers
                </span>
              </div>
              {customerRecords.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  Customer records will populate automatically as applications are submitted.
                </div>
              ) : (
                <div className="w-full max-w-full overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                        <th className="py-3 px-4">Customer Name</th>
                        <th className="py-3 px-4">Mobile Number</th>
                        <th className="py-3 px-4">District</th>
                        <th className="py-3 px-4">Latest Service</th>
                        <th className="py-3 px-4 text-right">Requests</th>
                        <th className="py-3 px-4 text-right">Contact</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-sm">
                      {customerRecords.map((cust) => (
                        <tr key={`${cust.mobileNumber}-${cust.fullName}`}>
                          <td className="py-3 px-4 font-semibold text-slate-900">
                            {cust.fullName}
                          </td>
                          <td className="py-3 px-4 font-mono-tabular text-slate-700">
                            {cust.mobileNumber}
                          </td>
                          <td className="py-3 px-4 text-slate-700">{cust.district}</td>
                          <td className="py-3 px-4 text-slate-700">{cust.latestService}</td>
                          <td className="py-3 px-4 text-right font-mono-tabular font-semibold">
                            {cust.count}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <a
                                href={buildWhatsAppUrl(
                                  cust.mobileNumber,
                                  `Hello ${cust.fullName}, this is Sanjay Dogra from Dogra Digital Services.`
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold"
                              >
                                WhatsApp
                              </a>
                              <a
                                href={buildTelUrl(cust.mobileNumber)}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold"
                              >
                                Call
                              </a>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: WEBSITE CONTENT & SOCIAL LINKS */}
          {activeTab === 'content' && (
            <form
              onSubmit={handleSaveSiteConfig}
              className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 space-y-5"
            >
              <h2 className="text-base font-bold text-[#0B1F4D]">
                Website Branding, Contact Details & Social Media Links
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Brand Name
                  </label>
                  <input
                    type="text"
                    value={configDraft.brandName}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, brandName: e.target.value })
                    }
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Powered By 1
                  </label>
                  <input
                    type="text"
                    value={configDraft.poweredByOne}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, poweredByOne: e.target.value })
                    }
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Powered By 2
                  </label>
                  <input
                    type="text"
                    value={configDraft.poweredByTwo}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, poweredByTwo: e.target.value })
                    }
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Owner Name
                  </label>
                  <input
                    type="text"
                    value={configDraft.ownerName}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, ownerName: e.target.value })
                    }
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    WhatsApp Number
                  </label>
                  <input
                    type="text"
                    value={configDraft.whatsappNumber}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, whatsappNumber: e.target.value })
                    }
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Call Phone Number
                  </label>
                  <input
                    type="text"
                    value={configDraft.phoneNumber}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, phoneNumber: e.target.value })
                    }
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Owner Email
                  </label>
                  <input
                    type="email"
                    value={configDraft.email}
                    onChange={(e) => setConfigDraft({ ...configDraft, email: e.target.value })}
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Hero Title (English)
                  </label>
                  <input
                    type="text"
                    value={configDraft.heroTitleEn}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, heroTitleEn: e.target.value })
                    }
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Hero Title (Hindi)
                  </label>
                  <input
                    type="text"
                    value={configDraft.heroTitleHi}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, heroTitleHi: e.target.value })
                    }
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Hero Subtitle (English)
                  </label>
                  <textarea
                    rows={2}
                    value={configDraft.heroSubtitleEn}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, heroSubtitleEn: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Hero Subtitle (Hindi)
                  </label>
                  <textarea
                    rows={2}
                    value={configDraft.heroSubtitleHi}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, heroSubtitleHi: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Office Address (English)
                  </label>
                  <input
                    type="text"
                    value={configDraft.officeAddressEn}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, officeAddressEn: e.target.value })
                    }
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Office Address (Hindi)
                  </label>
                  <input
                    type="text"
                    value={configDraft.officeAddressHi}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, officeAddressHi: e.target.value })
                    }
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Google Maps Location URL
                  </label>
                  <input
                    type="url"
                    value={configDraft.googleMapsUrl}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, googleMapsUrl: e.target.value })
                    }
                    placeholder="https://maps.google.com/..."
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Working Hours (English)
                  </label>
                  <input
                    type="text"
                    value={configDraft.officeHoursEn}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, officeHoursEn: e.target.value })
                    }
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Facebook URL
                  </label>
                  <input
                    type="url"
                    value={configDraft.facebookUrl}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, facebookUrl: e.target.value })
                    }
                    placeholder="https://facebook.com/..."
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Instagram URL
                  </label>
                  <input
                    type="url"
                    value={configDraft.instagramUrl}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, instagramUrl: e.target.value })
                    }
                    placeholder="https://instagram.com/..."
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    YouTube URL
                  </label>
                  <input
                    type="url"
                    value={configDraft.youtubeUrl}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, youtubeUrl: e.target.value })
                    }
                    placeholder="https://youtube.com/..."
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    WhatsApp Channel URL
                  </label>
                  <input
                    type="url"
                    value={configDraft.whatsappChannelUrl}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, whatsappChannelUrl: e.target.value })
                    }
                    placeholder="https://whatsapp.com/channel/..."
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Privacy Policy (English)
                  </label>
                  <textarea
                    rows={3}
                    value={configDraft.privacyPolicyEn}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, privacyPolicyEn: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Terms & Conditions (English)
                  </label>
                  <textarea
                    rows={3}
                    value={configDraft.termsEn}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, termsEn: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingConfig}
                  className="inline-flex items-center gap-2 px-6 py-3 min-h-[46px] rounded-xl bg-[#0B1F4D] text-white text-sm font-semibold hover:bg-[#163A8C] disabled:opacity-60"
                >
                  <Save className="w-4 h-4 text-amber-300" />
                  <span>{savingConfig ? 'Saving...' : 'Save Website Content'}</span>
                </button>
              </div>
            </form>
          )}

          {/* TAB 6: DATA BACKUP */}
          {activeTab === 'backup' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5 max-w-2xl">
              <div>
                <h2 className="text-lg font-bold text-[#0B1F4D]">Data Backup & Export</h2>
                <p className="text-sm text-slate-600 mt-1">
                  Download a full offline backup of all services, notifications, website settings, and customer enquiry records.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={() =>
                    downloadJsonBackup({
                      exportedAt: new Date().toISOString(),
                      siteConfig,
                      services,
                      notifications,
                      enquiries,
                    })
                  }
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[46px] rounded-xl bg-[#0B1F4D] text-white text-sm font-semibold hover:bg-[#163A8C]"
                >
                  <Download className="w-4 h-4 text-amber-300" />
                  <span>Export Full JSON Backup</span>
                </button>
                <button
                  type="button"
                  onClick={() => downloadEnquiriesCsv(enquiries)}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[46px] rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50"
                >
                  <FileText className="w-4 h-4 text-[#163A8C]" />
                  <span>Export Enquiries CSV</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
