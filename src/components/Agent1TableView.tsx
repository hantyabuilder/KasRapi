import { useMemo, useState } from 'react';
import { MessageSquare, Search, Trash2 } from 'lucide-react';
import {
  ACCOUNTING_CATEGORIES,
  type AccountingCategory,
  type Agent1Result,
} from '../types.ts';
import { formatRupiah, formatTanggalIndo } from '../utils/finance.ts';

interface Agent1TableViewProps {
  result: Agent1Result;
  onUpdateCategory: (txId: string, category: AccountingCategory) => void;
  onDeleteTransaction: (txId: string) => void;
  onAskChat: (prompt: string) => void;
}

export function Agent1TableView({
  result,
  onUpdateCategory,
  onDeleteTransaction,
  onAskChat,
}: Agent1TableViewProps) {
  const [search, setSearch] = useState('');
  const [tipeFilter, setTipeFilter] = useState<'semua' | 'kredit' | 'debet'>('semua');
  const [categoryFilter, setCategoryFilter] = useState<string>('semua');
  const [showOriginal, setShowOriginal] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return result.transaksi.filter((tx) => {
      if (tipeFilter !== 'semua' && tx.tipe !== tipeFilter) return false;
      if (categoryFilter !== 'semua' && tx.kategori !== categoryFilter) return false;
      if (!q) return true;
      return (
        tx.id.toLowerCase().includes(q) ||
        tx.keteranganBersih.toLowerCase().includes(q) ||
        tx.keteranganAsli.toLowerCase().includes(q) ||
        tx.kategori.toLowerCase().includes(q) ||
        tx.tanggal.includes(q)
      );
    });
  }, [result.transaksi, search, tipeFilter, categoryFilter]);

  const totalMasukFiltered = useMemo(
    () =>
      filtered
        .filter((t) => t.tipe === 'kredit')
        .reduce((sum, t) => sum + t.nominal, 0),
    [filtered]
  );

  const totalKeluarFiltered = useMemo(
    () =>
      filtered
        .filter((t) => t.tipe === 'debet')
        .reduce((sum, t) => sum + t.nominal, 0),
    [filtered]
  );

  return (
    <div className="flex flex-col gap-4">
      {/* Header Summary */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 pb-3 border-b border-slate-100">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>Agen 1: Pengurai &amp; Pengelompok Transaksi</span>
            <span aria-hidden="true">·</span>
            <span>Periode {result.periodeTerdeteksi}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{result.transaksi.length} baris</span>
          </div>
          <p className="text-sm text-slate-700 leading-relaxed max-w-3xl">
            {result.ringkasanPenguraian}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowOriginal((v) => !v)}
          className="text-xs font-medium text-emerald-700 hover:text-emerald-800 whitespace-nowrap shrink-0 cursor-pointer self-start"
        >
          {showOriginal ? 'Tampilkan keterangan rapi' : 'Tampilkan teks asli bank'}
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Segmented filter buttons */}
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                ['semua', 'Semua'],
                ['kredit', 'Uang Masuk'],
                ['debet', 'Uang Keluar'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setTipeFilter(val)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tipeFilter === val
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter kategori akuntansi"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="text-xs rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          >
            <option value="semua">Semua Kategori</option>
            {ACCOUNTING_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="relative w-full md:w-64">
          <Search
            className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari keterangan atau tanggal..."
            className="w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto border border-slate-200 rounded-lg ledger-scroll">
        <table className="w-full text-left border-collapse min-w-[780px]">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <th className="py-2.5 px-3 w-20">ID</th>
              <th className="py-2.5 px-3 w-28">Tanggal</th>
              <th className="py-2.5 px-3">Keterangan</th>
              <th className="py-2.5 px-3 w-48">Kategori</th>
              <th className="py-2.5 px-3 text-right w-32">Masuk (Kredit)</th>
              <th className="py-2.5 px-3 text-right w-32">Keluar (Debet)</th>
              <th className="py-2.5 px-3 text-right w-20">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 px-4 text-center text-slate-500">
                  Tidak ada transaksi yang sesuai dengan filter pencarian.
                </td>
              </tr>
            ) : (
              filtered.map((tx) => (
                <tr
                  key={tx.id}
                  className={`transition-colors hover:bg-slate-50/80 ${
                    tx.perluKlarifikasi ? 'bg-amber-50/40' : 'bg-white'
                  }`}
                >
                  <td className="py-2.5 px-3 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                    {tx.id}
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {formatTanggalIndo(tx.tanggal)}
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="font-medium text-slate-900 leading-snug">
                      {showOriginal ? tx.keteranganAsli : tx.keteranganBersih}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                      {tx.perluKlarifikasi ? (
                        <span className="text-amber-700 font-medium">
                          Perlu klarifikasi ·{' '}
                        </span>
                      ) : tx.statusKlarifikasi === 'sudah_diklarifikasi' ? (
                        <span className="text-emerald-700 font-medium">
                          Terklarifikasi ·{' '}
                        </span>
                      ) : null}
                      <span>{tx.catatanAgen}</span>
                    </div>
                  </td>
                  <td className="py-2.5 px-3">
                    <select
                      aria-label={`Ubah kategori ${tx.id}`}
                      value={tx.kategori}
                      onChange={(e) =>
                        onUpdateCategory(tx.id, e.target.value as AccountingCategory)
                      }
                      className="w-full text-xs rounded-md border border-slate-200 bg-white px-2 py-1 text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 cursor-pointer"
                    >
                      {ACCOUNTING_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700 whitespace-nowrap">
                    {tx.tipe === 'kredit' ? formatRupiah(tx.nominal) : '-'}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                    {tx.tipe === 'debet' ? formatRupiah(tx.nominal) : '-'}
                  </td>
                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          onAskChat(
                            `Transaksi ${tx.id} tanggal ${tx.tanggal} sebesar ${formatRupiah(
                              tx.nominal
                            )} (${tx.keteranganBersih}) ini sebenarnya untuk `
                          )
                        }
                        title="Klarifikasi di chat"
                        aria-label={`Klarifikasi transaksi ${tx.id} di chat`}
                        className="p-1 text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 rounded transition-colors cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTransaction(tx.id)}
                        title="Hapus baris transaksi"
                        aria-label={`Hapus transaksi ${tx.id}`}
                        className="p-1 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
          <tfoot>
            <tr className="bg-slate-50 border-t border-slate-200 text-xs font-semibold text-slate-900">
              <td colSpan={4} className="py-2.5 px-3">
                Subtotal ({filtered.length} transaksi ditampilkan)
              </td>
              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700 whitespace-nowrap">
                {formatRupiah(totalMasukFiltered)}
              </td>
              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                {formatRupiah(totalKeluarFiltered)}
              </td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
