export type NavTab =
  | 'overview'
  | 'campaigns'
  | 'donors'
  | 'donations'
  | 'disbursements'
  | 'adgrants'
  | 'settings';

export type CampaignCategory =
  | 'Pendidikan'
  | 'Kesehatan'
  | 'Air Bersih'
  | 'Kemanusiaan'
  | 'Pemberdayaan';

export type CampaignStatus = 'draf' | 'aktif' | 'selesai';

export type DonorSegment = 'Individu' | 'Korporasi' | 'Komunitas';

export type PaymentMethod =
  | 'Transfer Bank'
  | 'QRIS'
  | 'Virtual Account'
  | 'Tunai';

export type DonationStatus = 'menunggu' | 'terverifikasi' | 'dibatalkan';

export type ProgramCategory =
  | 'Beasiswa & Pendidikan'
  | 'Layanan Kesehatan'
  | 'Infrastruktur Air'
  | 'Bantuan Pangan'
  | 'Operasional Program';

export type DisbursementStatus = 'diajukan' | 'disetujui' | 'tersalurkan';

export interface UserProfile {
  id: string;
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  role: 'admin' | 'staff';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Campaign {
  id: string;
  ownerId: string;
  title: string;
  category: CampaignCategory;
  description: string;
  targetAmount: number;
  collectedAmount: number;
  disbursedAmount: number;
  donorCount: number;
  status: CampaignStatus;
  deadline: string;
  imageUrl: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Donor {
  id: string;
  ownerId: string;
  name: string;
  email: string;
  phone: string;
  segment: DonorSegment;
  address: string;
  totalDonated: number;
  donationCount: number;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Donation {
  id: string;
  ownerId: string;
  receiptCode: string;
  campaignId: string;
  campaignTitle: string;
  donorId: string;
  donorName: string;
  amount: number;
  paymentMethod: PaymentMethod;
  donationDate: string;
  status: DonationStatus;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Disbursement {
  id: string;
  ownerId: string;
  referenceCode: string;
  campaignId: string;
  campaignTitle: string;
  recipient: string;
  programCategory: ProgramCategory;
  amount: number;
  disbursedDate: string;
  status: DisbursementStatus;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WorkspaceSetting {
  id: string;
  ownerId: string;
  foundationName: string;
  legalNumber: string;
  officeAddress: string;
  bankAccount: string;
  sampleSeeded: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AdGrantCampaignStatus = 'ENABLED' | 'PAUSED' | 'REMOVED';

export interface AdGrantAccount {
  id: string;
  ownerId: string;
  customerId: string;
  loginCustomerId: string;
  accountName: string;
  currencyCode: string;
  monthlyGrantCapUsd: number;
  lastSyncedAt: string;
  totalImpressions: number;
  totalClicks: number;
  averageCtr: number;
  totalSpendUsd: number;
  totalConversions: number;
  lowQualityKeywords: number;
  singleWordKeywords: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdGrantCampaign {
  id: string;
  ownerId: string;
  customerId: string;
  googleCampaignId: string;
  name: string;
  status: AdGrantCampaignStatus;
  biddingStrategy: string;
  dailyBudgetUsd: number;
  impressions: number;
  clicks: number;
  ctr: number;
  spendUsd: number;
  conversions: number;
  linkedCampaignId: string;
  linkedCampaignTitle: string;
  landingUrl: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}
