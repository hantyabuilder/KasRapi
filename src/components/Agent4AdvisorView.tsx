import { CheckSquare, Loader2, RefreshCw } from 'lucide-react';
import type { Agent4Result } from '../types.ts';
import { formatRupiah } from '../utils/finance.ts';

interface Agent4AdvisorViewProps {
  result: Agent4Result;
  isRefreshing: boolean;
  onRefresh: () => void;
  isStale: boolean;
}

export function Agent4AdvisorView({
  result,
  isRefreshing,
  onRefresh,
  isStale,
}: Agent4AdvisorViewProps) {
  const healthColor =
    result.statusKesehatan === 'Sehat'
      ? 'text-emerald-700'
      : result.statusKesehatan === 'Waspada'
      ? 'text-amber-700'
      : 'text-red-700';

  return (
    <div className="flex flex-col gap-5">
      {/* Executive Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>Agen 4: Penasihat Kesehatan Kas &amp; Persiapan Pajak</span>
            <span aria-hidden="true">·</span>
            <span className={`font-semibold ${healthColor}`}>
              Status Kas: {result.statusKesehatan}
            </span>
          </div>
          <p className="text-sm text-slate-800 leading-relaxed max-w-3xl">
            {result.ringkasanKesehatan}
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start disabled:opacity-60 ${
            isStale
              ? 'bg-emerald-700 text-white border-emerald-700 hover:bg-emerald-800'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
          }`}
        >
          {isRefreshing ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>{isStale ? 'Perbarui Analisis' : 'Segarkan Saran'}</span>
        </button>
      </div>

      {/* Key Indicators */}
      {result.indikatorUtama.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {result.indikatorUtama.map((ind, idx) => (
            <div
              key={idx}
              className="bg-slate-50 border border-slate-200 rounded-lg p-3.5"
            >
              <div className="text-xs text-slate-500">{ind.label}</div>
              <div className="text-base font-mono font-semibold tabular-nums text-slate-900 mt-1">
                {ind.nilai}
              </div>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                {ind.penjelasan}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Two-column detailed advisor grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-stretch">
        {/* Top 3 Expense Savings */}
        <div className="border border-slate-200 rounded-lg p-4 bg-white flex flex-col gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              3 Pos Pengeluaran Terbesar untuk Dihemat
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Fokus efisiensi yang paling berdampak pada arus kas bulanan
            </p>
          </div>
          <div className="divide-y divide-slate-100">
            {result.tigaPosPengeluaranTerbesar.map((tip, idx) => (
              <div key={idx} className="py-3 first:pt-1 last:pb-0 space-y-1">
                <div className="flex items-baseline justify-between gap-2">
                  <div className="text-sm font-semibold text-slate-900">
                    {idx + 1}. {tip.kategori}
                  </div>
                  <div className="text-xs font-mono tabular-nums text-slate-700 whitespace-nowrap shrink-0">
                    {formatRupiah(tip.nominal)} · {tip.persentase}%
                  </div>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {tip.saranPenghematan}
                </p>
                <div className="text-xs font-medium text-emerald-700">
                  Potensi penghematan sekitar {tip.potensiHematPersen}% per bulan
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Tax Readiness */}
        <div className="border border-slate-200 rounded-lg p-4 bg-white flex flex-col gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Kesiapan Pencatatan Pajak
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {result.kesiapanPajak.estimasiSkema}
            </p>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-3 flex items-center justify-between gap-3">
            <span className="text-xs text-slate-600">
              Estimasi Pajak Bulanan
            </span>
            <span className="text-base font-mono font-semibold tabular-nums text-slate-900">
              {formatRupiah(result.kesiapanPajak.estimasiPajakBulanan)}
            </span>
          </div>

          <ul className="space-y-1.5 text-xs text-slate-600 leading-relaxed list-disc pl-4">
            {result.kesiapanPajak.catatanPersiapan.map((note, idx) => (
              <li key={idx}>{note}</li>
            ))}
          </ul>

          {result.kesiapanPajak.daftarChecklist.length > 0 && (
            <div className="pt-2 border-t border-slate-100 space-y-1.5">
              <div className="text-xs font-semibold text-slate-800">
                Checklist Arsip Bulanan
              </div>
              <ul className="space-y-1.5 text-xs text-slate-600">
                {result.kesiapanPajak.daftarChecklist.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckSquare
                      className="w-3.5 h-3.5 text-emerald-700 mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Action Plan */}
      {result.rencanaTindakan.length > 0 && (
        <div className="bg-emerald-50/40 border border-emerald-200/80 rounded-lg p-4">
          <h3 className="text-xs font-semibold text-emerald-900 mb-2">
            Saran Tindakan Praktis Minggu Ini
          </h3>
          <ol className="space-y-1.5 text-xs text-slate-700 leading-relaxed list-decimal pl-4">
            {result.rencanaTindakan.map((step, idx) => (
              <li key={idx}>{step}</li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
