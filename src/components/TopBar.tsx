import { Download } from 'lucide-react';
import type { AgentId } from '../types.ts';

interface TopBarProps {
  activeTab: AgentId;
  onSelectTab: (tab: AgentId) => void;
  onScrollToChat: () => void;
  onDownloadReport: () => void;
  canDownload: boolean;
}

export function TopBar({
  activeTab,
  onSelectTab,
  onScrollToChat,
  onDownloadReport,
  canDownload,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
        >
          KasRapi
        </a>

        {/* Zone 2: 4 concise single-line nav links */}
        <nav
          aria-label="Navigasi utama"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
        >
          <button
            type="button"
            onClick={() => onSelectTab(1)}
            className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
              activeTab === 1
                ? 'text-slate-900 border-emerald-600'
                : 'border-transparent hover:text-slate-900 hover:border-slate-300'
            }`}
          >
            Transaksi
          </button>
          <button
            type="button"
            onClick={() => onSelectTab(2)}
            className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
              activeTab === 2
                ? 'text-slate-900 border-emerald-600'
                : 'border-transparent hover:text-slate-900 hover:border-slate-300'
            }`}
          >
            Audit
          </button>
          <button
            type="button"
            onClick={() => onSelectTab(3)}
            className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
              activeTab === 3
                ? 'text-slate-900 border-emerald-600'
                : 'border-transparent hover:text-slate-900 hover:border-slate-300'
            }`}
          >
            Laporan
          </button>
          <button
            type="button"
            onClick={() => onSelectTab(4)}
            className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
              activeTab === 4
                ? 'text-slate-900 border-emerald-600'
                : 'border-transparent hover:text-slate-900 hover:border-slate-300'
            }`}
          >
            Pajak &amp; Kas
          </button>
          <button
            type="button"
            onClick={onScrollToChat}
            className="whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:text-slate-900 hover:border-slate-300 transition-colors"
          >
            Chatbox
          </button>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onDownloadReport}
            disabled={!canDownload}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 ${
              canDownload
                ? 'bg-emerald-700 text-white hover:bg-emerald-800 cursor-pointer'
                : 'bg-slate-100 text-slate-400 cursor-not-allowed'
            }`}
          >
            <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Unduh Laporan</span>
          </button>
        </div>
      </div>
    </header>
  );
}
