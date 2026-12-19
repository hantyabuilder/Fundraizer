import { useMemo, useState } from 'react';
import { ArrowUpRight, Database, Plus } from 'lucide-react';
import {
  formatCompactRupiah,
  formatDateID,
  formatRupiah,
} from '../lib/validation';
import type {
  Campaign,
  Disbursement,
  Donation,
  Donor,
  NavTab,
  WorkspaceSetting,
} from '../types/fundraising';

interface OverviewViewProps {
  campaigns: Campaign[];
  donors: Donor[];
  donations: Donation[];
  disbursements: Disbursement[];
  settings: WorkspaceSetting | null;
  seeding: boolean;
  onSeedSample: () => void;
  onNavigate: (tab: NavTab) => void;
  onOpenNewDonation: () => void;
  onOpenNewCampaign: () => void;
}

export function OverviewView({
  campaigns,
  donors,
  donations,
  disbursements,
  settings,
  seeding,
  onSeedSample,
  onNavigate,
  onOpenNewDonation,
  onOpenNewCampaign,
}: OverviewViewProps) {
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(null);

  const metrics = useMemo(() => {
    const totalCollected = donations
      .filter((d) => d.status === 'terverifikasi')
      .reduce((acc, d) => acc + d.amount, 0);
    const totalDisbursed = disbursements
      .filter((d) => d.status === 'tersalurkan')
      .reduce((acc, d) => acc + d.amount, 0);
    const availableBalance = Math.max(0, totalCollected - totalDisbursed);
    const activeCampaigns = campaigns.filter((c) => c.status === 'aktif').length;
    const pendingDonations = donations.filter((d) => d.status === 'menunggu').length;
    return {
      totalCollected,
      totalDisbursed,
      availableBalance,
      activeCampaigns,
      pendingDonations,
      totalDonors: donors.length,
    };
  }, [campaigns, donations, disbursements, donors]);

  // Build 6-month cashflow series based on donationDate & disbursedDate
  const monthlySeries = useMemo(() => {
    const monthNames = ['Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const monthKeys = ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];

    // Include any months from actual data if outside Jul-Dec 2026
    const allMonthsSet = new Set<string>(monthKeys);
    donations.forEach((d) => {
      if (d.donationDate?.length >= 7) allMonthsSet.add(d.donationDate.slice(0, 7));
    });
    disbursements.forEach((d) => {
      if (d.disbursedDate?.length >= 7) allMonthsSet.add(d.disbursedDate.slice(0, 7));
    });

    const sortedKeys = Array.from(allMonthsSet).sort().slice(-6);
    const formatter = new Intl.DateTimeFormat('id-ID', { month: 'short', year: '2-digit' });

    const points = sortedKeys.map((ym, idx) => {
      const inflow = donations
        .filter((d) => d.status === 'terverifikasi' && d.donationDate.startsWith(ym))
        .reduce((sum, d) => sum + d.amount, 0);
      const outflow = disbursements
        .filter((d) => d.status === 'tersalurkan' && d.disbursedDate.startsWith(ym))
        .reduce((sum, d) => sum + d.amount, 0);

      const dt = new Date(`${ym}-01T00:00:00`);
      const label = Number.isNaN(dt.getTime())
        ? monthNames[idx] || ym
        : formatter.format(dt);
      return { ym, label, inflow, outflow };
    });

    const maxVal = Math.max(
      1,
      ...points.map((p) => Math.max(p.inflow, p.outflow))
    );

    return { points, maxVal };
  }, [donations, disbursements]);

  const topCampaigns = useMemo(() => {
    return [...campaigns]
      .filter((c) => c.status !== 'draf')
      .sort((a, b) => b.collectedAmount - a.collectedAmount)
      .slice(0, 4);
  }, [campaigns]);

  const recentDonations = useMemo(() => {
    return [...donations]
      .sort((a, b) => (b.donationDate > a.donationDate ? 1 : -1))
      .slice(0, 5);
  }, [donations]);

  const showSampleBanner =
    !settings?.sampleSeeded &&
    campaigns.length === 0 &&
    donors.length === 0 &&
    donations.length === 0;

  return (
    <div className="space-y-6">
      {showSampleBanner && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-teal-700 mb-1">
              Workspace Baru Siap Digunakan
            </p>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Mulai kelola fundraising atau muat data contoh yayasan
            </h2>
            <p className="text-sm text-slate-600 mt-1 max-w-2xl">
              Anda dapat langsung membuat kampanye pertama, atau mengisi contoh program beasiswa, air bersih, klinik keliling, donatur, dan transaksi untuk melihat alur kerja lengkap.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenNewCampaign}
              className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Buat Kampanye
            </button>
            <button
              type="button"
              onClick={onSeedSample}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Database className="w-4 h-4" />
              <span>{seeding ? 'Memuat Data...' : 'Muat Data Contoh Yayasan'}</span>
            </button>
          </div>
        </div>
      )}

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Dana Terkumpul</p>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-2">
            {formatCompactRupiah(metrics.totalCollected)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 tabular-nums">
            {formatRupiah(metrics.totalCollected)} · Terverifikasi
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Dana Tersalurkan</p>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-2">
            {formatCompactRupiah(metrics.totalDisbursed)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 tabular-nums">
            {metrics.totalCollected > 0
              ? `${Math.round((metrics.totalDisbursed / metrics.totalCollected) * 100)}% rasio penyaluran`
              : 'Belum ada penyaluran'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Saldo Program Tersedia</p>
          <p className="font-mono text-2xl font-semibold text-teal-700 tabular-nums mt-2">
            {formatCompactRupiah(metrics.availableBalance)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 tabular-nums">
            {metrics.activeCampaigns} kampanye aktif berjalan
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Basis Donatur & Verifikasi</p>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-2">
            {metrics.totalDonors}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 tabular-nums">
            {metrics.pendingDonations > 0
              ? `${metrics.pendingDonations} donasi menunggu verifikasi`
              : 'Semua donasi terverifikasi'}
          </p>
        </div>
      </div>

      {/* Main Analytics Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Cashflow Chart */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Arus Dana Penghimpunan & Penyaluran
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Perbandingan donasi terverifikasi dan realisasi penyaluran 6 bulan terakhir
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-teal-700 inline-block" />
                Masuk
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-400 inline-block" />
                Tersalurkan
              </span>
            </div>
          </div>

          <div className="flex-1 min-h-[220px] flex items-end gap-3 pt-6 pb-2 border-b border-slate-100">
            {monthlySeries.points.map((point, idx) => {
              const inPct = Math.round((point.inflow / monthlySeries.maxVal) * 100);
              const outPct = Math.round((point.outflow / monthlySeries.maxVal) * 100);
              const isHovered = hoveredMonthIdx === idx;
              return (
                <div
                  key={point.ym}
                  onMouseEnter={() => setHoveredMonthIdx(idx)}
                  onMouseLeave={() => setHoveredMonthIdx(null)}
                  className="flex-1 flex flex-col items-center gap-2 relative group cursor-default"
                >
                  {isHovered && (
                    <div className="absolute -top-14 z-10 bg-slate-900 text-white text-xs rounded-lg px-2.5 py-1.5 whitespace-nowrap pointer-events-none">
                      <p className="font-medium mb-0.5">{point.label}</p>
                      <p className="font-mono tabular-nums text-teal-300">
                        Masuk: {formatCompactRupiah(point.inflow)}
                      </p>
                      <p className="font-mono tabular-nums text-slate-300">
                        Keluar: {formatCompactRupiah(point.outflow)}
                      </p>
                    </div>
                  )}
                  <div className="w-full h-44 flex items-end justify-center gap-1.5 px-1">
                    <div
                      className="w-1/2 max-w-[22px] bg-teal-700 rounded-t-sm transition-opacity duration-150 group-hover:opacity-90"
                      style={{ height: `${Math.max(inPct, point.inflow > 0 ? 6 : 2)}%` }}
                      title={`Masuk ${point.label}: ${formatRupiah(point.inflow)}`}
                    />
                    <div
                      className="w-1/2 max-w-[22px] bg-slate-300 rounded-t-sm transition-opacity duration-150 group-hover:opacity-90"
                      style={{ height: `${Math.max(outPct, point.outflow > 0 ? 6 : 2)}%` }}
                      title={`Tersalurkan ${point.label}: ${formatRupiah(point.outflow)}`}
                    />
                  </div>
                  <span className="font-mono text-[11px] text-slate-500">
                    {point.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Campaign Progress List */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Capaian Kampanye Utama
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Progres penghimpunan terhadap target program
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('campaigns')}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap cursor-pointer"
            >
              <span>Lihat Semua</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {topCampaigns.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-10">
              <p className="text-sm font-medium text-slate-700 mb-1">
                Belum ada kampanye aktif
              </p>
              <p className="text-xs text-slate-500 mb-4 max-w-xs">
                Buat program penggalangan dana baru untuk mulai memantau progres target yayasan.
              </p>
              <button
                type="button"
                onClick={onOpenNewCampaign}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Buat Kampanye</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {topCampaigns.map((c) => {
                const pct = Math.min(
                  100,
                  Math.round((c.collectedAmount / Math.max(1, c.targetAmount)) * 100)
                );
                return (
                  <div
                    key={c.id}
                    className="pb-4 border-b border-slate-100 last:border-b-0 last:pb-0"
                  >
                    <div className="flex items-start justify-between gap-3 mb-1.5">
                      <p className="text-sm font-medium text-slate-900 line-clamp-1">
                        {c.title}
                      </p>
                      <span className="font-mono text-xs font-semibold text-teal-700 tabular-nums shrink-0">
                        {pct}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mb-1.5">
                      <div
                        className="h-full bg-teal-700 rounded-full"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-500 font-mono tabular-nums">
                      <span>{formatCompactRupiah(c.collectedAmount)}</span>
                      <span>Target {formatCompactRupiah(c.targetAmount)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Recent Donations Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Transaksi Donasi Terbaru
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              5 pencatatan donasi terakhir lintas kampanye
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onOpenNewDonation}
              className="px-3.5 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              + Catat Donasi
            </button>
            <button
              type="button"
              onClick={() => onNavigate('donations')}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap cursor-pointer"
            >
              Semua Transaksi
            </button>
          </div>
        </div>

        {recentDonations.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-700">
              Belum ada transaksi donasi tercatat
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Catat donasi pertama untuk menghasilkan nomor kwitansi otomatis.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-6">Kode</th>
                  <th className="py-2.5 px-4">Tanggal</th>
                  <th className="py-2.5 px-4">Donatur</th>
                  <th className="py-2.5 px-4">Kampanye</th>
                  <th className="py-2.5 px-4">Metode</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-6 text-right">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {recentDonations.map((don) => (
                  <tr key={don.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-6 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {don.receiptCode}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-500 whitespace-nowrap tabular-nums">
                      {formatDateID(don.donationDate)}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {don.donorName}
                    </td>
                    <td className="py-3 px-4 text-slate-600 max-w-[240px] truncate">
                      {don.campaignTitle}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                      {don.paymentMethod}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                      {don.status === 'terverifikasi' && (
                        <span className="text-emerald-700">Terverifikasi</span>
                      )}
                      {don.status === 'menunggu' && (
                        <span className="text-amber-700">Menunggu</span>
                      )}
                      {don.status === 'dibatalkan' && (
                        <span className="text-red-700">Dibatalkan</span>
                      )}
                    </td>
                    <td className="py-3 px-6 font-mono font-medium text-slate-900 text-right tabular-nums whitespace-nowrap">
                      {formatRupiah(don.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
