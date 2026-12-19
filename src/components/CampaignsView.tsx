import { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { formatDateID, formatRupiah } from '../lib/validation';
import type { Campaign, CampaignStatus } from '../types/fundraising';
import { CampaignImage } from './CampaignImage';

interface CampaignsViewProps {
  campaigns: Campaign[];
  onCreate: () => void;
  onEdit: (campaign: Campaign) => void;
  onDelete: (campaign: Campaign) => void;
}

export function CampaignsView({
  campaigns,
  onCreate,
  onEdit,
  onDelete,
}: CampaignsViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'semua' | CampaignStatus>('semua');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return campaigns.filter((c) => {
      if (statusFilter !== 'semua' && c.status !== statusFilter) return false;
      if (q && !c.title.toLowerCase().includes(q) && !c.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [campaigns, search, statusFilter]);

  const statusTabs: { key: 'semua' | CampaignStatus; label: string }[] = [
    { key: 'semua', label: 'Semua' },
    { key: 'aktif', label: 'Aktif' },
    { key: 'draf', label: 'Draf' },
    { key: 'selesai', label: 'Selesai' },
  ];

  return (
    <div className="space-y-6">
      {/* Filter Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kampanye atau kategori..."
              className="pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg w-64 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {statusTabs.map((tab) => (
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
          onClick={onCreate}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Buat Kampanye</span>
        </button>
      </div>

      {/* Empty State or Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <h3 className="font-display text-base font-semibold text-slate-900">
            {campaigns.length === 0
              ? 'Belum ada kampanye penggalangan dana'
              : 'Tidak ada kampanye yang sesuai filter'}
          </h3>
          <p className="text-sm text-slate-500 mt-1 mb-5 max-w-md mx-auto">
            {campaigns.length === 0
              ? 'Buat program fundraising yayasan pertama Anda untuk mulai menghimpun donasi.'
              : 'Ubah kata kunci pencarian atau pilih tab status lainnya.'}
          </p>
          {campaigns.length === 0 && (
            <button
              type="button"
              onClick={onCreate}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Buat Kampanye Pertama</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((campaign) => {
            const pct = Math.min(
              100,
              Math.round(
                (campaign.collectedAmount / Math.max(1, campaign.targetAmount)) * 100
              )
            );
            const remaining = Math.max(
              0,
              campaign.collectedAmount - campaign.disbursedAmount
            );

            return (
              <article
                key={campaign.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
              >
                <CampaignImage
                  src={campaign.imageUrl}
                  alt={campaign.title}
                  category={campaign.category}
                  className="w-full h-44 object-cover"
                />

                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-2">
                    <span>
                      {campaign.category} · Batas {formatDateID(campaign.deadline)}
                    </span>
                    <span
                      className={`font-medium shrink-0 ${
                        campaign.status === 'aktif'
                          ? 'text-emerald-700'
                          : campaign.status === 'selesai'
                            ? 'text-slate-600'
                            : 'text-amber-700'
                      }`}
                    >
                      {campaign.status === 'aktif'
                        ? 'Aktif'
                        : campaign.status === 'selesai'
                          ? 'Selesai'
                          : 'Draf'}
                    </span>
                  </div>

                  <h3 className="font-display text-base font-semibold text-slate-900 leading-snug mb-2 line-clamp-2">
                    {campaign.title}
                  </h3>
                  <p className="text-sm text-slate-600 line-clamp-2 mb-5">
                    {campaign.description}
                  </p>

                  <div className="mt-auto space-y-3">
                    <div>
                      <div className="flex items-baseline justify-between text-xs mb-1.5">
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {formatRupiah(campaign.collectedAmount)}
                        </span>
                        <span className="font-mono text-teal-700 font-medium tabular-nums">
                          {pct}%
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-teal-700 rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1.5 font-mono tabular-nums">
                        <span>Target {formatRupiah(campaign.targetAmount)}</span>
                        <span>{campaign.donorCount} donasi</span>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                      <span className="text-xs text-slate-500 font-mono tabular-nums">
                        Sisa saldo: {formatRupiah(remaining)}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEdit(campaign)}
                          title="Ubah kampanye"
                          className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(campaign)}
                          title="Hapus kampanye"
                          className="p-2 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
