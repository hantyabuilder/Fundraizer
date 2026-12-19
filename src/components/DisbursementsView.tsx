import { useMemo, useState } from 'react';
import {
  Check,
  Download,
  Plus,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import { downloadCsv, formatDateID, formatRupiah } from '../lib/validation';
import type { Disbursement, DisbursementStatus } from '../types/fundraising';

interface DisbursementsViewProps {
  disbursements: Disbursement[];
  onCreate: () => void;
  onUpdateStatus: (disb: Disbursement, status: DisbursementStatus) => void;
  onDelete: (disb: Disbursement) => void;
}

export function DisbursementsView({
  disbursements,
  onCreate,
  onUpdateStatus,
  onDelete,
}: DisbursementsViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'semua' | DisbursementStatus>('semua');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return disbursements.filter((item) => {
      if (statusFilter !== 'semua' && item.status !== statusFilter) return false;
      if (
        q &&
        !item.recipient.toLowerCase().includes(q) &&
        !item.campaignTitle.toLowerCase().includes(q) &&
        !item.referenceCode.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [disbursements, search, statusFilter]);

  const totalDisbursedFiltered = useMemo(() => {
    return filtered
      .filter((d) => d.status === 'tersalurkan')
      .reduce((sum, d) => sum + d.amount, 0);
  }, [filtered]);

  const handleExport = () => {
    downloadCsv(
      'penyaluran-dana-yayasan.csv',
      [
        'Kode Referensi',
        'Tanggal',
        'Penerima Manfaat',
        'Kampanye Sumber',
        'Kategori Program',
        'Nominal (IDR)',
        'Status',
        'Catatan',
      ],
      filtered.map((d) => [
        d.referenceCode,
        d.disbursedDate,
        d.recipient,
        d.campaignTitle,
        d.programCategory,
        d.amount,
        d.status,
        d.notes,
      ])
    );
  };

  const tabs: { key: 'semua' | DisbursementStatus; label: string }[] = [
    { key: 'semua', label: 'Semua' },
    { key: 'diajukan', label: 'Diajukan' },
    { key: 'disetujui', label: 'Disetujui' },
    { key: 'tersalurkan', label: 'Tersalurkan' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari penerima, kode, kampanye..."
              className="pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg w-64 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {tabs.map((tab) => (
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
            <span>Catat Penyaluran</span>
          </button>
        </div>
      </div>

      {filtered.length > 0 && (
        <div className="flex items-center justify-between text-xs text-slate-500 px-1">
          <span>Menampilkan {filtered.length} catatan penyaluran</span>
          <span className="font-mono tabular-nums text-slate-700">
            Total terealisasi: {formatRupiah(totalDisbursedFiltered)}
          </span>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <h3 className="font-display text-base font-semibold text-slate-900">
              {disbursements.length === 0
                ? 'Belum ada catatan penyaluran dana'
                : 'Tidak ada penyaluran yang sesuai filter'}
            </h3>
            <p className="text-sm text-slate-500 mt-1 mb-5 max-w-md mx-auto">
              {disbursements.length === 0
                ? 'Catat pengajuan dan realisasi penyaluran dana ke penerima manfaat untuk menjaga transparansi saldo program.'
                : 'Ubah kata kunci pencarian atau pilih status penyaluran lainnya.'}
            </p>
            {disbursements.length === 0 && (
              <button
                type="button"
                onClick={onCreate}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Catat Penyaluran Pertama</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">Referensi</th>
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-4">Penerima Manfaat</th>
                  <th className="py-3 px-4">Kampanye & Kategori</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Nominal</th>
                  <th className="py-3 px-6 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-6 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {item.referenceCode}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-500 whitespace-nowrap tabular-nums">
                      {formatDateID(item.disbursedDate)}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">{item.recipient}</p>
                      {item.notes && (
                        <p className="text-xs text-slate-500 line-clamp-1 max-w-xs">
                          {item.notes}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-slate-700 max-w-[220px] truncate">
                        {item.campaignTitle}
                      </p>
                      <p className="text-xs text-slate-500">{item.programCategory}</p>
                    </td>
                    <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                      {item.status === 'diajukan' && (
                        <span className="text-amber-700">Diajukan</span>
                      )}
                      {item.status === 'disetujui' && (
                        <span className="text-sky-700">Disetujui</span>
                      )}
                      {item.status === 'tersalurkan' && (
                        <span className="text-emerald-700">Tersalurkan</span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono font-medium text-slate-900 text-right tabular-nums whitespace-nowrap">
                      {formatRupiah(item.amount)}
                    </td>
                    <td className="py-3 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {item.status === 'diajukan' && (
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(item, 'disetujui')}
                            title="Setujui pengajuan"
                            className="p-1.5 text-sky-700 hover:bg-sky-50 rounded-md transition-colors cursor-pointer"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                        )}
                        {item.status !== 'tersalurkan' && (
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(item, 'tersalurkan')}
                            title="Tandai sudah tersalurkan"
                            className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-md transition-colors cursor-pointer"
                          >
                            <Send className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDelete(item)}
                          title="Hapus catatan"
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
