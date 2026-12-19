import { Component, type ErrorInfo, type ReactNode } from 'react';
import { FIREBASE_CONSOLE_UPGRADE_URL } from '../lib/firebase';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
  isQuotaError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
    isQuotaError: false,
  };

  public static getDerivedStateFromError(error: Error): State {
    const raw = error.message || 'Terjadi kesalahan pada aplikasi.';
    let parsedMessage = raw;
    try {
      const parsed = JSON.parse(raw) as { error?: string; operationType?: string; path?: string };
      if (parsed && typeof parsed.error === 'string') {
        parsedMessage = `${parsed.error}${parsed.path ? ` (${parsed.operationType ?? 'op'} · ${parsed.path})` : ''}`;
      }
    } catch {
      // Keep original message if not JSON
    }
    const isQuotaError =
      parsedMessage.includes('Quota exceeded') ||
      parsedMessage.includes('Free daily');
    return {
      hasError: true,
      message: parsedMessage,
      isQuotaError,
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught error:', error, errorInfo);
  }

  private handleReload = () => {
    this.setState({ hasError: false, message: '', isQuotaError: false });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-8">
            <p className="text-xs font-medium text-red-700 mb-2">
              Gangguan Layanan Data
            </p>
            <h1 className="font-display text-2xl font-semibold text-slate-900 mb-3">
              {this.state.isQuotaError
                ? 'Kuota Harian Database Tercapai'
                : 'Terjadi Kendala Koneksi'}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed mb-4">
              {this.state.isQuotaError
                ? 'Batas baca/tulis harian paket gratis Firestore telah tercapai. Kuota akan direset keesokan hari (tengah malam waktu Pasifik), atau Anda dapat meningkatkan paket database.'
                : 'Sistem mendeteksi kesalahan saat memproses permintaan database. Muat ulang halaman untuk memulihkan sesi Anda.'}
            </p>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 mb-6">
              <p className="font-mono text-xs text-slate-700 break-words">
                {this.state.message}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={this.handleReload}
                className="px-4 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
              >
                Muat Ulang Aplikasi
              </button>
              {this.state.isQuotaError && (
                <a
                  href={FIREBASE_CONSOLE_UPGRADE_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-2.5 text-sm font-medium text-slate-700 border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  Buka Konsol Firebase
                </a>
              )}
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
