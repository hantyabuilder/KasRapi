import 'dotenv/config';
import express, { Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import type {
  AccountingCategory,
  Agent1Result,
  Agent2Result,
  Agent3Result,
  Agent4Result,
  AuditFinding,
  ChatMessage,
  ChatUpdateResponse,
  ParsedTransaction,
} from './src/types.ts';
import { computeStatementNumbers } from './src/utils/finance.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL = 'gemini-helium';

const ALLOWED_CATEGORIES: AccountingCategory[] = [
  'Penjualan/Pendapatan',
  'Bahan Baku/HPP',
  'Operasional & Listrik',
  'Gaji/Upah',
  'Transportasi',
  'Pemasaran',
  'Transfer Internal',
];

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY belum terkonfigurasi. Silakan periksa pengaturan API key di panel Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      message:
        'Akses Gemini API ditolak atau API key tidak valid. Periksa API key Anda di panel Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message:
        'Batas kuota Gemini API sementara tercapai. Tunggu beberapa saat lalu coba kembali, atau gunakan API key dengan kuota lebih tinggi di Settings > Secrets.',
    };
  }
  if (lower.includes('gemini_api_key belum terkonfigurasi')) {
    return {
      status: 500,
      message: raw,
    };
  }
  return {
    status: 500,
    message: `Gagal memproses permintaan AI: ${raw}`,
  };
}

async function runJsonInteraction<T>(params: {
  systemInstruction: string;
  input: string;
  schema: Record<string, unknown>;
  thinkingLevel?: 'minimal' | 'low' | 'medium' | 'high';
}): Promise<T> {
  const ai = getAiClient();
  const maxAttempts = 2;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: MODEL,
        system_instruction: params.systemInstruction,
        input: params.input,
        store: false,
        generation_config: params.thinkingLevel
          ? { thinking_level: params.thinkingLevel }
          : undefined,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: params.schema,
        },
      });

      const text = interaction.output_text?.trim();
      if (!text) {
        throw new Error('Respons JSON dari Gemini kosong.');
      }
      const cleaned = text
        .replace(/^```json\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      return JSON.parse(cleaned) as T;
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      const retryable =
        attempt < maxAttempts &&
        (msg.includes('503') || msg.includes('500') || msg.includes('fetch') || msg.includes('json'));
      if (retryable) {
        await new Promise((r) => setTimeout(r, 800 * attempt));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

function normalizeCategory(raw: string, tipe: 'kredit' | 'debet'): AccountingCategory {
  if (ALLOWED_CATEGORIES.includes(raw as AccountingCategory)) {
    return raw as AccountingCategory;
  }
  const lower = (raw || '').toLowerCase();
  if (lower.includes('transfer') || lower.includes('pindahbuku') || lower.includes('internal')) {
    return 'Transfer Internal';
  }
  if (tipe === 'kredit' || lower.includes('jual') || lower.includes('pendapatan') || lower.includes('qris')) {
    return 'Penjualan/Pendapatan';
  }
  if (lower.includes('bahan') || lower.includes('hpp') || lower.includes('stok') || lower.includes('baku')) {
    return 'Bahan Baku/HPP';
  }
  if (lower.includes('gaji') || lower.includes('upah') || lower.includes('honor')) {
    return 'Gaji/Upah';
  }
  if (lower.includes('transpor') || lower.includes('bensin') || lower.includes('ongkir') || lower.includes('kurir')) {
    return 'Transportasi';
  }
  if (lower.includes('iklan') || lower.includes('pasar') || lower.includes('marketing') || lower.includes('ads') || lower.includes('endorse')) {
    return 'Pemasaran';
  }
  return 'Operasional & Listrik';
}

const app = express();
app.use(express.json({ limit: '5mb' }));

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, model: MODEL });
});

// Agen 1: Transaction Parser & Category Classifier
app.post('/api/agents/parse', async (req: Request, res: Response) => {
  try {
    const rawData = String(req.body?.rawData ?? '').trim();
    const jenisUsaha = String(req.body?.jenisUsaha ?? 'UMKM / Usaha Kecil').trim();

    if (!rawData) {
      res.status(400).json({ error: 'Data mutasi transaksi tidak boleh kosong.' });
      return;
    }

    const schema = {
      type: 'object',
      properties: {
        periodeTerdeteksi: {
          type: 'string',
          description: 'Periode bulan/tahun transaksi yang terdeteksi, misal: Maret 2026',
        },
        ringkasanPenguraian: {
          type: 'string',
          description: 'Ringkasan 1-2 kalimat proses penguraian dan pengelompokan transaksi dalam Bahasa Indonesia.',
        },
        transaksi: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string', description: 'ID unik singkat, misal TX-001, TX-002' },
              tanggal: { type: 'string', description: 'Format YYYY-MM-DD' },
              keteranganAsli: { type: 'string', description: 'Teks keterangan asli dari data mentah' },
              keteranganBersih: {
                type: 'string',
                description: 'Keterangan singkat, jelas, dan rapi dalam Bahasa Indonesia tanpa kode bank yang berantakan',
              },
              tipe: {
                type: 'string',
                enum: ['kredit', 'debet'],
                description: 'kredit untuk uang masuk/pemasukan, debet untuk uang keluar/pengeluaran',
              },
              nominal: { type: 'number', description: 'Nominal positif dalam Rupiah penuh (tanpa desimal/tanda minus)' },
              kategori: {
                type: 'string',
                enum: ALLOWED_CATEGORIES,
              },
              catatanAgen: {
                type: 'string',
                description: 'Alasan singkat pengelompokan kategori atau tanda jika keterangan belum jelas',
              },
              perluKlarifikasi: {
                type: 'boolean',
                description: 'True jika keterangan transaksi tidak jelas/hanya nomor rekening/ambigu sehingga perlu dikonfirmasi pemilik usaha',
              },
            },
            required: [
              'id',
              'tanggal',
              'keteranganAsli',
              'keteranganBersih',
              'tipe',
              'nominal',
              'kategori',
              'catatanAgen',
              'perluKlarifikasi',
            ],
          },
        },
      },
      required: ['periodeTerdeteksi', 'ringkasanPenguraian', 'transaksi'],
    };

    const result = await runJsonInteraction<Agent1Result>({
      systemInstruction: `Anda adalah Agen 1: Transaction Parser & Category Classifier (Pengurai & Pengelompok Transaksi) pada sistem pembukuan "KasRapi" untuk pemilik usaha kecil, yayasan, dan bendahara di Indonesia.
Tugas Anda:
1. Baca SETIAP baris transaksi dari data mentah (CSV, salinan Excel, atau teks bebas). Jangan melewatkan satu baris pun, termasuk jika ada baris yang tampak duplikat (pertahankan keduanya agar Agen 2 bisa mendeteksinya!).
2. Bersihkan keterangan transaksi dari kode bank yang berantakan (seperti "TRSF E-BANKING DB 0203/FTSCY/WS95011" atau "MID 8820193001") menjadi keterangan ringkas yang mudah dibaca pemilik usaha.
3. Pisahkan dengan akurat uang masuk (tipe: "kredit") dan uang keluar (tipe: "debet").
4. Kelompokkan ke salah satu kategori resmi:
   - Penjualan/Pendapatan
   - Bahan Baku/HPP
   - Operasional & Listrik
   - Gaji/Upah
   - Transportasi
   - Pemasaran
   - Transfer Internal
5. Pastikan nominal berupa angka bulat positif (misal 1500000, bukan "1.500.000").
6. Tandai "perluKlarifikasi: true" jika transaksi hanya berisi nomor rekening tujuan atau keterangan tidak jelas sehingga tujuan pembeliannya tidak diketahui.
7. Gunakan Bahasa Indonesia yang profesional, ringkas, dan akurat.`,
      input: `Jenis Usaha/Organisasi: ${jenisUsaha}\n\nData Mutasi Mentah:\n${rawData}`,
      schema,
      thinkingLevel: 'low',
    });

    const sanitized: Agent1Result = {
      periodeTerdeteksi: result.periodeTerdeteksi || 'Periode Berjalan',
      ringkasanPenguraian: result.ringkasanPenguraian || 'Penguraian transaksi selesai.',
      transaksi: (result.transaksi || []).map((tx, idx) => {
        const tipe: 'kredit' | 'debet' = tx.tipe === 'kredit' ? 'kredit' : 'debet';
        const nominal = Math.max(0, Math.round(Number(tx.nominal) || 0));
        return {
          id: tx.id?.trim() || `TX-${String(idx + 1).padStart(3, '0')}`,
          tanggal: tx.tanggal?.trim() || '2026-01-01',
          keteranganAsli: String(tx.keteranganAsli || ''),
          keteranganBersih: String(tx.keteranganBersih || tx.keteranganAsli || 'Transaksi'),
          tipe,
          nominal,
          kategori: normalizeCategory(tx.kategori, tipe),
          catatanAgen: String(tx.catatanAgen || ''),
          perluKlarifikasi: Boolean(tx.perluKlarifikasi),
          statusKlarifikasi: tx.perluKlarifikasi ? 'menunggu' : undefined,
        };
      }),
    };

    res.json(sanitized);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// Agen 2: Anomaly, Duplicate & Reconciliation Auditor
app.post('/api/agents/audit', async (req: Request, res: Response) => {
  try {
    const transaksi: ParsedTransaction[] = Array.isArray(req.body?.transaksi)
      ? req.body.transaksi
      : [];
    const saldoAwal = Number(req.body?.saldoAwal) || 0;
    const rawSaldoAkhir = req.body?.saldoAkhirTercatat;
    const saldoAkhirTercatat =
      rawSaldoAkhir !== null && rawSaldoAkhir !== undefined && rawSaldoAkhir !== ''
        ? Number(rawSaldoAkhir)
        : null;
    const jenisUsaha = String(req.body?.jenisUsaha ?? 'UMKM / Usaha Kecil').trim();

    if (transaksi.length === 0) {
      res.status(400).json({ error: 'Belum ada transaksi untuk diaudit.' });
      return;
    }

    const stats = computeStatementNumbers(transaksi, saldoAwal);
    const selisihSaldo =
      saldoAkhirTercatat !== null && Number.isFinite(saldoAkhirTercatat)
        ? saldoAkhirTercatat - stats.saldoAkhir
        : null;

    const schema = {
      type: 'object',
      properties: {
        ringkasanAudit: {
          type: 'string',
          description: 'Ringkasan temuan audit dalam 2-3 kalimat Bahasa Indonesia sederhana.',
        },
        temuan: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string', description: 'ID temuan, misal AUD-01' },
              severity: {
                type: 'string',
                enum: ['red_flag', 'perlu_klarifikasi', 'peringatan'],
              },
              jenis: {
                type: 'string',
                enum: [
                  'duplikat',
                  'anomali_nominal',
                  'selisih_saldo',
                  'tanpa_keterangan',
                  'kategori_meragukan',
                ],
              },
              judul: { type: 'string', description: 'Judul temuan singkat dan jelas' },
              deskripsi: {
                type: 'string',
                description: 'Penjelasan spesifik menyebutkan tanggal, nominal Rupiah, dan mengapa ini perlu diperiksa',
              },
              transactionIds: {
                type: 'array',
                items: { type: 'string' },
                description: 'ID transaksi terkait (misal ["TX-004", "TX-005"]), kosong jika temuan selisih saldo umum',
              },
              nominalTerkait: {
                type: 'number',
                description: 'Nominal Rupiah positif yang relevan dengan temuan',
              },
              saranTindakan: {
                type: 'string',
                description: 'Tindakan praktis yang disarankan bagi pemilik usaha',
              },
            },
            required: [
              'id',
              'severity',
              'jenis',
              'judul',
              'deskripsi',
              'transactionIds',
              'nominalTerkait',
              'saranTindakan',
            ],
          },
        },
      },
      required: ['ringkasanAudit', 'temuan'],
    };

    const result = await runJsonInteraction<{
      ringkasanAudit: string;
      temuan: Omit<AuditFinding, 'resolved'>[];
    }>({
      systemInstruction: `Anda adalah Agen 2: Anomaly, Duplicate & Reconciliation Auditor (Detektor Anomali & Transaksi Ganda) untuk pembukuan UMKM di Indonesia.
Tugas Anda memeriksa daftar transaksi yang telah diurai Agen 1 secara teliti untuk mendeteksi:
1. Potensi pencatatan ganda / duplikat (tanggal sama, nominal sama, dan/atau keterangan sama/mirip). Tandai sebagai severity "red_flag", jenis "duplikat".
2. Pengeluaran tidak wajar / melonjak drastis dibanding rata-rata pengeluaran lain (outlier tinggi). Tandai sebagai "peringatan" atau "perlu_klarifikasi", jenis "anomali_nominal".
3. Transaksi tanpa keterangan jelas (misalnya hanya nomor rekening, atau ditandai perluKlarifikasi: true). Tandai sebagai "perlu_klarifikasi", jenis "tanpa_keterangan".
4. Selisih saldo awal & akhir (jika saldoAkhirTercatat diberikan dan selisihSaldo != 0). Buat satu temuan khusus jenis "selisih_saldo" yang menjelaskan angka selisihnya dan kemungkinan penyebab (seperti biaya admin bank, bunga, atau transaksi kas yang belum tercatat).
5. Kategori yang meragukan atau transaksi yang perlu konfirmasi pajak/internal transfer.

Tulis dalam Bahasa Indonesia yang jelas, objektif, dan langsung menyebutkan ID transaksi, tanggal, dan nominal Rupiah.`,
      input: JSON.stringify(
        {
          jenisUsaha,
          saldoAwal,
          saldoAkhirHitung: stats.saldoAkhir,
          saldoAkhirTercatat,
          selisihSaldo,
          totalPemasukan: stats.totalPemasukan,
          totalPengeluaran: stats.totalPengeluaran,
          transaksi,
        },
        null,
        2
      ),
      schema,
      thinkingLevel: 'medium',
    });

    const sanitized: Agent2Result = {
      ringkasanAudit: result.ringkasanAudit || 'Pemeriksaan rekonsiliasi selesai.',
      selisihSaldo,
      saldoAkhirTercatat,
      saldoAkhirHitung: stats.saldoAkhir,
      temuan: (result.temuan || []).map((f, idx) => ({
        id: f.id?.trim() || `AUD-${String(idx + 1).padStart(2, '0')}`,
        severity:
          f.severity === 'red_flag' || f.severity === 'perlu_klarifikasi'
            ? f.severity
            : 'peringatan',
        jenis: f.jenis || 'kategori_meragukan',
        judul: String(f.judul || 'Perlu Pemeriksaan'),
        deskripsi: String(f.deskripsi || ''),
        transactionIds: Array.isArray(f.transactionIds) ? f.transactionIds : [],
        nominalTerkait: Math.max(0, Math.round(Number(f.nominalTerkait) || 0)),
        saranTindakan: String(f.saranTindakan || ''),
        resolved: false,
      })),
    };

    res.json(sanitized);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// Agen 3: Cashflow & Profit-Loss Statement Builder
app.post('/api/agents/statement', async (req: Request, res: Response) => {
  try {
    const transaksi: ParsedTransaction[] = Array.isArray(req.body?.transaksi)
      ? req.body.transaksi
      : [];
    const saldoAwal = Number(req.body?.saldoAwal) || 0;
    const jenisUsaha = String(req.body?.jenisUsaha ?? 'UMKM / Usaha Kecil').trim();

    if (transaksi.length === 0) {
      res.status(400).json({ error: 'Belum ada transaksi untuk disusun menjadi laporan.' });
      return;
    }

    const numbers = computeStatementNumbers(transaksi, saldoAwal);

    const schema = {
      type: 'object',
      properties: {
        ringkasanEksekutif: {
          type: 'string',
          description: 'Ringkasan 2-3 kalimat Laporan Laba Rugi dan Arus Kas dalam Bahasa Indonesia yang mudah dipahami pemilik usaha.',
        },
        catatanAkuntansi: {
          type: 'array',
          items: { type: 'string' },
          description: '3-4 catatan akuntansi penting terkait pemisahan transfer internal, margin laba kotor, dan saldo kas.',
        },
      },
      required: ['ringkasanEksekutif', 'catatanAkuntansi'],
    };

    const narrative = await runJsonInteraction<{
      ringkasanEksekutif: string;
      catatanAkuntansi: string[];
    }>({
      systemInstruction: `Anda adalah Agen 3: Cashflow & Profit-Loss Statement Builder (Penyusun Laporan Arus Kas & Laba Rugi).
Semua angka keuangan sudah dihitung secara presisi oleh sistem. JANGAN mengubah angka. Tugas Anda adalah menyusun narasi ringkasan eksekutif dan catatan akuntansi praktis berdasarkan angka tersebut dalam Bahasa Indonesia yang jernih, terpercaya, dan ramah bagi pemilik usaha kecil/bendahara.`,
      input: JSON.stringify(
        {
          jenisUsaha,
          jumlahTransaksi: transaksi.length,
          ...numbers,
        },
        null,
        2
      ),
      schema,
      thinkingLevel: 'low',
    });

    const result: Agent3Result = {
      ...numbers,
      ringkasanEksekutif: narrative.ringkasanEksekutif,
      catatanAkuntansi: Array.isArray(narrative.catatanAkuntansi)
        ? narrative.catatanAkuntansi
        : [],
    };

    res.json(result);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// Agen 4: Financial Health & Tax Readiness Advisor
app.post('/api/agents/advise', async (req: Request, res: Response) => {
  try {
    const statement: Agent3Result | null = req.body?.statement ?? null;
    const audit: Agent2Result | null = req.body?.audit ?? null;
    const jenisUsaha = String(req.body?.jenisUsaha ?? 'UMKM / Usaha Kecil').trim();

    if (!statement) {
      res.status(400).json({ error: 'Laporan keuangan dari Agen 3 diperlukan.' });
      return;
    }

    const schema = {
      type: 'object',
      properties: {
        statusKesehatan: {
          type: 'string',
          enum: ['Sehat', 'Waspada', 'Kritis'],
        },
        ringkasanKesehatan: {
          type: 'string',
          description: 'Penjelasan kondisi kesehatan kas dalam 3-4 kalimat bahasa awam yang empatik dan jelas.',
        },
        indikatorUtama: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              label: { type: 'string' },
              nilai: { type: 'string' },
              penjelasan: { type: 'string' },
            },
            required: ['label', 'nilai', 'penjelasan'],
          },
        },
        tigaPosPengeluaranTerbesar: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              kategori: { type: 'string' },
              nominal: { type: 'number' },
              persentase: { type: 'number' },
              saranPenghematan: { type: 'string' },
              potensiHematPersen: { type: 'number' },
            },
            required: [
              'kategori',
              'nominal',
              'persentase',
              'saranPenghematan',
              'potensiHematPersen',
            ],
          },
        },
        kesiapanPajak: {
          type: 'object',
          properties: {
            estimasiSkema: {
              type: 'string',
              description: 'Misal: PPh Final UMKM 0,5% (PP 55 Tahun 2022) atau Catatan Non-PKP / Yayasan',
            },
            estimasiPajakBulanan: {
              type: 'number',
              description: 'Estimasi rupiah pajak bulanan (misal 0.5% dari omzet bruto untuk UMKM badan/OP yang melewati batas omzet bebas pajak)',
            },
            catatanPersiapan: {
              type: 'array',
              items: { type: 'string' },
            },
            daftarChecklist: {
              type: 'array',
              items: { type: 'string' },
            },
          },
          required: [
            'estimasiSkema',
            'estimasiPajakBulanan',
            'catatanPersiapan',
            'daftarChecklist',
          ],
        },
        rencanaTindakan: {
          type: 'array',
          items: { type: 'string' },
          description: '3-5 langkah konkret yang bisa langsung dilakukan minggu ini.',
        },
      },
      required: [
        'statusKesehatan',
        'ringkasanKesehatan',
        'indikatorUtama',
        'tigaPosPengeluaranTerbesar',
        'kesiapanPajak',
        'rencanaTindakan',
      ],
    };

    const openFlags = (audit?.temuan || []).filter((t) => !t.resolved);

    const result = await runJsonInteraction<Agent4Result>({
      systemInstruction: `Anda adalah Agen 4: Financial Health & Tax Readiness Advisor (Penasihat Kesehatan Kas & Persiapan Pajak) khusus untuk UMKM, yayasan, dan bendahara di Indonesia.
Tugas Anda:
1. Berikan penilaian status kesehatan kas ("Sehat", "Waspada", atau "Kritis") dan ringkasan dalam bahasa Indonesia yang sederhana, jujur, dan mudah dipahami pemilik usaha non-akuntan.
2. Berikan 3 indikator utama (misal Margin Bersih, Rasio HPP terhadap Omzet, dan Ketahanan Kas / Runway).
3. Soroti tepat 3 pos pengeluaran terbesar (gunakan angka persis dari rincianPengeluaran) lengkap dengan saran penghematan realistis dan estimasi persentase potensi hemat.
4. Berikan catatan ringkas kesiapan pajak bulanan/tahunan di Indonesia:
   - Jika UMKM/usaha komersial, jelaskan secara ringkas PPh Final UMKM 0,5% dari omzet bruto (PP 55/2022, dan catat batas omzet bebas pajak Rp 500 juta/tahun bagi Wajib Pajak Orang Pribadi).
   - Jika yayasan/organisasi nirlaba, sesuaikan catatan pajak untuk PPh 21/23 atau kewajiban pembukuan yayasan.
5. Tutup dengan 4-5 saran tindakan praktis yang bisa langsung dilakukan pemilik usaha.
Jangan gunakan jargon teknis berlebihan. Gunakan Bahasa Indonesia yang hangat namun profesional.`,
      input: JSON.stringify(
        {
          jenisUsaha,
          statement,
          jumlahTemuanAuditTerbuka: openFlags.length,
          temuanAuditTerbuka: openFlags.slice(0, 6).map((f) => ({
            severity: f.severity,
            judul: f.judul,
            nominal: f.nominalTerkait,
          })),
        },
        null,
        2
      ),
      schema,
      thinkingLevel: 'medium',
    });

    res.json(result);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// Interactive Multi-Agent Reconciliation Chatbox
app.post('/api/agents/chat', async (req: Request, res: Response) => {
  try {
    const message = String(req.body?.message ?? '').trim();
    const transaksi: ParsedTransaction[] = Array.isArray(req.body?.transaksi)
      ? req.body.transaksi
      : [];
    const temuan: AuditFinding[] = Array.isArray(req.body?.temuan)
      ? req.body.temuan
      : [];
    const history: ChatMessage[] = Array.isArray(req.body?.history)
      ? req.body.history.slice(-8)
      : [];
    const saldoAwal = Number(req.body?.saldoAwal) || 0;
    const jenisUsaha = String(req.body?.jenisUsaha ?? 'UMKM / Usaha Kecil').trim();

    if (!message) {
      res.status(400).json({ error: 'Pesan tidak boleh kosong.' });
      return;
    }

    const schema = {
      type: 'object',
      properties: {
        reply: {
          type: 'string',
          description: 'Jawaban ramah dan jelas dalam Bahasa Indonesia menjelaskan perubahan yang dilakukan (atau menjawab pertanyaan analisis keuangan).',
        },
        transactionPatches: {
          type: 'array',
          description: 'Daftar perubahan transaksi yang harus diterapkan ke pembukuan. Kosongkan jika pengguna hanya bertanya tanpa meminta perubahan.',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string', description: 'ID transaksi yang persis cocok dari daftar transaksi, misal TX-013' },
              action: { type: 'string', enum: ['update', 'delete'] },
              keteranganBersih: { type: 'string' },
              kategori: { type: 'string', enum: ALLOWED_CATEGORIES },
              tipe: { type: 'string', enum: ['kredit', 'debet'] },
              nominal: { type: 'number' },
              catatanAgen: { type: 'string' },
              perluKlarifikasi: { type: 'boolean' },
            },
            required: ['id', 'action'],
          },
        },
        resolvedFindingIds: {
          type: 'array',
          items: { type: 'string' },
          description: 'ID temuan audit (dari daftar temuan) yang sudah terjawab/selesai berkat klarifikasi pengguna.',
        },
        catatanResolusi: {
          type: 'string',
          description: 'Catatan singkat alasan temuan audit ditandai selesai.',
        },
        needsAdvisorRefresh: {
          type: 'boolean',
          description: 'True jika ada transaksi yang diubah/dihapus sehingga ringkasan kesehatan & pajak Agen 4 sebaiknya disegarkan.',
        },
      },
      required: [
        'reply',
        'transactionPatches',
        'resolvedFindingIds',
        'catatanResolusi',
        'needsAdvisorRefresh',
      ],
    };

    const stats = computeStatementNumbers(transaksi, saldoAwal);

    const result = await runJsonInteraction<ChatUpdateResponse>({
      systemInstruction: `Anda adalah asisten rekonsiliasi multi-agent "KasRapi" yang terhubung langsung ke tabel transaksi, daftar temuan audit, dan laporan keuangan.
Pengguna dapat:
1. Mengklarifikasi transaksi mencurigakan (contoh: "Transaksi Rp 1.500.000 tanggal 12 itu pembelian stok barang, tolong perbarui laporannya").
   -> Temukan ID transaksi yang cocok di data, buat patch "update" dengan kategori yang tepat ("Bahan Baku/HPP", dll.), keteranganBersih yang rapi, perluKlarifikasi: false, dan tandai ID temuan audit terkait di resolvedFindingIds.
2. Menghapus transaksi ganda (contoh: "Yang susu segar tanggal 4 yang kedua memang duplikat, hapus satu").
   -> Gunakan action: "delete" pada salah satu ID transaksi duplikat tersebut, lalu tandai temuan duplikat terkait di resolvedFindingIds.
3. Mengubah kategori/nominal/keterangan atau mengonfirmasi pengeluaran besar (jika dikonfirmasi valid, biarkan transaksi tetap ada, cukup tandai temuan auditnya di resolvedFindingIds dengan catatanResolusi).
4. Bertanya tentang arus kas, laba rugi, pajak UMKM, atau strategi penghematan.

Penting:
- HANYA gunakan ID transaksi dan ID temuan yang benar-benar ada di data JSON yang diberikan.
- Gunakan Bahasa Indonesia yang jelas, langsung pada inti, dan sebutkan nominal Rupiah secara rapi (contoh: Rp1.500.000).`,
      input: JSON.stringify(
        {
          jenisUsaha,
          ringkasanAngkaSaatIni: {
            saldoAwal,
            totalPemasukan: stats.totalPemasukan,
            totalPengeluaran: stats.totalPengeluaran,
            surplusDefisitBersih: stats.surplusDefisitBersih,
            saldoAkhir: stats.saldoAkhir,
          },
          transaksi,
          temuanAudit: temuan,
          riwayatPercakapan: history.map((h) => ({ role: h.role, content: h.content })),
          pesanPenggunaTerbaru: message,
        },
        null,
        2
      ),
      schema,
      thinkingLevel: 'low',
    });

    res.json({
      reply: result.reply,
      transactionPatches: Array.isArray(result.transactionPatches)
        ? result.transactionPatches
        : [],
      resolvedFindingIds: Array.isArray(result.resolvedFindingIds)
        ? result.resolvedFindingIds
        : [],
      catatanResolusi: result.catatanResolusi || 'Diklarifikasi oleh pengguna melalui chat.',
      needsAdvisorRefresh: Boolean(result.needsAdvisorRefresh),
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KasRapi server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
