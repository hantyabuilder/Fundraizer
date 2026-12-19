import { useMemo, useState } from 'react';
import { Download, Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { downloadCsv, formatRupiah } from '../lib/validation';
import type { Donor, DonorSegment } from '../types/fundraising';

interface DonorsViewProps {
  donors: Donor[];
  onCreate: () => void;
  onEdit: (donor: Donor) => void;
  onDelete: (donor: Donor) => void;
  onInspect: (donor: Donor) => void;
}

export function DonorsView({
  donors,
  onCreate,
  onEdit,
  onDelete,
  onInspect,
}: DonorsViewProps) {
  const [search, setSearch] = useState('');
  const [segmentFilter, setSegmentFilter] = useState<'semua' | DonorSegment>('semua');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return donors.filter((d) => {
      if (segmentFilter !== 'semua' && d.segment !== segmentFilter) return false;
      if (
        q &&
        !d.name.toLowerCase().includes(q) &&
        !d.email.toLowerCase().includes(q) &&
        !d.phone.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [donors, search, segmentFilter]);

  const handleExport = () => {
    downloadCsv(
      'daftar-donatur-yayasan.csv',
      ['Nama Donatur', 'Segmen', 'Email', 'Telepon', 'Alamat', 'Jumlah Donasi', 'Total Nominal (IDR)', 'Catatan'],
      filtered.map((d) => [
        d.name,
        d.segment,
        d.email,
        d.phone,
        d.address,
        d.donationCount,
        d.totalDonated,
        d.notes,
      ])
    );
  };

  const segments: { key: 'semua' | DonorSegment; label: string }[] = [
    { key: 'semua', label: 'Semua' },
    { key: 'Individu', label: 'Individu' },
    { key: 'Korporasi', label: 'Korporasi' },
    { key: 'Komunitas', label: 'Komunitas' },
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
              placeholder="Cari nama, email, atau telepon..."
              className="pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg w-64 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {segments.map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => setSegmentFilter(s.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  segmentFilter === s.key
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
            <span>Tambah Donatur</span>
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <h3 className="font-display text-base font-semibold text-slate-900">
              {donors.length === 0
                ? 'Belum ada data donatur terdaftar'
                : 'Donatur tidak ditemukan'}
            </h3>
            <p className="text-sm text-slate-500 mt-1 mb-5 max-w-md mx-auto">
              {donors.length === 0
                ? 'Tambahkan profil donatur individu, korporasi, atau komunitas untuk melacak riwayat kontribusi mereka.'
                : 'Coba ubah kata kunci pencarian atau pilih segmen donatur lainnya.'}
            </p>
            {donors.length === 0 && (
              <button
                type="button"
                onClick={onCreate}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Donatur Pertama</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">Nama Donatur</th>
                  <th className="py-3 px-4">Segmen</th>
                  <th className="py-3 px-4">Kontak</th>
                  <th className="py-3 px-4 text-right">Frekuensi</th>
                  <th className="py-3 px-4 text-right">Total Kontribusi</th>
                  <th className="py-3 px-6 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((donor) => (
                  <tr
                    key={donor.id}
                    className="hover:bg-slate-50 transition-colors"
                  >
                    <td className="py-3 px-6">
                      <button
                        type="button"
                        onClick={() => onInspect(donor)}
                        className="font-medium text-slate-900 hover:text-teal-700 text-left cursor-pointer"
                      >
                        {donor.name}
                      </button>
                      {donor.address && (
                        <p className="text-xs text-slate-500 line-clamp-1 max-w-xs">
                          {donor.address}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-slate-700 whitespace-nowrap">
                      {donor.segment}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      <p className="font-mono">{donor.phone || '-'}</p>
                      <p className="text-slate-500">{donor.email || '-'}</p>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 text-right tabular-nums whitespace-nowrap">
                      {donor.donationCount}x
                    </td>
                    <td className="py-3 px-4 font-mono font-medium text-slate-900 text-right tabular-nums whitespace-nowrap">
                      {formatRupiah(donor.totalDonated)}
                    </td>
                    <td className="py-3 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onInspect(donor)}
                          title="Lihat riwayat donasi"
                          className="p-1.5 text-slate-500 hover:text-teal-700 hover:bg-teal-50 rounded-md transition-colors cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEdit(donor)}
                          title="Ubah donatur"
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(donor)}
                          title="Hapus donatur"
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
