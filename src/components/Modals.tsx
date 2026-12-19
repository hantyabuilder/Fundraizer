import { useState, type FormEvent, type ReactNode } from 'react';
import { Printer, X } from 'lucide-react';
import {
  CAMPAIGN_CATEGORIES,
  CAMPAIGN_STATUSES,
  DISBURSEMENT_STATUSES,
  DONATION_STATUSES,
  DONOR_SEGMENTS,
  formatDateID,
  formatRupiah,
  PAYMENT_METHODS,
  PROGRAM_CATEGORIES,
  SCHEMA_LIMITS,
  todayIsoDate,
} from '../lib/validation';
import { GENERATED_CAMPAIGN_IMAGES } from '../services/fundraisingService';
import type {
  Campaign,
  CampaignCategory,
  CampaignStatus,
  Disbursement,
  DisbursementStatus,
  Donation,
  DonationStatus,
  Donor,
  DonorSegment,
  PaymentMethod,
  ProgramCategory,
  WorkspaceSetting,
} from '../types/fundraising';

function ModalShell({
  title,
  onClose,
  maxWidth = 'max-w-lg',
  children,
}: {
  title: string;
  onClose: () => void;
  maxWidth?: string;
  children: ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4 overflow-y-auto no-print"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`bg-white border border-slate-200 rounded-xl w-full ${maxWidth} my-8 overflow-hidden`}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <h2 className="font-display text-base font-semibold text-slate-900">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

// --- Campaign Modal ---
export function CampaignModal({
  initial,
  onClose,
  onSave,
}: {
  initial: Campaign | null;
  onClose: () => void;
  onSave: (data: {
    title: string;
    category: CampaignCategory;
    description: string;
    targetAmount: number;
    status: CampaignStatus;
    deadline: string;
    imageUrl: string;
  }) => Promise<void>;
}) {
  const [title, setTitle] = useState(initial?.title || '');
  const [category, setCategory] = useState<CampaignCategory>(
    initial?.category || 'Pendidikan'
  );
  const [description, setDescription] = useState(initial?.description || '');
  const [targetAmount, setTargetAmount] = useState(
    initial ? String(initial.targetAmount) : '50000000'
  );
  const [status, setStatus] = useState<CampaignStatus>(
    initial?.status || 'aktif'
  );
  const [deadline, setDeadline] = useState(initial?.deadline || '2026-12-31');
  const [imageUrl, setImageUrl] = useState(
    initial?.imageUrl || GENERATED_CAMPAIGN_IMAGES[0]
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const presetImages = [
    { label: 'Pendidikan', url: GENERATED_CAMPAIGN_IMAGES[0] },
    { label: 'Air Bersih', url: GENERATED_CAMPAIGN_IMAGES[1] },
    { label: 'Kesehatan', url: GENERATED_CAMPAIGN_IMAGES[2] },
  ];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await onSave({
        title,
        category,
        description,
        targetAmount: Number(targetAmount),
        status,
        deadline,
        imageUrl,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan kampanye.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      title={initial ? 'Ubah Kampanye Fundraising' : 'Buat Kampanye Baru'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            Judul Kampanye
          </label>
          <input
            type="text"
            required
            minLength={SCHEMA_LIMITS.CAMPAIGN_TITLE_MIN}
            maxLength={SCHEMA_LIMITS.CAMPAIGN_TITLE_MAX}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Contoh: Beasiswa Pendidikan Anak Yatim 2027"
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Kategori Program
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as CampaignCategory)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            >
              {CAMPAIGN_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Status Kampanye
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as CampaignStatus)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            >
              {CAMPAIGN_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s === 'aktif' ? 'Aktif' : s === 'draf' ? 'Draf' : 'Selesai'}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Target Dana (Rp)
            </label>
            <input
              type="number"
              required
              min={1000}
              max={SCHEMA_LIMITS.MAX_TARGET}
              value={targetAmount}
              onChange={(e) => setTargetAmount(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Batas Waktu
            </label>
            <input
              type="date"
              required
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            Deskripsi Program
          </label>
          <textarea
            rows={3}
            required
            maxLength={SCHEMA_LIMITS.CAMPAIGN_DESC_MAX}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Jelaskan tujuan, sasaran penerima manfaat, dan rencana penggunaan dana..."
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            Foto Sampul Kampanye
          </label>
          <div className="flex items-center gap-2 mb-2">
            {presetImages.map((preset) => (
              <button
                key={preset.url}
                type="button"
                onClick={() => setImageUrl(preset.url)}
                className={`px-2.5 py-1 text-xs rounded-md border transition-colors cursor-pointer ${
                  imageUrl === preset.url
                    ? 'border-teal-700 bg-teal-50 text-teal-800 font-medium'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <input
            type="text"
            maxLength={SCHEMA_LIMITS.IMAGE_URL_MAX}
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="/src/assets/images/..."
            className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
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
            className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            {submitting ? 'Menyimpan...' : 'Simpan Kampanye'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

// --- Donor Modal ---
export function DonorModal({
  initial,
  onClose,
  onSave,
}: {
  initial: Donor | null;
  onClose: () => void;
  onSave: (data: {
    name: string;
    email: string;
    phone: string;
    segment: DonorSegment;
    address: string;
    notes: string;
  }) => Promise<void>;
}) {
  const [name, setName] = useState(initial?.name || '');
  const [email, setEmail] = useState(initial?.email || '');
  const [phone, setPhone] = useState(initial?.phone || '');
  const [segment, setSegment] = useState<DonorSegment>(
    initial?.segment || 'Individu'
  );
  const [address, setAddress] = useState(initial?.address || '');
  const [notes, setNotes] = useState(initial?.notes || '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await onSave({ name, email, phone, segment, address, notes });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data donatur.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      title={initial ? 'Ubah Profil Donatur' : 'Tambah Donatur Baru'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Nama Lengkap / Institusi
            </label>
            <input
              type="text"
              required
              minLength={SCHEMA_LIMITS.DONOR_NAME_MIN}
              maxLength={SCHEMA_LIMITS.DONOR_NAME_MAX}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Budi Santoso atau PT Maju Bersama"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Segmen
            </label>
            <select
              value={segment}
              onChange={(e) => setSegment(e.target.value as DonorSegment)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            >
              {DONOR_SEGMENTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Nomor Telepon / WhatsApp
            </label>
            <input
              type="text"
              maxLength={SCHEMA_LIMITS.PHONE_MAX}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0812-xxxx-xxxx"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Alamat Email
            </label>
            <input
              type="email"
              maxLength={SCHEMA_LIMITS.EMAIL_MAX}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="email@domain.id"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            Alamat Lengkap
          </label>
          <input
            type="text"
            maxLength={SCHEMA_LIMITS.ADDRESS_MAX}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Kota atau alamat korespondensi"
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            Catatan Pengelola
          </label>
          <textarea
            rows={2}
            maxLength={SCHEMA_LIMITS.NOTES_MAX}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Preferensi program atau catatan tindak lanjut..."
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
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
            className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            {submitting ? 'Menyimpan...' : 'Simpan Donatur'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

// --- Donation Modal ---
export function DonationModal({
  campaigns,
  donors,
  onClose,
  onQuickCreateDonor,
  onSave,
}: {
  campaigns: Campaign[];
  donors: Donor[];
  onClose: () => void;
  onQuickCreateDonor: () => void;
  onSave: (data: {
    campaign: Campaign;
    donor: Donor;
    amount: number;
    paymentMethod: PaymentMethod;
    donationDate: string;
    status: DonationStatus;
    notes: string;
  }) => Promise<void>;
}) {
  const selectableCampaigns = campaigns.filter((c) => c.status !== 'selesai');
  const [campaignId, setCampaignId] = useState(
    selectableCampaigns[0]?.id || campaigns[0]?.id || ''
  );
  const [donorId, setDonorId] = useState(donors[0]?.id || '');
  const [amount, setAmount] = useState('500000');
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>('Transfer Bank');
  const [donationDate, setDonationDate] = useState(todayIsoDate());
  const [status, setStatus] = useState<DonationStatus>('terverifikasi');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const campaign = campaigns.find((c) => c.id === campaignId);
    const donor = donors.find((d) => d.id === donorId);
    if (!campaign) {
      setError('Pilih kampanye tujuan terlebih dahulu.');
      return;
    }
    if (!donor) {
      setError('Pilih atau tambahkan donatur terlebih dahulu.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSave({
        campaign,
        donor,
        amount: Number(amount),
        paymentMethod,
        donationDate,
        status,
        notes,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mencatat donasi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell title="Catat Transaksi Donasi" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            Kampanye Tujuan
          </label>
          <select
            required
            value={campaignId}
            onChange={(e) => setCampaignId(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
          >
            {selectableCampaigns.length === 0 && (
              <option value="">Belum ada kampanye aktif</option>
            )}
            {selectableCampaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-xs font-medium text-slate-700">
              Donatur
            </label>
            <button
              type="button"
              onClick={onQuickCreateDonor}
              className="text-xs font-medium text-teal-700 hover:text-teal-800 cursor-pointer"
            >
              + Donatur Baru
            </button>
          </div>
          <select
            required
            value={donorId}
            onChange={(e) => setDonorId(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
          >
            {donors.length === 0 && (
              <option value="">Belum ada donatur terdaftar</option>
            )}
            {donors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} ({d.segment})
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Nominal Donasi (Rp)
            </label>
            <input
              type="number"
              required
              min={1000}
              max={SCHEMA_LIMITS.MAX_AMOUNT}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Tanggal Transaksi
            </label>
            <input
              type="date"
              required
              value={donationDate}
              onChange={(e) => setDonationDate(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Metode Pembayaran
            </label>
            <select
              value={paymentMethod}
              onChange={(e) =>
                setPaymentMethod(e.target.value as PaymentMethod)
              }
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Status Verifikasi
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as DonationStatus)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            >
              {DONATION_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s === 'terverifikasi'
                    ? 'Terverifikasi'
                    : s === 'menunggu'
                      ? 'Menunggu'
                      : 'Dibatalkan'}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            Catatan / Keterangan Akad
          </label>
          <textarea
            rows={2}
            maxLength={SCHEMA_LIMITS.NOTES_MAX}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Contoh: Transfer via BSI, infak pendidikan anak yatim"
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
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
            className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting || selectableCampaigns.length === 0 || donors.length === 0}
            className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            {submitting ? 'Menyimpan...' : 'Simpan Transaksi'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

// --- Disbursement Modal ---
export function DisbursementModal({
  campaigns,
  onClose,
  onSave,
}: {
  campaigns: Campaign[];
  onClose: () => void;
  onSave: (data: {
    campaign: Campaign;
    recipient: string;
    programCategory: ProgramCategory;
    amount: number;
    disbursedDate: string;
    status: DisbursementStatus;
    notes: string;
  }) => Promise<void>;
}) {
  const selectableCampaigns = campaigns.filter((c) => c.status !== 'selesai');
  const [campaignId, setCampaignId] = useState(
    selectableCampaigns[0]?.id || campaigns[0]?.id || ''
  );
  const [recipient, setRecipient] = useState('');
  const [programCategory, setProgramCategory] = useState<ProgramCategory>(
    'Beasiswa & Pendidikan'
  );
  const [amount, setAmount] = useState('5000000');
  const [disbursedDate, setDisbursedDate] = useState(todayIsoDate());
  const [status, setStatus] = useState<DisbursementStatus>('tersalurkan');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedCampaign = campaigns.find((c) => c.id === campaignId);
  const availableFund = selectedCampaign
    ? Math.max(0, selectedCampaign.collectedAmount - selectedCampaign.disbursedAmount)
    : 0;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedCampaign) {
      setError('Pilih kampanye sumber dana terlebih dahulu.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSave({
        campaign: selectedCampaign,
        recipient,
        programCategory,
        amount: Number(amount),
        disbursedDate,
        status,
        notes,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal mencatat penyaluran dana.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell title="Catat Penyaluran Dana" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            Kampanye Sumber Dana
          </label>
          <select
            required
            value={campaignId}
            onChange={(e) => setCampaignId(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
          >
            {selectableCampaigns.length === 0 && (
              <option value="">Belum ada kampanye aktif</option>
            )}
            {selectableCampaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
          {selectedCampaign && (
            <p className="text-xs text-slate-500 mt-1.5 font-mono tabular-nums">
              Saldo tersedia pada kampanye ini: {formatRupiah(availableFund)}
            </p>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            Penerima Manfaat / Mitra Pelaksana
          </label>
          <input
            type="text"
            required
            minLength={SCHEMA_LIMITS.RECIPIENT_MIN}
            maxLength={SCHEMA_LIMITS.RECIPIENT_MAX}
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            placeholder="Contoh: SDN 03 Sukamaju atau Kelompok Warga Desa"
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Kategori Program
            </label>
            <select
              value={programCategory}
              onChange={(e) =>
                setProgramCategory(e.target.value as ProgramCategory)
              }
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            >
              {PROGRAM_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Status Penyaluran
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as DisbursementStatus)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            >
              {DISBURSEMENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s === 'diajukan'
                    ? 'Diajukan'
                    : s === 'disetujui'
                      ? 'Disetujui'
                      : 'Tersalurkan'}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Nominal Penyaluran (Rp)
            </label>
            <input
              type="number"
              required
              min={1000}
              max={SCHEMA_LIMITS.MAX_AMOUNT}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Tanggal Penyaluran
            </label>
            <input
              type="date"
              required
              value={disbursedDate}
              onChange={(e) => setDisbursedDate(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            Rincian Penggunaan Dana
          </label>
          <textarea
            rows={2}
            maxLength={SCHEMA_LIMITS.NOTES_MAX}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Contoh: Pembelian paket perlengkapan sekolah dan subsidi SPP"
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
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
            className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting || selectableCampaigns.length === 0}
            className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            {submitting ? 'Menyimpan...' : 'Simpan Penyaluran'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

// --- Donor Detail Modal ---
export function DonorDetailModal({
  donor,
  donations,
  onClose,
}: {
  donor: Donor;
  donations: Donation[];
  onClose: () => void;
}) {
  const donorHistory = donations.filter((d) => d.donorId === donor.id);

  return (
    <ModalShell title="Profil & Riwayat Donatur" onClose={onClose} maxWidth="max-w-2xl">
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-5 border-b border-slate-200 text-sm">
          <div>
            <p className="text-xs text-slate-500">Nama Donatur</p>
            <p className="font-display font-semibold text-slate-900 text-base mt-0.5">
              {donor.name}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Segmen {donor.segment}
            </p>
          </div>
          <div className="sm:text-right">
            <p className="text-xs text-slate-500">Total Kontribusi Terverifikasi</p>
            <p className="font-mono text-xl font-semibold text-teal-700 tabular-nums mt-0.5">
              {formatRupiah(donor.totalDonated)}
            </p>
            <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
              {donor.donationCount} kali transaksi
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Kontak</p>
            <p className="font-mono text-xs text-slate-700 mt-0.5">
              {donor.phone || '-'} · {donor.email || '-'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Alamat</p>
            <p className="text-xs text-slate-700 mt-0.5">
              {donor.address || '-'}
            </p>
          </div>
        </div>

        <div>
          <h3 className="font-display text-sm font-semibold text-slate-900 mb-3">
            Riwayat Transaksi Donasi
          </h3>
          {donorHistory.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center border border-slate-200 rounded-lg">
              Belum ada transaksi yang tercatat untuk donatur ini.
            </p>
          ) : (
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <th className="py-2.5 px-3">Kode</th>
                    <th className="py-2.5 px-3">Tanggal</th>
                    <th className="py-2.5 px-3">Kampanye</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Nominal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {donorHistory.map((h) => (
                    <tr key={h.id}>
                      <td className="py-2.5 px-3 font-mono text-slate-600">
                        {h.receiptCode}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-500 tabular-nums">
                        {formatDateID(h.donationDate)}
                      </td>
                      <td className="py-2.5 px-3 text-slate-800 max-w-[200px] truncate">
                        {h.campaignTitle}
                      </td>
                      <td className="py-2.5 px-3 font-medium">
                        {h.status === 'terverifikasi'
                          ? 'Terverifikasi'
                          : h.status === 'menunggu'
                            ? 'Menunggu'
                            : 'Dibatalkan'}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-medium text-slate-900 text-right tabular-nums">
                        {formatRupiah(h.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </ModalShell>
  );
}

// --- Printable Official Receipt Modal ---
export function ReceiptModal({
  donation,
  settings,
  onClose,
}: {
  donation: Donation;
  settings: WorkspaceSetting | null;
  onClose: () => void;
}) {
  const foundationName =
    settings?.foundationName || 'Yayasan Amanah Harapan Bangsa';
  const legalNumber =
    settings?.legalNumber || 'AHU-0014829.AH.01.04.Tahun 2024';
  const officeAddress =
    settings?.officeAddress ||
    'Jl. Kemang Timur Raya No. 24, Jakarta Selatan 12730';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl my-8 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 no-print">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Kwitansi Donasi Resmi
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak / Simpan PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup kwitansi"
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-8 space-y-6">
          <div className="flex items-start justify-between gap-4 pb-5 border-b border-slate-200">
            <div>
              <p className="font-display text-lg font-bold text-slate-900">
                {foundationName}
              </p>
              <p className="text-xs text-slate-500 mt-0.5 font-mono">
                SK Kemenkumham: {legalNumber}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">{officeAddress}</p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-xs text-slate-500">Nomor Kwitansi</p>
              <p className="font-mono text-sm font-semibold text-slate-900 mt-0.5">
                {donation.receiptCode}
              </p>
            </div>
          </div>

          <div className="space-y-3 text-sm">
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">Sudah Diterima Dari</span>
              <span className="font-semibold text-slate-900">
                {donation.donorName}
              </span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">Program / Kampanye</span>
              <span className="font-medium text-slate-900 text-right max-w-xs">
                {donation.campaignTitle}
              </span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">Tanggal Transaksi</span>
              <span className="font-mono text-slate-800 tabular-nums">
                {formatDateID(donation.donationDate)}
              </span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">Metode Pembayaran</span>
              <span className="text-slate-800">{donation.paymentMethod}</span>
            </div>
            {donation.notes && (
              <div className="flex justify-between py-2 border-b border-slate-100 gap-6">
                <span className="text-slate-500 shrink-0">Keterangan</span>
                <span className="text-slate-700 text-right">{donation.notes}</span>
              </div>
            )}
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 flex items-center justify-between">
            <span className="text-xs font-medium text-slate-600">
              Nominal Donasi Terverifikasi
            </span>
            <span className="font-mono text-xl font-bold text-teal-700 tabular-nums">
              {formatRupiah(donation.amount)}
            </span>
          </div>

          <p className="text-xs text-slate-500 leading-relaxed">
            Terima kasih atas kepercayaan dan kontribusi Anda. Dana yang dihimpun disalurkan secara transparan sesuai peruntukan program yayasan.
          </p>
        </div>
      </div>
    </div>
  );
}

// --- Confirm Delete Modal ---
export function ConfirmDeleteModal({
  title,
  message,
  onCancel,
  onConfirm,
}: {
  title: string;
  message: string;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);

  const handleConfirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
      onCancel();
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell title={title} onClose={onCancel} maxWidth="max-w-md">
      <p className="text-sm text-slate-600 leading-relaxed mb-6">{message}</p>
      <div className="flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
        >
          Batal
        </button>
        <button
          type="button"
          onClick={handleConfirm}
          disabled={busy}
          className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
        >
          {busy ? 'Menghapus...' : 'Ya, Hapus'}
        </button>
      </div>
    </ModalShell>
  );
}
