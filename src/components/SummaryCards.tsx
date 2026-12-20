import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  TrendingUp,
} from 'lucide-react';
import { formatRupiah } from '../utils/finance.ts';

interface SummaryCardsProps {
  totalPemasukan: number;
  totalPengeluaran: number;
  surplusDefisitBersih: number;
  marginLabaBersih: number;
  openAnomaliesCount: number;
  resolvedAnomaliesCount: number;
  hasData: boolean;
}

export function SummaryCards({
  totalPemasukan,
  totalPengeluaran,
  surplusDefisitBersih,
  marginLabaBersih,
  openAnomaliesCount,
  resolvedAnomaliesCount,
  hasData,
}: SummaryCardsProps) {
  const isPositiveNet = surplusDefisitBersih >= 0;

  return (
    <section
      aria-label="Ringkasan angka keuangan"
      className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3"
    >
      {/* Total Pemasukan */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>Total Pemasukan</span>
          <ArrowUpRight className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
        </div>
        <div className="text-lg font-mono font-semibold tabular-nums text-slate-900 truncate">
          {hasData ? formatRupiah(totalPemasukan) : 'Rp0'}
        </div>
        <div className="text-xs text-slate-500">
          {hasData ? 'Di luar transfer internal' : 'Menunggu proses agen'}
        </div>
      </div>

      {/* Total Pengeluaran */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>Total Pengeluaran</span>
          <ArrowDownRight className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
        </div>
        <div className="text-lg font-mono font-semibold tabular-nums text-slate-900 truncate">
          {hasData ? formatRupiah(totalPengeluaran) : 'Rp0'}
        </div>
        <div className="text-xs text-slate-500">
          {hasData ? 'HPP dan beban operasional' : 'Menunggu proses agen'}
        </div>
      </div>

      {/* Surplus / Defisit Bersih */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>Surplus / Defisit Bersih</span>
          <TrendingUp
            className={`w-3.5 h-3.5 ${
              !hasData
                ? 'text-slate-400'
                : isPositiveNet
                ? 'text-emerald-700'
                : 'text-red-600'
            }`}
            aria-hidden="true"
          />
        </div>
        <div
          className={`text-lg font-mono font-semibold tabular-nums truncate ${
            !hasData
              ? 'text-slate-900'
              : isPositiveNet
              ? 'text-emerald-700'
              : 'text-red-700'
          }`}
        >
          {hasData ? formatRupiah(surplusDefisitBersih, true) : 'Rp0'}
        </div>
        <div className="text-xs text-slate-500 font-mono tabular-nums">
          {hasData ? `Margin bersih ${marginLabaBersih}%` : 'Menunggu proses agen'}
        </div>
      </div>

      {/* Jumlah Anomali Terdeteksi */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>Anomali Terdeteksi</span>
          <AlertTriangle
            className={`w-3.5 h-3.5 ${
              !hasData
                ? 'text-slate-400'
                : openAnomaliesCount > 0
                ? 'text-amber-600'
                : 'text-emerald-700'
            }`}
            aria-hidden="true"
          />
        </div>
        <div
          className={`text-lg font-mono font-semibold tabular-nums ${
            !hasData
              ? 'text-slate-900'
              : openAnomaliesCount > 0
              ? 'text-amber-700'
              : 'text-emerald-700'
          }`}
        >
          {hasData ? `${openAnomaliesCount} aktif` : '0 aktif'}
        </div>
        <div className="text-xs text-slate-500">
          {hasData
            ? resolvedAnomaliesCount > 0
              ? `${resolvedAnomaliesCount} sudah diklarifikasi`
              : openAnomaliesCount === 0
              ? 'Semua transaksi bersih'
              : 'Perlu ditinjau di tab Audit'
            : 'Menunggu proses agen'}
        </div>
      </div>
    </section>
  );
}
