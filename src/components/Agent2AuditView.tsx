import {
  AlertTriangle,
  CheckCircle2,
  Info,
  MessageSquare,
  ShieldAlert,
} from 'lucide-react';
import type { Agent2Result, AuditFinding } from '../types.ts';
import { formatRupiah } from '../utils/finance.ts';

interface Agent2AuditViewProps {
  result: Agent2Result;
  saldoAwal: number;
  onToggleResolve: (findingId: string) => void;
  onAskChat: (prompt: string) => void;
}

const SEVERITY_LABEL: Record<AuditFinding['severity'], string> = {
  red_flag: 'Red Flag',
  perlu_klarifikasi: 'Perlu Klarifikasi',
  peringatan: 'Peringatan',
};

const KIND_LABEL: Record<AuditFinding['jenis'], string> = {
  duplikat: 'Potensi Duplikat',
  anomali_nominal: 'Lonjakan Nominal',
  selisih_saldo: 'Selisih Saldo',
  tanpa_keterangan: 'Keterangan Belum Jelas',
  kategori_meragukan: 'Konfirmasi Kategori',
};

export function Agent2AuditView({
  result,
  saldoAwal,
  onToggleResolve,
  onAskChat,
}: Agent2AuditViewProps) {
  const openFindings = result.temuan.filter((t) => !t.resolved);
  const resolvedFindings = result.temuan.filter((t) => t.resolved);

  return (
    <div className="flex flex-col gap-5">
      {/* Header Summary */}
      <div className="pb-3 border-b border-slate-100 space-y-1">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span>Agen 2: Detektor Anomali &amp; Rekonsiliasi</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            {openFindings.length} temuan aktif
          </span>
          {resolvedFindings.length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-700 font-mono tabular-nums">
                {resolvedFindings.length} selesai
              </span>
            </>
          )}
        </div>
        <p className="text-sm text-slate-700 leading-relaxed max-w-3xl">
          {result.ringkasanAudit}
        </p>
      </div>

      {/* Balance Reconciliation Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 border border-slate-200 rounded-lg p-4">
        <div>
          <div className="text-xs text-slate-500">Saldo Awal Periode</div>
          <div className="text-sm font-mono font-semibold tabular-nums text-slate-900 mt-0.5">
            {formatRupiah(saldoAwal)}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Saldo Akhir Perhitungan</div>
          <div className="text-sm font-mono font-semibold tabular-nums text-slate-900 mt-0.5">
            {formatRupiah(result.saldoAkhirHitung)}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">
            {result.saldoAkhirTercatat !== null
              ? 'Selisih vs Saldo Bank'
              : 'Status Rekonsiliasi Saldo'}
          </div>
          {result.saldoAkhirTercatat !== null && result.selisihSaldo !== null ? (
            <div
              className={`text-sm font-mono font-semibold tabular-nums mt-0.5 ${
                result.selisihSaldo === 0 ? 'text-emerald-700' : 'text-red-700'
              }`}
            >
              {result.selisihSaldo === 0
                ? 'Cocok (Rp0)'
                : formatRupiah(result.selisihSaldo, true)}
            </div>
          ) : (
            <div className="text-xs text-slate-500 mt-1">
              Masukkan saldo akhir bank di panel kiri untuk cek selisih.
            </div>
          )}
        </div>
      </div>

      {/* Findings List */}
      {result.temuan.length === 0 ? (
        <div className="py-10 px-4 text-center border border-slate-200 rounded-lg bg-emerald-50/30">
          <CheckCircle2
            className="w-7 h-7 text-emerald-700 mx-auto mb-2"
            aria-hidden="true"
          />
          <p className="text-sm font-semibold text-slate-900">
            Tidak ditemukan anomali atau duplikat
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Seluruh baris transaksi tampak konsisten dan siap digunakan untuk laporan.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden bg-white">
          {result.temuan.map((item) => {
            const isRed = item.severity === 'red_flag';
            const isClarify = item.severity === 'perlu_klarifikasi';
            return (
              <div
                key={item.id}
                className={`p-4 flex flex-col gap-2.5 transition-colors ${
                  item.resolved ? 'bg-slate-50/70 opacity-80' : 'bg-white'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="mt-0.5 shrink-0">
                      {item.resolved ? (
                        <CheckCircle2
                          className="w-4 h-4 text-emerald-700"
                          aria-hidden="true"
                        />
                      ) : isRed ? (
                        <ShieldAlert
                          className="w-4 h-4 text-red-600"
                          aria-hidden="true"
                        />
                      ) : isClarify ? (
                        <Info
                          className="w-4 h-4 text-amber-600"
                          aria-hidden="true"
                        />
                      ) : (
                        <AlertTriangle
                          className="w-4 h-4 text-slate-500"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                        <span
                          className={`font-semibold ${
                            item.resolved
                              ? 'text-emerald-700'
                              : isRed
                              ? 'text-red-700'
                              : isClarify
                              ? 'text-amber-700'
                              : 'text-slate-700'
                          }`}
                        >
                          {item.resolved ? 'Terselesaikan' : SEVERITY_LABEL[item.severity]}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="text-slate-500">{KIND_LABEL[item.jenis]}</span>
                        {item.transactionIds.length > 0 && (
                          <>
                            <span aria-hidden="true" className="text-slate-300">
                              ·
                            </span>
                            <span className="font-mono text-slate-500">
                              {item.transactionIds.join(', ')}
                            </span>
                          </>
                        )}
                      </div>
                      <h3 className="text-sm font-semibold text-slate-900 mt-1">
                        {item.judul}
                      </h3>
                    </div>
                  </div>

                  <div className="text-sm font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap shrink-0 sm:pl-4">
                    {item.nominalTerkait > 0 ? formatRupiah(item.nominalTerkait) : '-'}
                  </div>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed pl-6.5">
                  {item.deskripsi}
                </p>

                <div className="pl-6.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-1">
                  <div className="text-xs text-slate-500">
                    {item.resolved && item.catatanResolusi ? (
                      <span className="text-emerald-700">
                        Catatan resolusi: {item.catatanResolusi}
                      </span>
                    ) : (
                      <span>Saran: {item.saranTindakan}</span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {!item.resolved && (
                      <button
                        type="button"
                        onClick={() =>
                          onAskChat(
                            item.jenis === 'duplikat'
                              ? `Mengenai temuan "${item.judul}" (${item.transactionIds.join(
                                  ', '
                                )}): salah satunya memang transaksi ganda, tolong hapus duplikatnya dan perbarui laporan.`
                              : item.jenis === 'tanpa_keterangan'
                              ? `Transaksi ${item.transactionIds.join(
                                  ', '
                                )} sebesar ${formatRupiah(
                                  item.nominalTerkait
                                )} itu sebenarnya adalah `
                              : `Saya sudah memeriksa temuan "${item.judul}". Transaksi ini valid, tolong tandai selesai.`
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Klarifikasi di Chat</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onToggleResolve(item.id)}
                      className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {item.resolved ? 'Buka lagi' : 'Tandai selesai'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
