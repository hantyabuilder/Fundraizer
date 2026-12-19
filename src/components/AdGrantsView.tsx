import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  Link2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Unplug,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  downloadCsv,
  formatCustomerIdDisplay,
  formatUsd,
  normalizeCustomerIdDigits,
} from '../lib/validation';
import {
  deleteAdGrantCampaign,
  linkAdGrantCampaignToProgram,
  saveCreatedAdGrantCampaign,
  saveSyncedAdGrantData,
  updateSyncedAdCampaignStatus,
} from '../services/fundraisingService';
import {
  createGoogleAdsSearchCampaign,
  disconnectGoogleAds,
  fetchGoogleAdsAuthStatus,
  fetchGoogleAdsAuthUrl,
  isTrustedOAuthOrigin,
  listAccessibleGoogleAdsCustomers,
  syncGoogleAdsAccount,
  updateGoogleAdsCampaignStatus,
  type GoogleAdsAuthStatus,
} from '../services/googleAdsService';
import type {
  AdGrantAccount,
  AdGrantCampaign,
  AdGrantCampaignStatus,
  Campaign,
} from '../types/fundraising';

interface AdGrantsViewProps {
  adAccounts: AdGrantAccount[];
  adCampaigns: AdGrantCampaign[];
  fundraisingCampaigns: Campaign[];
  onNotify: (msg: string) => void;
}

export function AdGrantsView({
  adAccounts,
  adCampaigns,
  fundraisingCampaigns,
  onNotify,
}: AdGrantsViewProps) {
  const { user } = useAuth();
  const [authStatus, setAuthStatus] = useState<GoogleAdsAuthStatus | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [accessibleIds, setAccessibleIds] = useState<string[]>([]);

  const primaryAccount = adAccounts[0];
  const [customerIdInput, setCustomerIdInput] = useState(
    primaryAccount?.customerId || ''
  );
  const [loginCustomerIdInput, setLoginCustomerIdInput] = useState(
    primaryAccount?.loginCustomerId || ''
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'semua' | AdGrantCampaignStatus>(
    'semua'
  );

  // Modals (explicit confirmation for live Google Ads mutations!)
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [linkTarget, setLinkTarget] = useState<AdGrantCampaign | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    destructive?: boolean;
    onConfirm: () => Promise<void>;
  } | null>(null);

  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const refreshStatus = useCallback(async () => {
    const status = await fetchGoogleAdsAuthStatus();
    setAuthStatus(status);
    if (status.connected) {
      setLoadingCustomers(true);
      try {
        const ids = await listAccessibleGoogleAdsCustomers();
        setAccessibleIds(ids);
        if (ids.length > 0) {
          setCustomerIdInput((prev) => prev || ids[0]);
        }
      } catch {
        // User may still manually enter a child customer ID with an MCC loginCustomerId
      } finally {
        setLoadingCustomers(false);
      }
    } else {
      setAccessibleIds([]);
    }
  }, []);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  useEffect(() => {
    if (primaryAccount && !customerIdInput) {
      setCustomerIdInput(primaryAccount.customerId);
      setLoginCustomerIdInput(primaryAccount.loginCustomerId);
    }
  }, [primaryAccount, customerIdInput]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (!popupRef.current || event.source !== popupRef.current) return;

      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setErrorMsg(null);
        void refreshStatus();
        onNotify('Akun Google Ads berhasil terhubung.');
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setErrorMsg(
          event.data.error || 'Otorisasi Google Ads gagal atau dibatalkan.'
        );
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [onNotify, refreshStatus, stopPolling]);

  const handleConnect = async () => {
    setErrorMsg(null);
    setConnecting(true);
    try {
      const url = await fetchGoogleAdsAuthUrl();
      const popup = window.open(url, 'google_ads_oauth', 'width=600,height=700');
      if (!popup) {
        setConnecting(false);
        setErrorMsg(
          'Pop-up diblokir browser. Izinkan pop-up untuk menghubungkan Google Ads.'
        );
        return;
      }
      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        await refreshStatus();
      }, 500);
    } catch (err) {
      setConnecting(false);
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memulai otorisasi Google Ads.'
      );
    }
  };

  const handleDisconnect = async () => {
    setConfirmAction({
      title: 'Putuskan Koneksi Google Ads',
      message:
        'Putuskan sesi OAuth Google Ads dari browser ini? Data kampanye yang sudah tersinkronisasi tetap tersimpan di workspace.',
      confirmLabel: 'Putuskan Koneksi',
      destructive: true,
      onConfirm: async () => {
        await disconnectGoogleAds();
        await refreshStatus();
        onNotify('Koneksi Google Ads telah diputuskan.');
      },
    });
  };

  const handleSync = async () => {
    if (!user) return;
    const cleanCustomerId = normalizeCustomerIdDigits(customerIdInput);
    const cleanLoginId = normalizeCustomerIdDigits(loginCustomerIdInput);
    if (cleanCustomerId.length !== 10) {
      setErrorMsg('Customer ID Google Ads harus terdiri dari 10 digit angka.');
      return;
    }
    setSyncing(true);
    setErrorMsg(null);
    try {
      const payload = await syncGoogleAdsAccount({
        customerId: cleanCustomerId,
        loginCustomerId: cleanLoginId || undefined,
      });
      await saveSyncedAdGrantData(
        user.uid,
        payload,
        adAccounts.find((a) => a.customerId === cleanCustomerId),
        adCampaigns
      );
      onNotify(
        `Berhasil menyinkronkan ${payload.campaigns.length} kampanye dari Google Ads (${formatCustomerIdDisplay(cleanCustomerId)}).`
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Sinkronisasi Google Ads gagal.';
      setErrorMsg(msg);
      if (msg.toLowerCase().includes('kedaluwarsa') || msg.includes('401')) {
        await refreshStatus();
      }
    } finally {
      setSyncing(false);
    }
  };

  const activeCampaigns = useMemo(
    () =>
      adCampaigns.filter(
        (c) =>
          !primaryAccount || c.customerId === primaryAccount.customerId
      ),
    [adCampaigns, primaryAccount]
  );

  const filteredCampaigns = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeCampaigns.filter((c) => {
      if (statusFilter !== 'semua' && c.status !== statusFilter) return false;
      if (
        q &&
        !c.name.toLowerCase().includes(q) &&
        !c.linkedCampaignTitle.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [activeCampaigns, search, statusFilter]);

  const compliance = useMemo(() => {
    const totalDailyBudget = activeCampaigns
      .filter((c) => c.status === 'ENABLED')
      .reduce((sum, c) => sum + c.dailyBudgetUsd, 0);
    const ctrVal = primaryAccount?.averageCtr ?? 0;
    const spendVal = primaryAccount?.totalSpendUsd ?? 0;
    const capVal = primaryAccount?.monthlyGrantCapUsd || 10000;
    const utilPct = Math.min(100, Math.round((spendVal / capVal) * 100));

    return {
      totalDailyBudget,
      ctrOk: !primaryAccount || ctrVal >= 5,
      dailyCapOk: totalDailyBudget <= 329,
      qualityOk: (primaryAccount?.lowQualityKeywords ?? 0) === 0,
      singleWordOk: (primaryAccount?.singleWordKeywords ?? 0) === 0,
      utilPct,
    };
  }, [activeCampaigns, primaryAccount]);

  const handleToggleStatus = (item: AdGrantCampaign) => {
    const nextStatus: 'ENABLED' | 'PAUSED' =
      item.status === 'ENABLED' ? 'PAUSED' : 'ENABLED';
    const actionLabel = nextStatus === 'ENABLED' ? 'Mengaktifkan' : 'Menjeda';

    setConfirmAction({
      title: `${nextStatus === 'ENABLED' ? 'Aktifkan' : 'Jeda'} Kampanye Google Ads`,
      message: `Anda akan ${actionLabel.toLowerCase()} kampanye "${item.name}" langsung di akun Google Ads (${formatCustomerIdDisplay(item.customerId)}). Lanjutkan?`,
      confirmLabel: nextStatus === 'ENABLED' ? 'Ya, Aktifkan' : 'Ya, Jeda',
      onConfirm: async () => {
        await updateGoogleAdsCampaignStatus({
          customerId: item.customerId,
          loginCustomerId: primaryAccount?.loginCustomerId || undefined,
          googleCampaignId: item.googleCampaignId,
          status: nextStatus,
        });
        await updateSyncedAdCampaignStatus(item, nextStatus);
        onNotify(
          `Status kampanye "${item.name}" diperbarui menjadi ${nextStatus === 'ENABLED' ? 'Aktif' : 'Dijeda'}.`
        );
      },
    });
  };

  const handleDeleteLocal = (item: AdGrantCampaign) => {
    setConfirmAction({
      title: 'Hapus Catatan Kampanye dari Workspace',
      message: `Hapus "${item.name}" dari tampilan sinkronisasi Fundraizer? (Tindakan ini tidak menghapus kampanye di akun Google Ads Anda.)`,
      confirmLabel: 'Ya, Hapus',
      destructive: true,
      onConfirm: async () => {
        await deleteAdGrantCampaign(item.id);
        onNotify('Catatan kampanye dihapus dari workspace.');
      },
    });
  };

  const handleExportCsv = () => {
    downloadCsv(
      'laporan-google-ad-grants.csv',
      [
        'Google Campaign ID',
        'Nama Kampanye Iklan',
        'Status',
        'Strategi Bidding',
        'Anggaran Harian (USD)',
        'Impresi (30h)',
        'Klik (30h)',
        'CTR (%)',
        'Belanja Grant (USD)',
        'Konversi',
        'Program Fundraizer Tertaut',
      ],
      filteredCampaigns.map((c) => [
        c.googleCampaignId,
        c.name,
        c.status,
        c.biddingStrategy,
        c.dailyBudgetUsd,
        c.impressions,
        c.clicks,
        c.ctr,
        c.spendUsd,
        c.conversions,
        c.linkedCampaignTitle || '-',
      ])
    );
  };

  const callbackUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/auth/callback`
      : '/auth/callback';

  return (
    <div className="space-y-6">
      {/* Connection & Sync Control Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-3 text-xs text-slate-500 mb-1">
              <span>Google Ad Grants for Nonprofits</span>
              <span aria-hidden="true">·</span>
              <span
                className={`font-medium ${
                  authStatus?.connected ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {authStatus?.connected
                  ? 'Terhubung ke Google Ads'
                  : 'Belum Terhubung ke Google Ads'}
              </span>
            </div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              {primaryAccount
                ? `${primaryAccount.accountName} (${formatCustomerIdDisplay(primaryAccount.customerId)})`
                : 'Integrasi & Kepatuhan Akun Google Ads Grant'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {authStatus?.connected ? (
              <>
                <button
                  type="button"
                  onClick={handleDisconnect}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
                >
                  <Unplug className="w-3.5 h-3.5" />
                  <span>Putuskan Koneksi</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(true)}
                  disabled={normalizeCustomerIdDigits(customerIdInput).length !== 10}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Buat Kampanye Ad Grants</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleConnect}
                disabled={connecting || !authStatus?.configured}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
              >
                <ExternalLink className="w-4 h-4" />
                <span>
                  {connecting ? 'Menghubungkan...' : 'Hubungkan Akun Google Ads'}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Setup guidance when server secrets are not configured yet */}
        {authStatus && !authStatus.configured && (
          <div className="mt-5 p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-2">
            <p className="font-semibold text-slate-900">
              Konfigurasi Kredensial Google Ads API Diperlukan di Server
            </p>
            <p className="leading-relaxed text-slate-600">
              Untuk menyambungkan akun Google Ads Grant yayasan secara langsung, tambahkan variabel berikut pada{' '}
              <span className="font-medium text-slate-900">Settings &gt; Secrets</span>{' '}
              dan daftarkan Redirect URI di Google Cloud Console:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              <div className="bg-white border border-slate-200 rounded-md p-3">
                <p className="font-medium text-slate-800 mb-1">
                  Secrets yang belum terisi:
                </p>
                <p className="font-mono text-[11px] text-amber-700">
                  {authStatus.missingEnv.join(', ')}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-md p-3">
                <p className="font-medium text-slate-800 mb-1">
                  Authorized Redirect URI (OAuth):
                </p>
                <p className="font-mono text-[11px] text-slate-700 break-all">
                  {callbackUrl}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Customer ID selector & Sync bar when connected */}
        {authStatus?.connected && (
          <div className="mt-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-5">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Customer ID Google Ads (10 digit)
              </label>
              <div className="flex gap-2">
                {accessibleIds.length > 0 ? (
                  <select
                    value={customerIdInput}
                    onChange={(e) => setCustomerIdInput(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  >
                    {accessibleIds.map((id) => (
                      <option key={id} value={id}>
                        {formatCustomerIdDisplay(id)}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={customerIdInput}
                    onChange={(e) => setCustomerIdInput(e.target.value)}
                    placeholder={
                      loadingCustomers
                        ? 'Memuat daftar akun...'
                        : '123-456-7890'
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                )}
              </div>
            </div>

            <div className="md:col-span-4">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                MCC Login Customer ID (opsional)
              </label>
              <input
                type="text"
                value={loginCustomerIdInput}
                onChange={(e) => setLoginCustomerIdInput(e.target.value)}
                placeholder="Kosongkan jika akses langsung"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>

            <div className="md:col-span-3">
              <button
                type="button"
                onClick={handleSync}
                disabled={syncing}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                <RefreshCw
                  className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`}
                />
                <span>{syncing ? 'Menyinkronkan...' : 'Sinkronkan 30 Hari'}</span>
              </button>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {errorMsg}
          </div>
        )}
      </div>

      {/* 4-Column Ad Grants KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">
            Utilisasi Grant (30 Hari)
          </p>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-2">
            {formatUsd(primaryAccount?.totalSpendUsd ?? 0)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 font-mono tabular-nums">
            {compliance.utilPct}% dari plafon $10,000/bln
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">
            CTR Rata-rata Akun
          </p>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-2">
            {(primaryAccount?.averageCtr ?? 0).toFixed(2)}%
          </p>
          <p
            className={`text-xs font-medium mt-1.5 ${
              compliance.ctrOk ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {primaryAccount
              ? compliance.ctrOk
                ? 'Memenuhi syarat minimum 5%'
                : 'Di bawah batas wajib 5%'
              : 'Menunggu sinkronisasi'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">
            Klik & Impresi Iklan
          </p>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-2">
            {(primaryAccount?.totalClicks ?? 0).toLocaleString('id-ID')}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 font-mono tabular-nums">
            {(primaryAccount?.totalImpressions ?? 0).toLocaleString('id-ID')}{' '}
            impresi tertayang
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">
            Konversi Terlacak
          </p>
          <p className="font-mono text-2xl font-semibold text-teal-700 tabular-nums mt-2">
            {(primaryAccount?.totalConversions ?? 0).toLocaleString('id-ID')}
          </p>
          <p className="text-xs text-slate-500 mt-1.5">
            {activeCampaigns.filter((c) => c.linkedCampaignId).length} kampanye
            tertaut ke program
          </p>
        </div>
      </div>

      {/* Policy Compliance Audit */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Audit Kepatuhan Kebijakan Google Ad Grants
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Pemantauan otomatis indikator utama agar status hibah iklan nonprofit tetap aktif
            </p>
          </div>
          {primaryAccount?.lastSyncedAt && (
            <span className="font-mono text-xs text-slate-500">
              Sinkron terakhir:{' '}
              {new Date(primaryAccount.lastSyncedAt).toLocaleString('id-ID')}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="border border-slate-200 rounded-lg p-4">
            <div className="flex items-center gap-2 text-xs font-medium mb-1">
              {compliance.ctrOk ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" />
              )}
              <span className="text-slate-900">CTR Minimum 5%</span>
            </div>
            <p className="text-xs text-slate-600">
              Akun harus menjaga CTR &ge; 5% selama 2 bulan berturut-turut.
            </p>
          </div>

          <div className="border border-slate-200 rounded-lg p-4">
            <div className="flex items-center gap-2 text-xs font-medium mb-1">
              {compliance.dailyCapOk ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
              )}
              <span className="text-slate-900">Batas Harian $329/hari</span>
            </div>
            <p className="text-xs text-slate-600 font-mono tabular-nums">
              Aktif saat ini: {formatUsd(compliance.totalDailyBudget)}/hari
            </p>
          </div>

          <div className="border border-slate-200 rounded-lg p-4">
            <div className="flex items-center gap-2 text-xs font-medium mb-1">
              {compliance.qualityOk ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
              )}
              <span className="text-slate-900">Skor Kualitas &ge; 3</span>
            </div>
            <p className="text-xs text-slate-600 font-mono tabular-nums">
              {primaryAccount?.lowQualityKeywords ?? 0} kata kunci berskor 1-2
            </p>
          </div>

          <div className="border border-slate-200 rounded-lg p-4">
            <div className="flex items-center gap-2 text-xs font-medium mb-1">
              {compliance.singleWordOk ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
              )}
              <span className="text-slate-900">Kata Kunci Multi-Kata</span>
            </div>
            <p className="text-xs text-slate-600 font-mono tabular-nums">
              {primaryAccount?.singleWordKeywords ?? 0} kata kunci tunggal aktif
            </p>
          </div>
        </div>
      </div>

      {/* Synced Campaigns Table */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari kampanye iklan atau program..."
                className="pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg w-64 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { key: 'semua', label: 'Semua' },
                  { key: 'ENABLED', label: 'Aktif' },
                  { key: 'PAUSED', label: 'Dijeda' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    statusFilter === tab.key
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredCampaigns.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Ekspor CSV</span>
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {filteredCampaigns.length === 0 ? (
            <div className="p-12 text-center">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Belum ada kampanye Google Ads tersinkronisasi
              </h3>
              <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                Hubungkan akun Google Ads Grant yayasan lalu klik Sinkronkan 30 Hari untuk menarik daftar kampanye iklan dan menautkannya ke program fundraising Anda.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-3 px-6">Kampanye Google Ads</th>
                    <th className="py-3 px-4">Program Tertaut</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Budget/Hari</th>
                    <th className="py-3 px-4 text-right">Klik</th>
                    <th className="py-3 px-4 text-right">CTR</th>
                    <th className="py-3 px-4 text-right">Belanja</th>
                    <th className="py-3 px-4 text-right">Konversi</th>
                    <th className="py-3 px-6 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredCampaigns.map((camp) => (
                    <tr key={camp.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-6">
                        <p className="font-medium text-slate-900">{camp.name}</p>
                        <p className="font-mono text-[11px] text-slate-500">
                          ID {camp.googleCampaignId} · {camp.biddingStrategy}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => setLinkTarget(camp)}
                          className="inline-flex items-center gap-1.5 text-xs text-teal-700 hover:text-teal-800 font-medium cursor-pointer"
                        >
                          <Link2 className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate max-w-[180px]">
                            {camp.linkedCampaignTitle || 'Tautkan Program'}
                          </span>
                        </button>
                      </td>
                      <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                        {camp.status === 'ENABLED' ? (
                          <span className="text-emerald-700">Aktif</span>
                        ) : (
                          <span className="text-amber-700">Dijeda</span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-700 text-right tabular-nums whitespace-nowrap">
                        {formatUsd(camp.dailyBudgetUsd)}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-700 text-right tabular-nums whitespace-nowrap">
                        {camp.clicks.toLocaleString('id-ID')}
                      </td>
                      <td
                        className={`py-3 px-4 font-mono text-xs font-medium text-right tabular-nums whitespace-nowrap ${
                          camp.ctr >= 5 ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {camp.ctr.toFixed(2)}%
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-900 text-right tabular-nums whitespace-nowrap">
                        {formatUsd(camp.spendUsd)}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-teal-700 text-right tabular-nums whitespace-nowrap">
                        {camp.conversions}
                      </td>
                      <td className="py-3 px-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {authStatus?.connected && (
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(camp)}
                              title={
                                camp.status === 'ENABLED'
                                  ? 'Jeda kampanye di Google Ads'
                                  : 'Aktifkan kampanye di Google Ads'
                              }
                              className="p-1.5 text-slate-600 hover:text-teal-700 hover:bg-teal-50 rounded-md transition-colors cursor-pointer"
                            >
                              {camp.status === 'ENABLED' ? (
                                <Pause className="w-4 h-4" />
                              ) : (
                                <Play className="w-4 h-4" />
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteLocal(camp)}
                            title="Hapus dari daftar workspace"
                            className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Create Campaign in Google Ads Modal */}
      {createModalOpen && user && (
        <CreateAdGrantCampaignModal
          customerId={normalizeCustomerIdDigits(customerIdInput)}
          loginCustomerId={normalizeCustomerIdDigits(loginCustomerIdInput)}
          fundraisingCampaigns={fundraisingCampaigns}
          onClose={() => setCreateModalOpen(false)}
          onCreated={async (created) => {
            await saveCreatedAdGrantCampaign(user.uid, created);
            onNotify(
              `Kampanye Search "${created.name}" dibuat di Google Ads (status awal: Dijeda).`
            );
          }}
        />
      )}

      {/* Link to Fundraizer Program Modal */}
      {linkTarget && (
        <LinkProgramModal
          adCampaign={linkTarget}
          fundraisingCampaigns={fundraisingCampaigns}
          onClose={() => setLinkTarget(null)}
          onSave={async (program, landingUrl) => {
            await linkAdGrantCampaignToProgram(linkTarget, program, landingUrl);
            onNotify('Tautan program fundraising berhasil disimpan.');
          }}
        />
      )}

      {/* Confirmation Dialog for Live Mutations */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900">
                {confirmAction.title}
              </h3>
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6">
              <p className="text-sm text-slate-600 leading-relaxed mb-6">
                {confirmAction.message}
              </p>
              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setConfirmAction(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await confirmAction.onConfirm();
                    } catch (err) {
                      setErrorMsg(
                        err instanceof Error
                          ? err.message
                          : 'Gagal memproses perubahan di Google Ads.'
                      );
                    } finally {
                      setConfirmAction(null);
                    }
                  }}
                  className={`px-4 py-2 text-sm font-medium text-white rounded-lg cursor-pointer ${
                    confirmAction.destructive
                      ? 'bg-red-600 hover:bg-red-700'
                      : 'bg-teal-700 hover:bg-teal-800'
                  }`}
                >
                  {confirmAction.confirmLabel}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CreateAdGrantCampaignModal({
  customerId,
  loginCustomerId,
  fundraisingCampaigns,
  onClose,
  onCreated,
}: {
  customerId: string;
  loginCustomerId: string;
  fundraisingCampaigns: Campaign[];
  onClose: () => void;
  onCreated: (data: {
    customerId: string;
    googleCampaignId: string;
    name: string;
    dailyBudgetUsd: number;
    linkedCampaign: Campaign | null;
    landingUrl: string;
  }) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [dailyBudgetUsd, setDailyBudgetUsd] = useState('32');
  const [linkedId, setLinkedId] = useState(fundraisingCampaigns[0]?.id || '');
  const [landingUrl, setLandingUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const budget = Number(dailyBudgetUsd);
      const { googleCampaignId } = await createGoogleAdsSearchCampaign({
        customerId,
        loginCustomerId: loginCustomerId || undefined,
        name,
        dailyBudgetUsd: budget,
      });
      const linked =
        fundraisingCampaigns.find((c) => c.id === linkedId) || null;
      await onCreated({
        customerId,
        googleCampaignId,
        name,
        dailyBudgetUsd: budget,
        linkedCampaign: linked,
        landingUrl,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal membuat kampanye di Google Ads.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Buat Kampanye Search Ad Grants
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3">
            Kampanye akan dibuat langsung di akun Google Ads ({formatCustomerIdDisplay(customerId)}) sebagai Search Network dengan strategi bidding <span className="font-medium">Maximize Conversions</span> dan status awal <span className="font-medium">Dijeda</span> agar grup iklan &amp; kata kunci dapat disiapkan terlebih dahulu.
          </p>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Nama Kampanye Iklan
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: AdGrant - Beasiswa Pelosok Nusantara"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Anggaran Harian (USD, maks $329)
              </label>
              <input
                type="number"
                required
                min={1}
                max={329}
                step="0.5"
                value={dailyBudgetUsd}
                onChange={(e) => setDailyBudgetUsd(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Tautkan ke Program Fundraizer
              </label>
              <select
                value={linkedId}
                onChange={(e) => setLinkedId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              >
                <option value="">Tidak ditautkan</option>
                {fundraisingCampaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              URL Halaman Tujuan Donasi (opsional)
            </label>
            <input
              type="url"
              maxLength={500}
              value={landingUrl}
              onChange={(e) => setLandingUrl(e.target.value)}
              placeholder="https://yayasananda.org/program/beasiswa"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">
              {error}
            </p>
          )}

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {submitting ? 'Membuat di Google Ads...' : 'Buat Kampanye'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function LinkProgramModal({
  adCampaign,
  fundraisingCampaigns,
  onClose,
  onSave,
}: {
  adCampaign: AdGrantCampaign;
  fundraisingCampaigns: Campaign[];
  onClose: () => void;
  onSave: (program: Campaign | null, landingUrl: string) => Promise<void>;
}) {
  const [linkedId, setLinkedId] = useState(adCampaign.linkedCampaignId);
  const [landingUrl, setLandingUrl] = useState(adCampaign.landingUrl);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const program =
        fundraisingCampaigns.find((c) => c.id === linkedId) || null;
      await onSave(program, landingUrl);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Tautkan ke Program Fundraising
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <p className="text-xs text-slate-500">Kampanye Iklan</p>
            <p className="text-sm font-semibold text-slate-900 mt-0.5">
              {adCampaign.name}
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Program Fundraising Fundraizer
            </label>
            <select
              value={linkedId}
              onChange={(e) => setLinkedId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            >
              <option value="">Tidak ditautkan</option>
              {fundraisingCampaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Landing Page Kampanye
            </label>
            <input
              type="url"
              maxLength={500}
              value={landingUrl}
              onChange={(e) => setLandingUrl(e.target.value)}
              placeholder="https://yayasananda.org/donasi"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {saving ? 'Menyimpan...' : 'Simpan Tautan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
