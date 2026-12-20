import type { Agent3Result } from '../types.ts';
import { formatRupiah } from '../utils/finance.ts';

interface Agent3StatementViewProps {
  result: Agent3Result;
}

export function Agent3StatementView({ result }: Agent3StatementViewProps) {
  const maxExpense = Math.max(
    ...result.rincianPengeluaran.map((r) => r.nominal),
    1
  );

  return (
    <div className="flex flex-col gap-6">
      {/* Header Summary */}
      <div className="pb-3 border-b border-slate-100 space-y-1">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span>Agen 3: Laporan Arus Kas &amp; Laba Rugi Sederhana</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            Margin bersih {result.marginLabaBersih}%
          </span>
        </div>
        <p className="text-sm text-slate-700 leading-relaxed max-w-3xl">
          {result.ringkasanEksekutif}
        </p>
      </div>

      {/* Two side-by-side structured statements */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-stretch">
        {/* Laporan Laba Rugi Sederhana */}
        <div className="border border-slate-200 rounded-lg overflow-hidden bg-white flex flex-col">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900">
              Laporan Laba Rugi Sederhana
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Tidak memasukkan perpindahan dana / transfer internal
            </p>
          </div>
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-xs border-collapse">
              <tbody className="divide-y divide-slate-100">
                <tr className="bg-slate-50/40 font-semibold text-slate-700">
                  <td className="py-2 px-4">Pendapatan</td>
                  <td className="py-2 px-4 text-right w-36">Nilai (Rp)</td>
                </tr>
                {result.rincianPemasukan.length === 0 ? (
                  <tr>
                    <td className="py-2 px-4 text-slate-500">Belum ada pemasukan</td>
                    <td className="py-2 px-4 text-right font-mono tabular-nums">Rp0</td>
                  </tr>
                ) : (
                  result.rincianPemasukan.map((row) => (
                    <tr key={row.kategori}>
                      <td className="py-2 px-4 pl-6 text-slate-700">
                        {row.kategori}{' '}
                        <span className="text-slate-400">
                          ({row.jumlahTransaksi}x)
                        </span>
                      </td>
                      <td className="py-2 px-4 text-right font-mono tabular-nums text-emerald-700">
                        {formatRupiah(row.nominal)}
                      </td>
                    </tr>
                  ))
                )}
                <tr className="font-semibold text-slate-900 bg-slate-50/50">
                  <td className="py-2.5 px-4">Total Pemasukan</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                    {formatRupiah(result.totalPemasukan)}
                  </td>
                </tr>

                <tr className="bg-slate-50/40 font-semibold text-slate-700">
                  <td className="py-2 px-4" colSpan={2}>
                    Beban &amp; Pengeluaran
                  </td>
                </tr>
                <tr>
                  <td className="py-2 px-4 pl-6 text-slate-700">
                    Bahan Baku / HPP
                  </td>
                  <td className="py-2 px-4 text-right font-mono tabular-nums text-slate-800">
                    {formatRupiah(-result.totalHPP)}
                  </td>
                </tr>
                <tr className="font-semibold text-slate-900 bg-emerald-50/30">
                  <td className="py-2 px-4">Laba Kotor</td>
                  <td className="py-2 px-4 text-right font-mono tabular-nums">
                    {formatRupiah(result.labaKotor)}
                  </td>
                </tr>
                {result.rincianPengeluaran
                  .filter((r) => r.kategori !== 'Bahan Baku/HPP')
                  .map((row) => (
                    <tr key={row.kategori}>
                      <td className="py-2 px-4 pl-6 text-slate-700">
                        {row.kategori}{' '}
                        <span className="text-slate-400">
                          ({row.jumlahTransaksi}x)
                        </span>
                      </td>
                      <td className="py-2 px-4 text-right font-mono tabular-nums text-slate-800">
                        {formatRupiah(-row.nominal)}
                      </td>
                    </tr>
                  ))}
                <tr className="font-semibold text-slate-900 bg-slate-50/50">
                  <td className="py-2.5 px-4">Total Beban Operasional</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                    {formatRupiah(-result.totalBebanOperasional)}
                  </td>
                </tr>

                <tr className="bg-slate-900 text-white font-semibold">
                  <td className="py-3 px-4">
                    Surplus / Defisit Bersih
                    <span className="block text-[11px] font-normal text-slate-300 mt-0.5">
                      Margin laba bersih {result.marginLabaBersih}%
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-sm">
                    {formatRupiah(result.surplusDefisitBersih, true)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Laporan Arus Kas & Rekonsiliasi Saldo */}
        <div className="flex flex-col gap-5">
          <div className="border border-slate-200 rounded-lg overflow-hidden bg-white">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">
                Laporan Arus Kas &amp; Rekonsiliasi Saldo
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Pergerakan kas riil termasuk transfer antar rekening
              </p>
            </div>
            <table className="w-full text-xs border-collapse">
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-2.5 px-4 text-slate-700">Saldo Awal Periode</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                    {formatRupiah(result.saldoAwal)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 text-slate-700">
                    Kas Masuk dari Pendapatan
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-700">
                    {formatRupiah(result.totalPemasukan, true)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 text-slate-700">
                    Kas Keluar untuk HPP &amp; Operasional
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-800">
                    {formatRupiah(-result.totalPengeluaran)}
                  </td>
                </tr>
                <tr className="bg-slate-50/60 font-medium text-slate-900">
                  <td className="py-2.5 px-4">Arus Kas Bersih Operasi</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                    {formatRupiah(result.arusKasBersihOperasi, true)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 text-slate-700">
                    Transfer Internal Masuk
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                    {formatRupiah(result.totalTransferInternalMasuk)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 text-slate-700">
                    Transfer Internal Keluar
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                    {formatRupiah(-result.totalTransferInternalKeluar)}
                  </td>
                </tr>
                <tr className="bg-emerald-50/60 font-semibold text-slate-900">
                  <td className="py-3 px-4">Saldo Akhir Perhitungan</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-sm text-emerald-800">
                    {formatRupiah(result.saldoAkhir)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Visual Expense Breakdown Bars */}
          <div className="border border-slate-200 rounded-lg p-4 bg-white flex-1">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              Komposisi Pengeluaran per Kategori
            </h3>
            <div className="space-y-3">
              {result.rincianPengeluaran.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Belum ada data pengeluaran operasional.
                </p>
              ) : (
                result.rincianPengeluaran.map((row) => {
                  const widthPct = Math.max(4, Math.round((row.nominal / maxExpense) * 100));
                  return (
                    <div key={row.kategori} className="space-y-1">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="font-medium text-slate-700 truncate">
                          {row.kategori}
                        </span>
                        <span className="font-mono tabular-nums text-slate-600 shrink-0">
                          {formatRupiah(row.nominal)} · {row.persentase}%
                        </span>
                      </div>
                      <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-600 rounded-full transition-all duration-300"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Accounting notes */}
      {result.catatanAkuntansi.length > 0 && (
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
          <h3 className="text-xs font-semibold text-slate-800 mb-2">
            Catatan Akuntansi Agen 3
          </h3>
          <ul className="space-y-1.5 text-xs text-slate-600 leading-relaxed list-disc pl-4">
            {result.catatanAkuntansi.map((note, idx) => (
              <li key={idx}>{note}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
