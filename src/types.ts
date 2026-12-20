export type AccountingCategory =
  | 'Penjualan/Pendapatan'
  | 'Bahan Baku/HPP'
  | 'Operasional & Listrik'
  | 'Gaji/Upah'
  | 'Transportasi'
  | 'Pemasaran'
  | 'Transfer Internal';

export const ACCOUNTING_CATEGORIES: AccountingCategory[] = [
  'Penjualan/Pendapatan',
  'Bahan Baku/HPP',
  'Operasional & Listrik',
  'Gaji/Upah',
  'Transportasi',
  'Pemasaran',
  'Transfer Internal',
];

export type TransactionType = 'kredit' | 'debet';

export interface ParsedTransaction {
  id: string;
  tanggal: string;
  keteranganAsli: string;
  keteranganBersih: string;
  tipe: TransactionType;
  nominal: number;
  kategori: AccountingCategory;
  catatanAgen: string;
  perluKlarifikasi: boolean;
  statusKlarifikasi?: 'menunggu' | 'sudah_diklarifikasi';
}

export interface Agent1Result {
  transaksi: ParsedTransaction[];
  ringkasanPenguraian: string;
  periodeTerdeteksi: string;
}

export type AuditSeverity = 'red_flag' | 'perlu_klarifikasi' | 'peringatan';
export type AuditKind =
  | 'duplikat'
  | 'anomali_nominal'
  | 'selisih_saldo'
  | 'tanpa_keterangan'
  | 'kategori_meragukan';

export interface AuditFinding {
  id: string;
  severity: AuditSeverity;
  jenis: AuditKind;
  judul: string;
  deskripsi: string;
  transactionIds: string[];
  nominalTerkait: number;
  saranTindakan: string;
  resolved: boolean;
  catatanResolusi?: string;
}

export interface Agent2Result {
  ringkasanAudit: string;
  selisihSaldo: number | null;
  saldoAkhirTercatat: number | null;
  saldoAkhirHitung: number;
  temuan: AuditFinding[];
}

export interface StatementLine {
  kategori: string;
  nominal: number;
  jumlahTransaksi: number;
  persentase: number;
}

export interface Agent3Result {
  totalPemasukan: number;
  totalPengeluaran: number;
  totalHPP: number;
  labaKotor: number;
  totalBebanOperasional: number;
  surplusDefisitBersih: number;
  marginLabaBersih: number;
  totalTransferInternalMasuk: number;
  totalTransferInternalKeluar: number;
  saldoAwal: number;
  saldoAkhir: number;
  arusKasBersihOperasi: number;
  rincianPemasukan: StatementLine[];
  rincianPengeluaran: StatementLine[];
  ringkasanEksekutif: string;
  catatanAkuntansi: string[];
}

export interface ExpenseSavingTip {
  kategori: string;
  nominal: number;
  persentase: number;
  saranPenghematan: string;
  potensiHematPersen: number;
}

export interface HealthIndicator {
  label: string;
  nilai: string;
  penjelasan: string;
}

export interface Agent4Result {
  statusKesehatan: 'Sehat' | 'Waspada' | 'Kritis';
  ringkasanKesehatan: string;
  indikatorUtama: HealthIndicator[];
  tigaPosPengeluaranTerbesar: ExpenseSavingTip[];
  kesiapanPajak: {
    estimasiSkema: string;
    estimasiPajakBulanan: number;
    catatanPersiapan: string[];
    daftarChecklist: string[];
  };
  rencanaTindakan: string[];
}

export type AgentStatus = 'idle' | 'running' | 'completed' | 'error';

export type AgentId = 1 | 2 | 3 | 4;

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  updatedTransactionIds?: string[];
  resolvedFindingIds?: string[];
  deletedTransactionIds?: string[];
}

export interface TransactionPatch {
  id: string;
  action: 'update' | 'delete';
  keteranganBersih?: string;
  kategori?: AccountingCategory;
  tipe?: TransactionType;
  nominal?: number;
  catatanAgen?: string;
  perluKlarifikasi?: boolean;
}

export interface ChatUpdateResponse {
  reply: string;
  transactionPatches: TransactionPatch[];
  resolvedFindingIds: string[];
  catatanResolusi: string;
  needsAdvisorRefresh: boolean;
}
