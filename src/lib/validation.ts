import type {
  CampaignCategory,
  CampaignStatus,
  DisbursementStatus,
  DonationStatus,
  DonorSegment,
  PaymentMethod,
  ProgramCategory,
} from '../types/fundraising';

// Synchronized verbatim with firebase-blueprint.json & firestore.rules
export const SCHEMA_LIMITS = {
  ID_REGEX: /^[a-zA-Z0-9_-]+$/,
  DATE_REGEX: /^\d{4}-\d{2}-\d{2}$/,
  CODE_REGEX: /^[A-Z0-9-]+$/,
  CAMPAIGN_TITLE_MIN: 3,
  CAMPAIGN_TITLE_MAX: 140,
  CAMPAIGN_DESC_MAX: 1500,
  IMAGE_URL_MAX: 500,
  DONOR_NAME_MIN: 2,
  DONOR_NAME_MAX: 120,
  EMAIL_MAX: 200,
  PHONE_MAX: 32,
  ADDRESS_MAX: 300,
  NOTES_MAX: 500,
  RECIPIENT_MIN: 2,
  RECIPIENT_MAX: 140,
  CODE_MAX: 40,
  FOUNDATION_NAME_MIN: 2,
  FOUNDATION_NAME_MAX: 140,
  LEGAL_NUMBER_MAX: 100,
  BANK_ACCOUNT_MAX: 160,
  MAX_AMOUNT: 100_000_000_000,
  MAX_TARGET: 1_000_000_000_000,
} as const;

export const CAMPAIGN_CATEGORIES: CampaignCategory[] = [
  'Pendidikan',
  'Kesehatan',
  'Air Bersih',
  'Kemanusiaan',
  'Pemberdayaan',
];

export const CAMPAIGN_STATUSES: CampaignStatus[] = ['aktif', 'draf', 'selesai'];

export const DONOR_SEGMENTS: DonorSegment[] = [
  'Individu',
  'Korporasi',
  'Komunitas',
];

export const PAYMENT_METHODS: PaymentMethod[] = [
  'Transfer Bank',
  'QRIS',
  'Virtual Account',
  'Tunai',
];

export const DONATION_STATUSES: DonationStatus[] = [
  'terverifikasi',
  'menunggu',
  'dibatalkan',
];

export const PROGRAM_CATEGORIES: ProgramCategory[] = [
  'Beasiswa & Pendidikan',
  'Layanan Kesehatan',
  'Infrastruktur Air',
  'Bantuan Pangan',
  'Operasional Program',
];

export const DISBURSEMENT_STATUSES: DisbursementStatus[] = [
  'diajukan',
  'disetujui',
  'tersalurkan',
];

export function clampString(val: string, max: number): string {
  return val.trim().slice(0, max);
}

export function sanitizePositiveNumber(val: number, max: number): number {
  if (!Number.isFinite(val) || val <= 0) {
    throw new Error('Nominal harus lebih besar dari Rp 0.');
  }
  return Math.min(Math.round(val), max);
}

export function assertValidDateStr(dateStr: string, label = 'Tanggal'): string {
  const trimmed = dateStr.trim();
  if (!SCHEMA_LIMITS.DATE_REGEX.test(trimmed)) {
    throw new Error(`${label} harus berformat YYYY-MM-DD.`);
  }
  return trimmed;
}

export function generateCode(prefix: string): string {
  const now = new Date();
  const y = String(now.getFullYear()).slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase().replace(/[^A-Z0-9]/g, 'X');
  return `${prefix}-${y}${m}${d}-${rand}`.slice(0, SCHEMA_LIMITS.CODE_MAX);
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatCompactRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (safe >= 1_000_000_000) {
    return `Rp ${(safe / 1_000_000_000).toFixed(2).replace('.', ',')} M`;
  }
  if (safe >= 1_000_000) {
    return `Rp ${(safe / 1_000_000).toFixed(1).replace('.', ',')} Jt`;
  }
  return formatRupiah(safe);
}

export function formatDateID(isoDate: string): string {
  if (!isoDate) return '-';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: (string | number)[][]
): void {
  const escapeCell = (cell: string | number) => {
    const str = String(cell ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvLines = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(',')),
  ];
  const blob = new Blob([csvLines.join('\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function formatUsd(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function normalizeCustomerIdDigits(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 10);
}

export function formatCustomerIdDisplay(digits: string): string {
  const clean = normalizeCustomerIdDigits(digits);
  if (clean.length !== 10) return clean;
  return `${clean.slice(0, 3)}-${clean.slice(3, 6)}-${clean.slice(6, 10)}`;
}
