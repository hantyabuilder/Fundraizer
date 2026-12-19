import { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Building2,
  HandCoins,
  HeartHandshake,
  LayoutDashboard,
  Megaphone,
  Menu,
  Plus,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { AdGrantsView } from './components/AdGrantsView';
import { CampaignsView } from './components/CampaignsView';
import { DisbursementsView } from './components/DisbursementsView';
import { DonationsView } from './components/DonationsView';
import { DonorsView } from './components/DonorsView';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  CampaignModal,
  ConfirmDeleteModal,
  DisbursementModal,
  DonationModal,
  DonorDetailModal,
  DonorModal,
  ReceiptModal,
} from './components/Modals';
import { OverviewView } from './components/OverviewView';
import { SettingsView } from './components/SettingsView';
import { SignInScreen } from './components/SignInScreen';
import { AuthProvider, useAuth } from './context/AuthContext';
import {
  createCampaign,
  createDisbursement,
  createDonor,
  deleteCampaign,
  deleteDisbursement,
  deleteDonation,
  deleteDonor,
  recordDonation,
  seedSampleFoundationData,
  subscribeWorkspaceData,
  updateCampaign,
  updateDisbursementStatus,
  updateDonationStatus,
  updateDonor,
} from './services/fundraisingService';
import type {
  AdGrantAccount,
  AdGrantCampaign,
  Campaign,
  Disbursement,
  Donation,
  Donor,
  NavTab,
  WorkspaceSetting,
} from './types/fundraising';

const NAV_ITEMS: { id: NavTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Ringkasan', icon: LayoutDashboard },
  { id: 'campaigns', label: 'Kampanye', icon: HeartHandshake },
  { id: 'donors', label: 'Donatur', icon: Users },
  { id: 'donations', label: 'Transaksi Donasi', icon: HandCoins },
  { id: 'disbursements', label: 'Penyaluran Dana', icon: ArrowLeftRight },
  { id: 'adgrants', label: 'Google Ad Grants', icon: Megaphone },
  { id: 'settings', label: 'Pengaturan', icon: Settings },
];

function WorkspaceShell() {
  const { user, userProfile, isAdmin, authReady } = useAuth();
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [donors, setDonors] = useState<Donor[]>([]);
  const [donations, setDonations] = useState<Donation[]>([]);
  const [disbursements, setDisbursements] = useState<Disbursement[]>([]);
  const [settings, setSettings] = useState<WorkspaceSetting | null>(null);
  const [adAccounts, setAdAccounts] = useState<AdGrantAccount[]>([]);
  const [adCampaigns, setAdCampaigns] = useState<AdGrantCampaign[]>([]);
  const [dataReady, setDataReady] = useState(false);
  const [seeding, setSeeding] = useState(false);

  // Modal states
  const [campaignModal, setCampaignModal] = useState<{ open: boolean; item: Campaign | null }>({
    open: false,
    item: null,
  });
  const [donorModal, setDonorModal] = useState<{ open: boolean; item: Donor | null }>({
    open: false,
    item: null,
  });
  const [donationModalOpen, setDonationModalOpen] = useState(false);
  const [disbursementModalOpen, setDisbursementModalOpen] = useState(false);
  const [receiptDonation, setReceiptDonation] = useState<Donation | null>(null);
  const [inspectedDonor, setInspectedDonor] = useState<Donor | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    title: string;
    message: string;
    action: () => Promise<void>;
  } | null>(null);

  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  useEffect(() => {
    if (!authReady || !user?.uid) {
      setDataReady(false);
      return;
    }
    let receivedCount = 0;
    const markReady = () => {
      receivedCount += 1;
      if (receivedCount >= 4) setDataReady(true);
    };

    const unsubscribe = subscribeWorkspaceData(user.uid, isAdmin, {
      onCampaigns: (items) => {
        setCampaigns(items);
        markReady();
      },
      onDonors: (items) => {
        setDonors(items);
        markReady();
      },
      onDonations: (items) => {
        setDonations(items);
        markReady();
      },
      onDisbursements: (items) => {
        setDisbursements(items);
        markReady();
      },
      onSettings: (s) => {
        setSettings(s);
      },
      onAdGrantAccounts: (items) => {
        setAdAccounts(items);
      },
      onAdGrantCampaigns: (items) => {
        setAdCampaigns(items);
      },
    });

    return unsubscribe;
  }, [authReady, user?.uid, isAdmin]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center">
          <p className="font-display text-lg font-semibold text-slate-900">
            Fundraizer
          </p>
          <p className="text-sm text-slate-500 mt-1">
            Memuat ruang kerja yayasan...
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <SignInScreen />;
  }

  const currentNav = NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0];

  const handleSeedSample = async () => {
    if (!user) return;
    setSeeding(true);
    try {
      await seedSampleFoundationData(user.uid, settings);
      showToast('Data contoh yayasan berhasil dimuat.');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 no-print">
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Fundraizer
          </span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-teal-700' : 'text-slate-400'
                  }`}
                  strokeWidth={1.75}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-teal-700 text-white flex items-center justify-center text-xs font-semibold shrink-0">
              {(userProfile?.displayName || 'A').slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-900 truncate">
                {userProfile?.displayName || 'Pengurus'}
              </p>
              <p className="text-[11px] text-slate-500 truncate">
                {isAdmin ? 'Administrator' : 'Staf Fundraising'}
              </p>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden no-print">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 w-64 bg-white border-r border-slate-200 flex flex-col z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
              <span className="font-display text-lg font-bold text-slate-900">
                Fundraizer
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors ${
                      active
                        ? 'bg-teal-50 text-teal-800'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-20 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka navigasi"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <Building2 className="w-4 h-4 text-slate-400 hidden sm:block shrink-0" />
              <span className="text-slate-500 hidden sm:inline truncate max-w-[220px]">
                {settings?.foundationName || 'Yayasan Amanah Harapan Bangsa'}
              </span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-display font-semibold text-slate-900 truncate">
                {currentNav.label}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDonationModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Catat Donasi</span>
          </button>
        </header>

        <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-8 py-6 sm:py-8 no-print">
          {!dataReady ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((idx) => (
                  <div
                    key={idx}
                    className="bg-white border border-slate-200 rounded-xl p-5 h-28 animate-pulse"
                  >
                    <div className="h-3 w-24 bg-slate-200 rounded mb-3" />
                    <div className="h-6 w-32 bg-slate-200 rounded" />
                  </div>
                ))}
              </div>
              <div className="bg-white border border-slate-200 rounded-xl h-72 animate-pulse" />
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewView
                  campaigns={campaigns}
                  donors={donors}
                  donations={donations}
                  disbursements={disbursements}
                  settings={settings}
                  seeding={seeding}
                  onSeedSample={handleSeedSample}
                  onNavigate={setActiveTab}
                  onOpenNewDonation={() => setDonationModalOpen(true)}
                  onOpenNewCampaign={() =>
                    setCampaignModal({ open: true, item: null })
                  }
                />
              )}

              {activeTab === 'campaigns' && (
                <CampaignsView
                  campaigns={campaigns}
                  onCreate={() => setCampaignModal({ open: true, item: null })}
                  onEdit={(item) => setCampaignModal({ open: true, item })}
                  onDelete={(item) =>
                    setDeleteTarget({
                      title: 'Hapus Kampanye',
                      message: `Hapus kampanye "${item.title}"? Tindakan ini tidak dapat dibatalkan.`,
                      action: async () => {
                        await deleteCampaign(item.id);
                        showToast('Kampanye berhasil dihapus.');
                      },
                    })
                  }
                />
              )}

              {activeTab === 'donors' && (
                <DonorsView
                  donors={donors}
                  onCreate={() => setDonorModal({ open: true, item: null })}
                  onEdit={(item) => setDonorModal({ open: true, item })}
                  onInspect={(item) => setInspectedDonor(item)}
                  onDelete={(item) =>
                    setDeleteTarget({
                      title: 'Hapus Data Donatur',
                      message: `Hapus profil donatur "${item.name}" dari daftar CRM yayasan?`,
                      action: async () => {
                        await deleteDonor(item.id);
                        showToast('Data donatur berhasil dihapus.');
                      },
                    })
                  }
                />
              )}

              {activeTab === 'donations' && (
                <DonationsView
                  donations={donations}
                  campaigns={campaigns}
                  onCreate={() => setDonationModalOpen(true)}
                  onVerify={async (don) => {
                    await updateDonationStatus(don, 'terverifikasi');
                    showToast(`Donasi ${don.receiptCode} berhasil diverifikasi.`);
                  }}
                  onCancel={async (don) => {
                    await updateDonationStatus(don, 'dibatalkan');
                    showToast(`Donasi ${don.receiptCode} ditandai dibatalkan.`);
                  }}
                  onPrintReceipt={(don) => setReceiptDonation(don)}
                  onDelete={(don) =>
                    setDeleteTarget({
                      title: 'Hapus Transaksi Donasi',
                      message: `Hapus transaksi ${don.receiptCode} sebesar ${don.donorName}? Saldo kampanye akan disesuaikan otomatis.`,
                      action: async () => {
                        const camp = campaigns.find((c) => c.id === don.campaignId);
                        const dnr = donors.find((d) => d.id === don.donorId);
                        await deleteDonation(don, camp, dnr);
                        showToast('Transaksi donasi dihapus.');
                      },
                    })
                  }
                />
              )}

              {activeTab === 'disbursements' && (
                <DisbursementsView
                  disbursements={disbursements}
                  onCreate={() => setDisbursementModalOpen(true)}
                  onUpdateStatus={async (item, newStatus) => {
                    await updateDisbursementStatus(item, newStatus);
                    showToast(
                      newStatus === 'tersalurkan'
                        ? `Penyaluran ${item.referenceCode} telah direalisasikan.`
                        : `Pengajuan ${item.referenceCode} telah disetujui.`
                    );
                  }}
                  onDelete={(item) =>
                    setDeleteTarget({
                      title: 'Hapus Catatan Penyaluran',
                      message: `Hapus catatan penyaluran ${item.referenceCode} ke "${item.recipient}"?`,
                      action: async () => {
                        const camp = campaigns.find((c) => c.id === item.campaignId);
                        await deleteDisbursement(item, camp);
                        showToast('Catatan penyaluran dihapus.');
                      },
                    })
                  }
                />
              )}

              {activeTab === 'adgrants' && (
                <AdGrantsView
                  adAccounts={adAccounts}
                  adCampaigns={adCampaigns}
                  fundraisingCampaigns={campaigns}
                  onNotify={showToast}
                />
              )}

              {activeTab === 'settings' && <SettingsView settings={settings} />}
            </>
          )}
        </main>
      </div>

      {/* Modals */}
      {campaignModal.open && (
        <CampaignModal
          initial={campaignModal.item}
          onClose={() => setCampaignModal({ open: false, item: null })}
          onSave={async (data) => {
            if (campaignModal.item) {
              await updateCampaign(campaignModal.item.id, data);
              showToast('Kampanye berhasil diperbarui.');
            } else {
              await createCampaign(user.uid, data);
              showToast('Kampanye baru berhasil dibuat.');
            }
          }}
        />
      )}

      {donorModal.open && (
        <DonorModal
          initial={donorModal.item}
          onClose={() => setDonorModal({ open: false, item: null })}
          onSave={async (data) => {
            if (donorModal.item) {
              await updateDonor(donorModal.item.id, data);
              showToast('Profil donatur berhasil diperbarui.');
            } else {
              await createDonor(user.uid, data);
              showToast('Donatur baru berhasil ditambahkan.');
            }
          }}
        />
      )}

      {donationModalOpen && (
        <DonationModal
          campaigns={campaigns}
          donors={donors}
          onClose={() => setDonationModalOpen(false)}
          onQuickCreateDonor={() => {
            setDonationModalOpen(false);
            setDonorModal({ open: true, item: null });
          }}
          onSave={async (data) => {
            await recordDonation(user.uid, data);
            showToast('Transaksi donasi berhasil dicatat.');
          }}
        />
      )}

      {disbursementModalOpen && (
        <DisbursementModal
          campaigns={campaigns}
          onClose={() => setDisbursementModalOpen(false)}
          onSave={async (data) => {
            await createDisbursement(user.uid, data);
            showToast('Catatan penyaluran dana berhasil disimpan.');
          }}
        />
      )}

      {inspectedDonor && (
        <DonorDetailModal
          donor={inspectedDonor}
          donations={donations}
          onClose={() => setInspectedDonor(null)}
        />
      )}

      {receiptDonation && (
        <ReceiptModal
          donation={receiptDonation}
          settings={settings}
          onClose={() => setReceiptDonation(null)}
        />
      )}

      {deleteTarget && (
        <ConfirmDeleteModal
          title={deleteTarget.title}
          message={deleteTarget.message}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={deleteTarget.action}
        />
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs font-medium px-4 py-3 rounded-lg shadow-lg no-print"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <WorkspaceShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
