import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Plus,
  Printer,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import { downloadCsv, formatDateID, formatRupiah } from '../lib/validation';
import type { Campaign, Donation, DonationStatus } from '../types/fundraising';

interface DonationsViewProps {
  donations: Donation[];
  campaigns: Campaign[];
  onCreate: () => void;
  onVerify: (donation: Donation) => void;
  onCancel: (donation: Donation) => void;
  onDelete: (donation: Donation) => void;
  onPrintReceipt: (donation: Donation) => void;
}

export function DonationsView({
  donations,
  campaigns,
  onCreate,
  onVerify,
  onCancel,
  onDelete,
  onPrintReceipt,
}: DonationsViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'semua' | DonationStatus>('semua');
  const [campaignFilter, setCampaignFilter] = useState<string>('semua');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return donations.filter((d) => {
      if (statusFilter !== 'semua' && d.status !== statusFilter) return false;
      if (campaignFilter !== 'semua' && d.campaignId !== campaignFilter) return false;
      if (
        q &&
        !d.donorName.toLowerCase().includes(q) &&
        !d.campaignTitle.toLowerCase().includes(q) &&
        !d.receiptCode.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [donations, search, statusFilter, campaignFilter]);

  const totalFilteredVerified = useMemo(() => {
    return filtered
      .filter((d) => d.status === 'terverifikasi')
      .reduce((sum, d) => sum + d.amount, 0);
  }, [filtered]);

  const handleExport = () => {
    downloadCsv(
      'transaksi-donasi-yayasan.csv',
      [
        'Kode Kwitansi',
        'Tanggal',
        'Donatur',
        'Kampanye',
        'Metode Pembayaran',
        'Nominal (IDR)',
        'Status',
        'Catatan',
      ],
      filtered.map((d) => [
        d.receiptCode,
        d.donationDate,
        d.donorName,
        d.campaignTitle,
        d.paymentMethod,
        d.amount,
        d.status,
        d.notes,
      ])
    );
  };

  const statuses: { key: 'semua' | DonationStatus; label: string }[] = [
    { key: 'semua', label: 'Semua' },
    { key: 'terverifikasi', label: 'Terverifikasi' },
    { key: 'menunggu', label: 'Menunggu' },
    { key: 'dibatalkan', label: 'Dibatalkan' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode, donatur, kampanye..."
              className="pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg w-60 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          <select
            value={campaignFilter}
            onChange={(e) => setCampaignFilter(e.target.value)}
            aria-label="Filter kampanye"
            className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg max-w-[220px] focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
          >
            <option value="semua">Semua Kampanye</option>
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {statuses.map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => setStatusFilter(s.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === s.key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleExport}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Ekspor CSV</span>
          </button>
          <button
            type="button"
            onClick={onCreate}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Catat Donasi</span>
          </button>
        </div>
      </div>

      {filtered.length > 0 && (
        <div className="flex items-center justify-between text-xs text-slate-500 px-1">
          <span>
            Menampilkan {filtered.length} transaksi
          </span>
          <span className="font-mono tabular-nums text-slate-700">
            Subtotal terverifikasi: {formatRupiah(totalFilteredVerified)}
          </span>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <h3 className="font-display text-base font-semibold text-slate-900">
              {donations.length === 0
                ? 'Belum ada transaksi donasi tercatat'
                : 'Tidak ada transaksi yang sesuai filter'}
            </h3>
            <p className="text-sm text-slate-500 mt-1 mb-5 max-w-md mx-auto">
              {donations.length === 0
                ? 'Catat donasi masuk dari donatur untuk otomatis memperbarui capaian kampanye dan mencetak kwitansi.'
                : 'Ubah kata kunci atau filter status transaksi.'}
            </p>
            {donations.length === 0 && (
              <button
                type="button"
                onClick={onCreate}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Catat Donasi Pertama</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">Kode</th>
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-4">Donatur</th>
                  <th className="py-3 px-4">Kampanye</th>
                  <th className="py-3 px-4">Metode</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Nominal</th>
                  <th className="py-3 px-6 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((don) => (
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
                    <td className="py-3 px-4 text-slate-600 max-w-[220px] truncate">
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
                    <td className="py-3 px-4 font-mono font-medium text-slate-900 text-right tabular-nums whitespace-nowrap">
                      {formatRupiah(don.amount)}
                    </td>
                    <td className="py-3 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {don.status === 'menunggu' && (
                          <>
                            <button
                              type="button"
                              onClick={() => onVerify(don)}
                              title="Verifikasi donasi"
                              className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-md transition-colors cursor-pointer"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onCancel(don)}
                              title="Batalkan donasi"
                              className="p-1.5 text-amber-700 hover:bg-amber-50 rounded-md transition-colors cursor-pointer"
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          </>
                        )}
                        {don.status === 'terverifikasi' && (
                          <button
                            type="button"
                            onClick={() => onPrintReceipt(don)}
                            title="Cetak kwitansi resmi"
                            className="p-1.5 text-slate-600 hover:text-teal-700 hover:bg-teal-50 rounded-md transition-colors cursor-pointer"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDelete(don)}
                          title="Hapus transaksi"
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
  );
}
