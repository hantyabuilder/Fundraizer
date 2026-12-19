import { useEffect, useState, type FormEvent } from 'react';
import { LogOut, Save } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { SCHEMA_LIMITS } from '../lib/validation';
import { saveWorkspaceSettings } from '../services/fundraisingService';
import type { WorkspaceSetting } from '../types/fundraising';

interface SettingsViewProps {
  settings: WorkspaceSetting | null;
}

export function SettingsView({ settings }: SettingsViewProps) {
  const { user, userProfile, isAdmin, signOut } = useAuth();
  const [foundationName, setFoundationName] = useState(
    settings?.foundationName || 'Yayasan Amanah Harapan Bangsa'
  );
  const [legalNumber, setLegalNumber] = useState(
    settings?.legalNumber || 'AHU-0014829.AH.01.04.Tahun 2024'
  );
  const [officeAddress, setOfficeAddress] = useState(
    settings?.officeAddress || ''
  );
  const [bankAccount, setBankAccount] = useState(settings?.bankAccount || '');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  useEffect(() => {
    if (settings) {
      setFoundationName(settings.foundationName);
      setLegalNumber(settings.legalNumber);
      setOfficeAddress(settings.officeAddress);
      setBankAccount(settings.bankAccount);
    }
  }, [settings]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    setFeedback(null);
    try {
      await saveWorkspaceSettings(user.uid, settings, {
        foundationName,
        legalNumber,
        officeAddress,
        bankAccount,
      });
      setFeedback({
        type: 'ok',
        text: 'Identitas yayasan berhasil disimpan dan akan tampil pada kwitansi resmi.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'Gagal menyimpan pengaturan yayasan.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="font-display text-base font-semibold text-slate-900">
          Profil & Legalitas Yayasan
        </h2>
        <p className="text-xs text-slate-500 mt-1 mb-6">
          Informasi ini dicetak secara otomatis pada kop kwitansi donasi resmi dan laporan yayasan.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Nama Resmi Yayasan
            </label>
            <input
              type="text"
              required
              minLength={SCHEMA_LIMITS.FOUNDATION_NAME_MIN}
              maxLength={SCHEMA_LIMITS.FOUNDATION_NAME_MAX}
              value={foundationName}
              onChange={(e) => setFoundationName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Nomor SK Kemenkumham / Akta Notaris
            </label>
            <input
              type="text"
              maxLength={SCHEMA_LIMITS.LEGAL_NUMBER_MAX}
              value={legalNumber}
              onChange={(e) => setLegalNumber(e.target.value)}
              placeholder="Contoh: AHU-0014829.AH.01.04.Tahun 2024"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Alamat Sekretariat Yayasan
            </label>
            <textarea
              rows={2}
              maxLength={SCHEMA_LIMITS.ADDRESS_MAX}
              value={officeAddress}
              onChange={(e) => setOfficeAddress(e.target.value)}
              placeholder="Jl. Kemang Timur Raya No. 24, Jakarta Selatan"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Rekening Resmi Penghimpunan
            </label>
            <input
              type="text"
              maxLength={SCHEMA_LIMITS.BANK_ACCOUNT_MAX}
              value={bankAccount}
              onChange={(e) => setBankAccount(e.target.value)}
              placeholder="Contoh: Bank Syariah Indonesia · 7129048821 a.n. Yayasan Amanah"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          {feedback && (
            <div
              className={`p-3 rounded-lg text-xs border ${
                feedback.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Pengaturan'}</span>
            </button>
          </div>
        </form>
      </div>

      <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 h-fit">
        <h2 className="font-display text-base font-semibold text-slate-900 mb-4">
          Akun Pengelola
        </h2>
        <div className="space-y-3 text-sm pb-5 border-b border-slate-100">
          <div>
            <p className="text-xs text-slate-500">Nama Lengkap</p>
            <p className="font-medium text-slate-900 mt-0.5">
              {userProfile?.displayName || '-'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Email Terverifikasi</p>
            <p className="font-mono text-xs text-slate-700 mt-0.5">
              {userProfile?.email || '-'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Peran Akses</p>
            <p className="font-medium text-teal-700 mt-0.5">
              {isAdmin ? 'Administrator Yayasan' : 'Staf Pengelola Fundraising'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={signOut}
          className="mt-5 w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Keluar dari Sesi</span>
        </button>
      </div>
    </div>
  );
}
