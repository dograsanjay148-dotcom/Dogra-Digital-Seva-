import { CustomerEnquiry, NotificationItem, ServiceItem, SiteConfig } from '../types';

export function sanitizeExternalUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function normalizeWhatsAppDigits(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length === 10) {
    return `91${digits}`;
  }
  return digits || '917051784483';
}

export function buildServiceApplicationWhatsAppMessage(params: {
  trackingCode: string;
  customerName: string;
  mobileNumber: string;
  serviceName: string;
  district: string;
  applicationNumber?: string;
  address?: string;
  message?: string;
  attachmentName?: string;
}): string {
  const lines = [
    'Hello Dogra Students Helping Cyber Cafe,',
    'I want to apply for your service.',
    '',
    `Tracking ID: ${params.trackingCode}`,
    `Customer Name: ${params.customerName}`,
    `Mobile Number: ${params.mobileNumber}`,
    `Selected Service: ${params.serviceName}`,
    `District: ${params.district}`,
  ];

  if (params.applicationNumber?.trim()) {
    lines.push(`Application Number: ${params.applicationNumber.trim()}`);
  }
  if (params.address?.trim()) {
    lines.push(`Address: ${params.address.trim()}`);
  }
  if (params.attachmentName?.trim()) {
    lines.push(`Document Selected: ${params.attachmentName.trim()} (will share file here if needed)`);
  }
  lines.push(`Message: ${params.message?.trim() || 'Please assist with this application.'}`);
  lines.push('');
  lines.push('Please contact me regarding this service.');

  return lines.join('\n');
}

export function buildWhatsAppUrl(phoneNumber: string, text: string): string {
  const digits = normalizeWhatsAppDigits(phoneNumber);
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export function buildTelUrl(phoneNumber: string): string {
  const digits = phoneNumber.replace(/[^\d+]/g, '');
  return `tel:${digits || '+917051784483'}`;
}

export function generateTrackingCode(): string {
  const now = new Date();
  const y = now.getFullYear().toString().slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `DDS-${y}${m}${d}-${rand}`;
}

export function triggerExternalLink(url: string): void {
  const safeUrl = sanitizeExternalUrl(url);
  if (!safeUrl) return;
  const anchor = document.createElement('a');
  anchor.href = safeUrl;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

export function formatTimestamp(value: unknown): string {
  if (!value) return '—';
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    const dt = (value as { toDate: () => Date }).toDate();
    return dt.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  if (typeof value === 'string') {
    const dt = new Date(value);
    if (!Number.isNaN(dt.getTime())) {
      return dt.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
  }
  return '—';
}

export function downloadJsonBackup(payload: {
  exportedAt: string;
  siteConfig: SiteConfig;
  services: ServiceItem[];
  notifications: NotificationItem[];
  enquiries: CustomerEnquiry[];
}): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `dogra-digital-services-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadEnquiriesCsv(enquiries: CustomerEnquiry[]): void {
  const headers = [
    'Tracking Code',
    'Customer Name',
    'Mobile Number',
    'Service',
    'Application Number',
    'District',
    'Address',
    'Message',
    'Attachment',
    'Status',
    'Admin Notes',
    'Submitted At',
  ];
  const escapeCsv = (val: string) => `"${(val || '').replace(/"/g, '""')}"`;
  const rows = enquiries.map((item) =>
    [
      item.trackingCode,
      item.fullName,
      item.mobileNumber,
      item.serviceName,
      item.applicationNumber,
      item.district,
      item.address,
      item.message,
      item.attachmentName,
      item.status,
      item.adminNotes,
      formatTimestamp(item.createdAt),
    ]
      .map(escapeCsv)
      .join(',')
  );
  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `dogra-customer-enquiries-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
