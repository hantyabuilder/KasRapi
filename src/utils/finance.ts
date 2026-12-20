import type {
  Agent1Result,
  Agent2Result,
  Agent3Result,
  Agent4Result,
  ParsedTransaction,
  StatementLine,
} from '../types.ts';

export function formatRupiah(amount: number, showSign = false): string {
  const isNegative = amount < 0;
  const abs = Math.abs(Math.round(amount));
  const formatted = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(abs);
  if (isNegative) return `-${formatted}`;
  if (showSign && amount > 0) return `+${formatted}`;
  return formatted;
}

export function formatTanggalIndo(isoDate: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const [y, m, d] = parts.map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function computeStatementNumbers(
  transactions: ParsedTransaction[],
  saldoAwal: number
): Omit<Agent3Result, 'ringkasanEksekutif' | 'catatanAkuntansi'> {
  const pemasukanMap = new Map<string, { nominal: number; count: number }>();
  const pengeluaranMap = new Map<string, { nominal: number; count: number }>();

  let totalPemasukan = 0;
  let totalPengeluaran = 0;
  let totalHPP = 0;
  let totalTransferInternalMasuk = 0;
  let totalTransferInternalKeluar = 0;

  for (const tx of transactions) {
    const nominal = Math.max(0, Math.round(Number(tx.nominal) || 0));
    if (tx.kategori === 'Transfer Internal') {
      if (tx.tipe === 'kredit') {
        totalTransferInternalMasuk += nominal;
      } else {
        totalTransferInternalKeluar += nominal;
      }
      continue;
    }

    if (tx.tipe === 'kredit') {
      totalPemasukan += nominal;
      const cur = pemasukanMap.get(tx.kategori) ?? { nominal: 0, count: 0 };
      pemasukanMap.set(tx.kategori, {
        nominal: cur.nominal + nominal,
        count: cur.count + 1,
      });
    } else {
      totalPengeluaran += nominal;
      if (tx.kategori === 'Bahan Baku/HPP') {
        totalHPP += nominal;
      }
      const cur = pengeluaranMap.get(tx.kategori) ?? { nominal: 0, count: 0 };
      pengeluaranMap.set(tx.kategori, {
        nominal: cur.nominal + nominal,
        count: cur.count + 1,
      });
    }
  }

  const labaKotor = totalPemasukan - totalHPP;
  const totalBebanOperasional = totalPengeluaran - totalHPP;
  const surplusDefisitBersih = totalPemasukan - totalPengeluaran;
  const marginLabaBersih =
    totalPemasukan > 0
      ? Number(((surplusDefisitBersih / totalPemasukan) * 100).toFixed(1))
      : 0;

  const arusKasBersihOperasi = surplusDefisitBersih;
  const saldoAkhir =
    saldoAwal +
    totalPemasukan -
    totalPengeluaran +
    totalTransferInternalMasuk -
    totalTransferInternalKeluar;

  const rincianPemasukan: StatementLine[] = Array.from(pemasukanMap.entries())
    .map(([kategori, val]) => ({
      kategori,
      nominal: val.nominal,
      jumlahTransaksi: val.count,
      persentase:
        totalPemasukan > 0
          ? Number(((val.nominal / totalPemasukan) * 100).toFixed(1))
          : 0,
    }))
    .sort((a, b) => b.nominal - a.nominal);

  const rincianPengeluaran: StatementLine[] = Array.from(pengeluaranMap.entries())
    .map(([kategori, val]) => ({
      kategori,
      nominal: val.nominal,
      jumlahTransaksi: val.count,
      persentase:
        totalPengeluaran > 0
          ? Number(((val.nominal / totalPengeluaran) * 100).toFixed(1))
          : 0,
    }))
    .sort((a, b) => b.nominal - a.nominal);

  return {
    totalPemasukan,
    totalPengeluaran,
    totalHPP,
    labaKotor,
    totalBebanOperasional,
    surplusDefisitBersih,
    marginLabaBersih,
    totalTransferInternalMasuk,
    totalTransferInternalKeluar,
    saldoAwal,
    saldoAkhir,
    arusKasBersihOperasi,
    rincianPemasukan,
    rincianPengeluaran,
  };
}

export function generateCsvContent(transactions: ParsedTransaction[]): string {
  const escape = (val: string | number | boolean) => {
    const s = String(val ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replaceAll('"', '""')}"`;
    }
    return s;
  };

  const headers = [
    'ID',
    'Tanggal',
    'Keterangan Bersih',
    'Keterangan Asli',
    'Tipe',
    'Kategori',
    'Nominal Masuk (Rp)',
    'Nominal Keluar (Rp)',
    'Perlu Klarifikasi',
    'Catatan Agen',
  ];

  const rows = transactions.map((tx) => [
    tx.id,
    tx.tanggal,
    tx.keteranganBersih,
    tx.keteranganAsli,
    tx.tipe === 'kredit' ? 'Pemasukan (Kredit)' : 'Pengeluaran (Debet)',
    tx.kategori,
    tx.tipe === 'kredit' ? tx.nominal : 0,
    tx.tipe === 'debet' ? tx.nominal : 0,
    tx.perluKlarifikasi ? 'Ya' : 'Tidak',
    tx.catatanAgen,
  ]);

  // Prepend UTF-8 BOM so Microsoft Excel opens Indonesian characters cleanly.
  return (
    '\uFEFF' +
    [headers, ...rows].map((row) => row.map(escape).join(',')).join('\r\n')
  );
}

export function generateMarkdownReport(params: {
  jenisUsaha: string;
  agent1: Agent1Result;
  agent2: Agent2Result | null;
  agent3: Agent3Result | null;
  agent4: Agent4Result | null;
}): string {
  const { jenisUsaha, agent1, agent2, agent3, agent4 } = params;
  const lines: string[] = [
    `# Laporan Pembukuan & Rekonsiliasi — KasRapi`,
    ``,
    `- **Jenis Usaha / Organisasi:** ${jenisUsaha || 'UMKM / Usaha Kecil'}`,
    `- **Periode Terdeteksi:** ${agent1.periodeTerdeteksi || '-'}`,
    `- **Jumlah Transaksi:** ${agent1.transaksi.length} baris`,
    `- **Tanggal Unduh:** ${new Date().toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    })}`,
    ``,
  ];

  if (agent3) {
    lines.push(
      `## 1. Ringkasan Laba Rugi Sederhana`,
      ``,
      `| Pos Laporan | Nilai (Rp) |`,
      `| --- | ---: |`,
      `| Total Pemasukan / Pendapatan | ${formatRupiah(agent3.totalPemasukan)} |`,
      `| Harga Pokok Penjualan (Bahan Baku/HPP) | ${formatRupiah(-agent3.totalHPP)} |`,
      `| **Laba Kotor** | **${formatRupiah(agent3.labaKotor)}** |`,
      `| Beban Operasional Lainnya | ${formatRupiah(-agent3.totalBebanOperasional)} |`,
      `| **Surplus / Defisit Bersih** | **${formatRupiah(agent3.surplusDefisitBersih)}** |`,
      `| Margin Laba Bersih | ${agent3.marginLabaBersih}% |`,
      ``,
      `### Rincian Pengeluaran per Kategori`,
      ``,
      `| Kategori | Jumlah Transaksi | Nominal (Rp) | Porsi (%) |`,
      `| --- | ---: | ---: | ---: |`,
      ...agent3.rincianPengeluaran.map(
        (r) =>
          `| ${r.kategori} | ${r.jumlahTransaksi} | ${formatRupiah(r.nominal)} | ${r.persentase}% |`
      ),
      ``,
      `### Ringkasan Arus Kas & Rekonsiliasi Saldo`,
      ``,
      `| Uraian | Nilai (Rp) |`,
      `| --- | ---: |`,
      `| Saldo Awal Periode | ${formatRupiah(agent3.saldoAwal)} |`,
      `| Arus Kas Bersih Operasi | ${formatRupiah(agent3.arusKasBersihOperasi, true)} |`,
      `| Transfer Internal Masuk | ${formatRupiah(agent3.totalTransferInternalMasuk)} |`,
      `| Transfer Internal Keluar | ${formatRupiah(-agent3.totalTransferInternalKeluar)} |`,
      `| **Saldo Akhir Perhitungan** | **${formatRupiah(agent3.saldoAkhir)}** |`,
      ``,
      agent3.ringkasanEksekutif,
      ``
    );
  }

  if (agent2) {
    lines.push(`## 2. Temuan Audit & Rekonsiliasi`, ``, agent2.ringkasanAudit, ``);
    if (agent2.temuan.length > 0) {
      lines.push(
        `| Status | Tingkat | Judul Temuan | Nominal (Rp) | Keterangan |`,
        `| --- | --- | --- | ---: | --- |`,
        ...agent2.temuan.map(
          (t) =>
            `| ${t.resolved ? 'Selesai' : 'Terbuka'} | ${
              t.severity === 'red_flag'
                ? 'Red Flag'
                : t.severity === 'perlu_klarifikasi'
                ? 'Perlu Klarifikasi'
                : 'Peringatan'
            } | ${t.judul} | ${formatRupiah(t.nominalTerkait)} | ${t.deskripsi.replaceAll('|', '/')} |`
        ),
        ``
      );
    }
  }

  if (agent4) {
    lines.push(
      `## 3. Kesehatan Kas & Persiapan Pajak`,
      ``,
      `- **Status Kesehatan Kas:** ${agent4.statusKesehatan}`,
      ``,
      agent4.ringkasanKesehatan,
      ``,
      `### 3 Pos Pengeluaran Terbesar yang Bisa Dihemat`,
      ``,
      ...agent4.tigaPosPengeluaranTerbesar.map(
        (tip, i) =>
          `${i + 1}. **${tip.kategori}** (${formatRupiah(tip.nominal)} · ${tip.persentase}%) — ${tip.saranPenghematan} *(potensi hemat ~${tip.potensiHematPersen}%)*`
      ),
      ``,
      `### Catatan Kesiapan Pajak`,
      ``,
      `- **Skema Pajak:** ${agent4.kesiapanPajak.estimasiSkema}`,
      `- **Estimasi Pajak Bulanan:** ${formatRupiah(agent4.kesiapanPajak.estimasiPajakBulanan)}`,
      ...agent4.kesiapanPajak.catatanPersiapan.map((c) => `- ${c}`),
      ``,
      `### Rencana Tindakan Praktis`,
      ``,
      ...agent4.rencanaTindakan.map((a, i) => `${i + 1}. ${a}`),
      ``
    );
  }

  lines.push(
    `## 4. Tabel Transaksi Terkategori`,
    ``,
    `| Tanggal | Keterangan Bersih | Tipe | Kategori | Nominal (Rp) |`,
    `| --- | --- | --- | --- | ---: |`,
    ...agent1.transaksi.map(
      (tx) =>
        `| ${tx.tanggal} | ${tx.keteranganBersih.replaceAll('|', '/')} | ${
          tx.tipe === 'kredit' ? 'Masuk' : 'Keluar'
        } | ${tx.kategori} | ${formatRupiah(tx.nominal)} |`
    ),
    ``
  );

  return lines.join('\n');
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType: string
) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
