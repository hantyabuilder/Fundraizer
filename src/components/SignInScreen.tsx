import { ArrowRight, BarChart3, FileCheck2, ShieldCheck, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { GENERATED_CAMPAIGN_IMAGES } from '../services/fundraisingService';
import { CampaignImage } from './CampaignImage';

export function SignInScreen() {
  const { signInWithGoogle, authBusy, authError } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            AmanahFund
          </span>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a
              href="#fitur"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Kapabilitas
            </a>
            <a
              href="#transparansi"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Transparansi
            </a>
          </nav>
          <button
            type="button"
            onClick={signInWithGoogle}
            disabled={authBusy}
            className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {authBusy ? 'Menghubungkan...' : 'Masuk dengan Google'}
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-[1200px] w-full mx-auto px-6 py-12 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium text-teal-700 mb-3">
              Sistem Manajemen Fundraising Yayasan
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-[1.15] text-balance mb-5">
              Kelola penghimpunan dana, data donatur, dan penyaluran program secara akuntabel.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed mb-8 max-w-xl">
              Satu ruang kerja terstruktur bagi pengurus yayasan untuk memantau capaian kampanye, mencatat transaksi donasi beserta kwitansi resmi, serta melaporkan realisasi penyaluran dana kepada penerima manfaat.
            </p>

            {authError && (
              <div className="mb-5 p-3.5 rounded-lg border border-red-200 bg-red-50 text-sm text-red-700">
                {authError}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={signInWithGoogle}
                disabled={authBusy}
                className="inline-flex items-center gap-2.5 px-5 py-3 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                <span>{authBusy ? 'Membuka Google...' : 'Masuk ke Workspace Yayasan'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-2 gap-4">
            <div className="col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <CampaignImage
                src={GENERATED_CAMPAIGN_IMAGES[0]}
                alt="Program pendidikan dasar yayasan di pelosok"
                category="Pendidikan"
                className="w-full h-52 object-cover"
              />
              <div className="p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-500">Program Unggulan · Pendidikan</p>
                  <p className="font-display text-sm font-semibold text-slate-900 mt-0.5">
                    Beasiswa Sekolah Dasar Pelosok Nusantara
                  </p>
                </div>
                <span className="font-mono text-sm font-semibold text-teal-700 tabular-nums shrink-0">
                  57% tercapai
                </span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <CampaignImage
                src={GENERATED_CAMPAIGN_IMAGES[1]}
                alt="Program pembangunan sumur air bersih desa"
                category="Air Bersih"
                className="w-full h-36 object-cover"
              />
              <div className="p-3.5">
                <p className="text-xs text-slate-500">Air Bersih</p>
                <p className="font-display text-sm font-semibold text-slate-900 mt-0.5 line-clamp-1">
                  Sumur Desa Sejahtera
                </p>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <CampaignImage
                src={GENERATED_CAMPAIGN_IMAGES[2]}
                alt="Layanan klinik keliling gratis untuk lansia"
                category="Kesehatan"
                className="w-full h-36 object-cover"
              />
              <div className="p-3.5">
                <p className="text-xs text-slate-500">Kesehatan</p>
                <p className="font-display text-sm font-semibold text-slate-900 mt-0.5 line-clamp-1">
                  Klinik Keliling Lansia
                </p>
              </div>
            </div>
          </div>
        </div>

        <section id="fitur" className="mt-16 pt-12 border-t border-slate-200">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <BarChart3 className="w-5 h-5 text-teal-700 mb-3" strokeWidth={1.75} />
              <h2 className="font-display text-base font-semibold text-slate-900 mb-1.5">
                Manajemen Kampanye
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Pantau target, progres penerimaan dana, dan batas waktu setiap program secara real-time.
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <Users className="w-5 h-5 text-teal-700 mb-3" strokeWidth={1.75} />
              <h2 className="font-display text-base font-semibold text-slate-900 mb-1.5">
                CRM Donatur Terisolasi
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Kelola profil donatur individu, korporasi, dan komunitas lengkap dengan riwayat kontribusi.
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <FileCheck2 className="w-5 h-5 text-teal-700 mb-3" strokeWidth={1.75} />
              <h2 className="font-display text-base font-semibold text-slate-900 mb-1.5">
                Kwitansi & Ekspor CSV
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Verifikasi donasi masuk, cetak kwitansi resmi yayasan, dan unduh laporan akuntansi CSV.
              </p>
            </div>
            <div id="transparansi" className="bg-white border border-slate-200 rounded-xl p-5">
              <ShieldCheck className="w-5 h-5 text-teal-700 mb-3" strokeWidth={1.75} />
              <h2 className="font-display text-base font-semibold text-slate-900 mb-1.5">
                Audit Penyaluran Dana
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Catat pengajuan hingga realisasi penyaluran untuk menjaga akuntabilitas sisa saldo program.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
