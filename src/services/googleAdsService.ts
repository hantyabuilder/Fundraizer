import type { AdGrantAccount, AdGrantCampaignStatus } from '../types/fundraising';

export interface GoogleAdsAuthStatus {
  connected: boolean;
  configured: boolean;
  missingEnv: string[];
}

export interface GoogleAdsSyncPayload {
  account: Omit<AdGrantAccount, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>;
  campaigns: Array<{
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
  }>;
}

export function isTrustedOAuthOrigin(origin: string): boolean {
  return origin === window.location.origin;
}

export async function fetchGoogleAdsAuthStatus(): Promise<GoogleAdsAuthStatus> {
  const res = await fetch('/api/google-ads/auth/status', {
    credentials: 'include',
  });
  if (!res.ok) {
    return { connected: false, configured: false, missingEnv: [] };
  }
  return (await res.json()) as GoogleAdsAuthStatus;
}

export async function fetchGoogleAdsAuthUrl(): Promise<string> {
  const res = await fetch('/api/google-ads/auth/url', {
    credentials: 'include',
  });
  const data = (await res.json()) as { url?: string; error?: string };
  if (!res.ok || !data.url) {
    throw new Error(data.error || 'Gagal mendapatkan tautan otorisasi Google Ads.');
  }
  return data.url;
}

export async function disconnectGoogleAds(): Promise<void> {
  const res = await fetch('/api/google-ads/auth/logout', {
    method: 'POST',
    credentials: 'include',
  });
  if (!res.ok) {
    throw new Error('Gagal memutuskan koneksi Google Ads.');
  }
}

export async function listAccessibleGoogleAdsCustomers(): Promise<string[]> {
  const res = await fetch('/api/google-ads/customers', {
    credentials: 'include',
  });
  const data = (await res.json()) as { customerIds?: string[]; error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Gagal memuat daftar Customer ID Google Ads.');
  }
  return data.customerIds || [];
}

export async function syncGoogleAdsAccount(params: {
  customerId: string;
  loginCustomerId?: string;
}): Promise<GoogleAdsSyncPayload> {
  const res = await fetch('/api/google-ads/sync', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = (await res.json()) as GoogleAdsSyncPayload & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Gagal menyinkronkan data dari Google Ads.');
  }
  return data;
}

export async function updateGoogleAdsCampaignStatus(params: {
  customerId: string;
  loginCustomerId?: string;
  googleCampaignId: string;
  status: 'ENABLED' | 'PAUSED';
}): Promise<void> {
  const res = await fetch('/api/google-ads/campaigns/status', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = (await res.json()) as { ok?: boolean; error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Gagal mengubah status kampanye di Google Ads.');
  }
}

export async function createGoogleAdsSearchCampaign(params: {
  customerId: string;
  loginCustomerId?: string;
  name: string;
  dailyBudgetUsd: number;
}): Promise<{ googleCampaignId: string }> {
  const res = await fetch('/api/google-ads/campaigns/create', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = (await res.json()) as { googleCampaignId?: string; error?: string };
  if (!res.ok || !data.googleCampaignId) {
    throw new Error(data.error || 'Gagal membuat kampanye di Google Ads.');
  }
  return { googleCampaignId: data.googleCampaignId };
}
