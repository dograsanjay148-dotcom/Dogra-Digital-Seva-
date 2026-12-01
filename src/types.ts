export type Language = 'en' | 'hi';

export type ServiceCategory =
  | 'govt_jobs'
  | 'education'
  | 'certificates'
  | 'digital_govt'
  | 'farmer'
  | 'other';

export type ApplicationStatus =
  | 'New'
  | 'Pending'
  | 'Processing'
  | 'Completed'
  | 'Rejected';

export interface ServiceItem {
  id: string;
  category: ServiceCategory;
  nameEn: string;
  nameHi: string;
  descriptionEn: string;
  descriptionHi: string;
  eligibilityEn: string;
  eligibilityHi: string;
  requiredDocumentsEn: string;
  requiredDocumentsHi: string;
  applicationProcessEn: string;
  applicationProcessHi: string;
  importantInstructionsEn: string;
  importantInstructionsHi: string;
  officialUrl: string;
  isActive: boolean;
  isFeatured: boolean;
  sortOrder: number;
  updatedAt?: unknown;
}

export interface NotificationItem {
  id: string;
  titleEn: string;
  titleHi: string;
  bodyEn: string;
  bodyHi: string;
  kind: 'notification' | 'update';
  linkUrl: string;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SiteConfig {
  brandName: string;
  poweredByOne: string;
  poweredByTwo: string;
  ownerName: string;
  whatsappNumber: string;
  phoneNumber: string;
  email: string;
  heroTitleEn: string;
  heroTitleHi: string;
  heroSubtitleEn: string;
  heroSubtitleHi: string;
  officeAddressEn: string;
  officeAddressHi: string;
  officeHoursEn: string;
  officeHoursHi: string;
  googleMapsUrl: string;
  facebookUrl: string;
  instagramUrl: string;
  youtubeUrl: string;
  whatsappChannelUrl: string;
  privacyPolicyEn: string;
  privacyPolicyHi: string;
  termsEn: string;
  termsHi: string;
  updatedAt?: unknown;
}

export interface CustomerEnquiry {
  id: string;
  trackingCode: string;
  fullName: string;
  mobileNumber: string;
  serviceId: string;
  serviceName: string;
  applicationNumber: string;
  district: string;
  address: string;
  message: string;
  attachmentName: string;
  attachmentType: string;
  attachmentDataUrl: string;
  status: ApplicationStatus;
  adminNotes: string;
  customerUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EnquiryStatusRecord {
  trackingCode: string;
  serviceName: string;
  district: string;
  status: ApplicationStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LocalEnquiryHistoryItem {
  trackingCode: string;
  fullName: string;
  mobileNumber: string;
  serviceName: string;
  district: string;
  status: ApplicationStatus;
  submittedAtIso: string;
}
