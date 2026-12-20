import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  X,
} from 'lucide-react';
import { Agent1TableView } from './components/Agent1TableView.tsx';
import { Agent2AuditView } from './components/Agent2AuditView.tsx';
import { Agent3StatementView } from './components/Agent3StatementView.tsx';
import { Agent4AdvisorView } from './components/Agent4AdvisorView.tsx';
import { InputPanel } from './components/InputPanel.tsx';
import {
  PipelineStrip,
  type PipelineStepInfo,
} from './components/PipelineStrip.tsx';
import { ReconciliationChat } from './components/ReconciliationChat.tsx';
import { SummaryCards } from './components/SummaryCards.tsx';
import { TopBar } from './components/TopBar.tsx';
import {
  SAMPLE_BUSINESS_TYPE,
  SAMPLE_MUTASI_CSV,
  SAMPLE_OPENING_BALANCE,
  SAMPLE_RECORDED_ENDING_BALANCE,
} from './data/sampleData.ts';
import type {
  AccountingCategory,
  Agent1Result,
  Agent2Result,
  Agent3Result,
  Agent4Result,
  AgentId,
  AgentStatus,
  ChatMessage,
  ChatUpdateResponse,
} from './types.ts';
import {
  computeStatementNumbers,
  downloadTextFile,
  formatRupiah,
  generateCsvContent,
  generateMarkdownReport,
} from './utils/finance.ts';

const STORAGE_KEY = 'kasrapi_workspace_v1';

interface SavedWorkspace {
  rawData: string;
  saldoAwal: string;
  saldoAkhirTercatat: string;
  jenisUsaha: string;
  agent1: Agent1Result | null;
  agent2: Agent2Result | null;
  agent3: Agent3Result | null;
  agent4: Agent4Result | null;
  messages: ChatMessage[];
}

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function loadSavedWorkspace(): SavedWorkspace | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SavedWorkspace;
  } catch {
    return null;
  }
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof data?.error === 'string' && data.error
        ? data.error
        : `Permintaan gagal (${response.status}).`
    );
  }
  return data as T;
}

export default function App() {
  const saved = useMemo(() => loadSavedWorkspace(), []);

  const [rawData, setRawData] = useState(saved?.rawData ?? '');
  const [saldoAwal, setSaldoAwal] = useState(saved?.saldoAwal ?? '');
  const [saldoAkhirTercatat, setSaldoAkhirTercatat] = useState(
    saved?.saldoAkhirTercatat ?? ''
  );
  const [jenisUsaha, setJenisUsaha] = useState(saved?.jenisUsaha ?? '');

  const [agent1, setAgent1] = useState<Agent1Result | null>(saved?.agent1 ?? null);
  const [agent2, setAgent2] = useState<Agent2Result | null>(saved?.agent2 ?? null);
  const [agent3, setAgent3] = useState<Agent3Result | null>(saved?.agent3 ?? null);
  const [agent4, setAgent4] = useState<Agent4Result | null>(saved?.agent4 ?? null);

  const [statuses, setStatuses] = useState<Record<AgentId, AgentStatus>>(() => ({
    1: saved?.agent1 ? 'completed' : 'idle',
    2: saved?.agent2 ? 'completed' : 'idle',
    3: saved?.agent3 ? 'completed' : 'idle',
    4: saved?.agent4 ? 'completed' : 'idle',
  }));

  const [activeAgent, setActiveAgent] = useState<AgentId>(1);
  const [isRunning, setIsRunning] = useState(false);
  const [runningLabel, setRunningLabel] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [advisorStale, setAdvisorStale] = useState(false);
  const [isRefreshingAdvisor, setIsRefreshingAdvisor] = useState(false);

  const [messages, setMessages] = useState<ChatMessage[]>(saved?.messages ?? []);
  const [chatInput, setChatInput] = useState('');
  const [isChatSending, setIsChatSending] = useState(false);

  const saldoAwalNum = Number(saldoAwal) || 0;
  const saldoAkhirTercatatNum =
    saldoAkhirTercatat.trim() !== '' ? Number(saldoAkhirTercatat) : null;

  // Persist workspace to localStorage
  useEffect(() => {
    try {
      const payload: SavedWorkspace = {
        rawData,
        saldoAwal,
        saldoAkhirTercatat,
        jenisUsaha,
        agent1,
        agent2,
        agent3,
        agent4,
        messages,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors
    }
  }, [
    rawData,
    saldoAwal,
    saldoAkhirTercatat,
    jenisUsaha,
    agent1,
    agent2,
    agent3,
    agent4,
    messages,
  ]);

  // Keep statement numbers deterministically aligned with latest transactions & opening balance
  const liveStatementNumbers = useMemo(() => {
    if (!agent1) return null;
    return computeStatementNumbers(agent1.transaksi, saldoAwalNum);
  }, [agent1, saldoAwalNum]);

  const effectiveAgent3: Agent3Result | null = useMemo(() => {
    if (!liveStatementNumbers) return null;
    if (!agent3) return null;
    return {
      ...agent3,
      ...liveStatementNumbers,
    };
  }, [agent3, liveStatementNumbers]);

  const openAnomaliesCount = useMemo(
    () => (agent2?.temuan ?? []).filter((t) => !t.resolved).length,
    [agent2]
  );

  const resolvedAnomaliesCount = useMemo(
    () => (agent2?.temuan ?? []).filter((t) => t.resolved).length,
    [agent2]
  );

  const syncAfterTransactionChange = useCallback(
    (
      nextAgent1: Agent1Result,
      nextResolvedFindingIds: string[] = [],
      resolutionNote = ''
    ) => {
      const nextNums = computeStatementNumbers(nextAgent1.transaksi, saldoAwalNum);
      setAgent1(nextAgent1);
      setAgent3((prev) => (prev ? { ...prev, ...nextNums } : null));
      setAgent2((prev) => {
        if (!prev) return null;
        const nextSelisih =
          saldoAkhirTercatatNum !== null
            ? saldoAkhirTercatatNum - nextNums.saldoAkhir
            : null;
        return {
          ...prev,
          saldoAkhirHitung: nextNums.saldoAkhir,
          selisihSaldo: nextSelisih,
          temuan: prev.temuan.map((f) =>
            nextResolvedFindingIds.includes(f.id)
              ? {
                  ...f,
                  resolved: true,
                  catatanResolusi: resolutionNote || f.catatanResolusi,
                }
              : f
          ),
        };
      });
      setAdvisorStale(true);
    },
    [saldoAwalNum, saldoAkhirTercatatNum]
  );

  const handleLoadSample = () => {
    setRawData(SAMPLE_MUTASI_CSV);
    setSaldoAwal(String(SAMPLE_OPENING_BALANCE));
    setSaldoAkhirTercatat(String(SAMPLE_RECORDED_ENDING_BALANCE));
    setJenisUsaha(SAMPLE_BUSINESS_TYPE);
    setErrorMessage(null);
  };

  const handleReset = () => {
    setRawData('');
    setSaldoAwal('');
    setSaldoAkhirTercatat('');
    setJenisUsaha('');
    setAgent1(null);
    setAgent2(null);
    setAgent3(null);
    setAgent4(null);
    setMessages([]);
    setStatuses({ 1: 'idle', 2: 'idle', 3: 'idle', 4: 'idle' });
    setErrorMessage(null);
    setAdvisorStale(false);
    setActiveAgent(1);
    localStorage.removeItem(STORAGE_KEY);
  };

  const handleRunPipeline = async () => {
    if (!rawData.trim() || isRunning) return;
    setErrorMessage(null);
    setIsRunning(true);
    setAdvisorStale(false);
    setAgent1(null);
    setAgent2(null);
    setAgent3(null);
    setAgent4(null);
    setStatuses({ 1: 'running', 2: 'idle', 3: 'idle', 4: 'idle' });
    setActiveAgent(1);

    let currentStep: AgentId = 1;

    try {
      // Step 1: Parse & Categorize
      setRunningLabel('Agen 1 mengurai transaksi...');
      const res1 = await postJson<Agent1Result>('/api/agents/parse', {
        rawData,
        jenisUsaha: jenisUsaha.trim() || 'UMKM / Usaha Kecil',
      });
      setAgent1(res1);
      setStatuses((prev) => ({ ...prev, 1: 'completed', 2: 'running' }));

      // Step 2: Anomaly, Duplicate & Reconciliation Audit
      currentStep = 2;
      setRunningLabel('Agen 2 mengaudit anomali...');
      const res2 = await postJson<Agent2Result>('/api/agents/audit', {
        transaksi: res1.transaksi,
        saldoAwal: saldoAwalNum,
        saldoAkhirTercatat: saldoAkhirTercatatNum,
        jenisUsaha: jenisUsaha.trim() || 'UMKM / Usaha Kecil',
      });
      setAgent2(res2);
      setStatuses((prev) => ({ ...prev, 2: 'completed', 3: 'running' }));

      // Step 3: Cashflow & Profit-Loss Statement Builder
      currentStep = 3;
      setRunningLabel('Agen 3 menyusun laporan...');
      const res3 = await postJson<Agent3Result>('/api/agents/statement', {
        transaksi: res1.transaksi,
        saldoAwal: saldoAwalNum,
        jenisUsaha: jenisUsaha.trim() || 'UMKM / Usaha Kecil',
      });
      setAgent3(res3);
      setStatuses((prev) => ({ ...prev, 3: 'completed', 4: 'running' }));

      // Step 4: Financial Health & Tax Readiness Advisor
      currentStep = 4;
      setRunningLabel('Agen 4 menyiapkan saran...');
      const res4 = await postJson<Agent4Result>('/api/agents/advise', {
        statement: res3,
        audit: res2,
        jenisUsaha: jenisUsaha.trim() || 'UMKM / Usaha Kecil',
      });
      setAgent4(res4);
      setStatuses({ 1: 'completed', 2: 'completed', 3: 'completed', 4: 'completed' });

      const activeFindings = res2.temuan.filter((t) => !t.resolved).length;
      setMessages([
        {
          id: `msg-${Date.now()}`,
          role: 'assistant',
          timestamp: nowTimeLabel(),
          content: `Pembukuan selesai diproses oleh 4 agen. Ditemukan ${res1.transaksi.length} transaksi dengan surplus/defisit bersih ${formatRupiah(
            res3.surplusDefisitBersih,
            true
          )} dan ${activeFindings} temuan yang perlu ditinjau.${
            activeFindings > 0
              ? ' Anda bisa langsung mengklarifikasi transaksi mencurigakan melalui chat ini.'
              : ''
          }`,
        },
      ]);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Terjadi kesalahan saat memproses pipeline multi-agent.';
      setErrorMessage(msg);
      setStatuses((prev) => ({ ...prev, [currentStep]: 'error' }));
    } finally {
      setIsRunning(false);
      setRunningLabel('');
    }
  };

  const handleRefreshAdvisor = async () => {
    if (!effectiveAgent3 || isRefreshingAdvisor) return;
    setIsRefreshingAdvisor(true);
    setErrorMessage(null);
    try {
      const res4 = await postJson<Agent4Result>('/api/agents/advise', {
        statement: effectiveAgent3,
        audit: agent2,
        jenisUsaha: jenisUsaha.trim() || 'UMKM / Usaha Kecil',
      });
      setAgent4(res4);
      setStatuses((prev) => ({ ...prev, 4: 'completed' }));
      setAdvisorStale(false);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Gagal menyegarkan analisis Agen 4.'
      );
    } finally {
      setIsRefreshingAdvisor(false);
    }
  };

  const handleUpdateCategory = (txId: string, kategori: AccountingCategory) => {
    if (!agent1) return;
    const nextAgent1: Agent1Result = {
      ...agent1,
      transaksi: agent1.transaksi.map((tx) =>
        tx.id === txId
          ? {
              ...tx,
              kategori,
              perluKlarifikasi: false,
              statusKlarifikasi: 'sudah_diklarifikasi',
              catatanAgen: `Kategori disesuaikan manual ke ${kategori}.`,
            }
          : tx
      ),
    };
    syncAfterTransactionChange(nextAgent1);
  };

  const handleDeleteTransaction = (txId: string) => {
    if (!agent1) return;
    const nextAgent1: Agent1Result = {
      ...agent1,
      transaksi: agent1.transaksi.filter((tx) => tx.id !== txId),
    };
    syncAfterTransactionChange(nextAgent1);
  };

  const handleToggleFindingResolve = (findingId: string) => {
    setAgent2((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        temuan: prev.temuan.map((f) =>
          f.id === findingId
            ? {
                ...f,
                resolved: !f.resolved,
                catatanResolusi: !f.resolved
                  ? 'Ditandai selesai secara manual.'
                  : undefined,
              }
            : f
        ),
      };
    });
  };

  const handleAskChatWithPrefill = (prompt: string) => {
    setChatInput(prompt);
    const el = document.getElementById('reconciliation-chat');
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => {
      document.getElementById('reconciliation-chat-input')?.focus();
    }, 250);
  };

  const handleSendChat = async (text: string) => {
    if (!agent1 || isChatSending) return;
    setErrorMessage(null);
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: nowTimeLabel(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setChatInput('');
    setIsChatSending(true);

    try {
      const response = await postJson<ChatUpdateResponse>('/api/agents/chat', {
        message: text,
        transaksi: agent1.transaksi,
        temuan: agent2?.temuan ?? [],
        history: messages,
        saldoAwal: saldoAwalNum,
        jenisUsaha: jenisUsaha.trim() || 'UMKM / Usaha Kecil',
      });

      const updatedIds: string[] = [];
      const deletedIds: string[] = [];
      let nextTransactions = [...agent1.transaksi];

      for (const patch of response.transactionPatches) {
        if (patch.action === 'delete') {
          const exists = nextTransactions.some((t) => t.id === patch.id);
          if (exists) {
            nextTransactions = nextTransactions.filter((t) => t.id !== patch.id);
            deletedIds.push(patch.id);
          }
        } else {
          nextTransactions = nextTransactions.map((tx) => {
            if (tx.id !== patch.id) return tx;
            updatedIds.push(patch.id);
            return {
              ...tx,
              keteranganBersih: patch.keteranganBersih ?? tx.keteranganBersih,
              kategori: patch.kategori ?? tx.kategori,
              tipe: patch.tipe ?? tx.tipe,
              nominal:
                typeof patch.nominal === 'number' && Number.isFinite(patch.nominal)
                  ? Math.max(0, Math.round(patch.nominal))
                  : tx.nominal,
              catatanAgen:
                patch.catatanAgen ??
                `Diperbarui melalui klarifikasi chat (${response.catatanResolusi}).`,
              perluKlarifikasi:
                typeof patch.perluKlarifikasi === 'boolean'
                  ? patch.perluKlarifikasi
                  : false,
              statusKlarifikasi: 'sudah_diklarifikasi',
            };
          });
        }
      }

      if (
        updatedIds.length > 0 ||
        deletedIds.length > 0 ||
        response.resolvedFindingIds.length > 0
      ) {
        syncAfterTransactionChange(
          { ...agent1, transaksi: nextTransactions },
          response.resolvedFindingIds,
          response.catatanResolusi
        );
      }

      const assistantMsg: ChatMessage = {
        id: `asst-${Date.now()}`,
        role: 'assistant',
        content: response.reply,
        timestamp: nowTimeLabel(),
        updatedTransactionIds: updatedIds,
        deletedTransactionIds: deletedIds,
        resolvedFindingIds: response.resolvedFindingIds,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Gagal mengirim pesan rekonsiliasi.';
      setErrorMessage(msg);
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: `Maaf, permintaan belum bisa diproses: ${msg}`,
          timestamp: nowTimeLabel(),
        },
      ]);
    } finally {
      setIsChatSending(false);
    }
  };

  const handleDownloadCsv = () => {
    if (!agent1) return;
    const csv = generateCsvContent(agent1.transaksi);
    downloadTextFile('kasrapi-transaksi-terkategori.csv', csv, 'text/csv;charset=utf-8;');
  };

  const handleDownloadMarkdown = () => {
    if (!agent1) return;
    const md = generateMarkdownReport({
      jenisUsaha: jenisUsaha.trim() || 'UMKM / Usaha Kecil',
      agent1,
      agent2,
      agent3: effectiveAgent3,
      agent4,
    });
    downloadTextFile(
      'kasrapi-laporan-keuangan.md',
      md,
      'text/markdown;charset=utf-8;'
    );
  };

  const pipelineSteps: PipelineStepInfo[] = useMemo(
    () => [
      {
        id: 1,
        title: 'Pengurai & Kategori',
        subtitle: 'Pisah kredit/debet & rapikan teks',
        status: statuses[1],
        summaryText: agent1
          ? `${agent1.transaksi.length} baris · ${agent1.periodeTerdeteksi}`
          : 'Belum dijalankan',
      },
      {
        id: 2,
        title: 'Audit Anomali',
        subtitle: 'Cek ganda, lonjakan & selisih',
        status: statuses[2],
        summaryText: agent2
          ? `${openAnomaliesCount} aktif · ${resolvedAnomaliesCount} selesai`
          : 'Belum dijalankan',
      },
      {
        id: 3,
        title: 'Arus Kas & Laba Rugi',
        subtitle: 'Hitung margin & saldo akhir',
        status: statuses[3],
        summaryText: effectiveAgent3
          ? `Margin ${effectiveAgent3.marginLabaBersih}%`
          : 'Belum dijalankan',
      },
      {
        id: 4,
        title: 'Kesehatan Kas & Pajak',
        subtitle: 'Tips hemat & kesiapan PPh UMKM',
        status: statuses[4],
        summaryText: agent4
          ? `Status: ${agent4.statusKesehatan}${advisorStale ? ' (perlu segarkan)' : ''}`
          : 'Belum dijalankan',
      },
    ],
    [
      statuses,
      agent1,
      agent2,
      effectiveAgent3,
      agent4,
      openAnomaliesCount,
      resolvedAnomaliesCount,
      advisorStale,
    ]
  );

  const chatSuggestions = useMemo(() => {
    const tips: string[] = [];
    const unclear = agent1?.transaksi.find((t) => t.perluKlarifikasi);
    if (unclear) {
      tips.push(
        `Transaksi ${formatRupiah(unclear.nominal)} tanggal ${unclear.tanggal} itu pembelian stok barang, tolong perbarui laporannya`
      );
    }
    const dupFinding = agent2?.temuan.find(
      (f) => !f.resolved && f.jenis === 'duplikat'
    );
    if (dupFinding) {
      tips.push(
        `Salah satu transaksi ganda ${formatRupiah(
          dupFinding.nominalTerkait
        )} memang duplikat, hapus satu dan hitung ulang`
      );
    }
    if (tips.length < 2 && effectiveAgent3) {
      tips.push('Bagaimana cara menekan pengeluaran terbesar bulan ini?');
    }
    if (tips.length < 3 && agent4) {
      tips.push('Berapa estimasi PPh Final UMKM 0,5% bulan ini?');
    }
    return tips.slice(0, 3);
  }, [agent1, agent2, effectiveAgent3, agent4]);

  const hasAnyResult = Boolean(agent1);

  return (
    <div id="top" className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <TopBar
        activeTab={activeAgent}
        onSelectTab={setActiveAgent}
        onScrollToChat={() => {
          document
            .getElementById('reconciliation-chat')
            ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }}
        onDownloadReport={handleDownloadMarkdown}
        canDownload={hasAnyResult}
      />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 flex flex-col gap-5">
        {/* Compact Workspace Title */}
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              KasRapi Multi-Agent Bookkeeping &amp; Reconciliation
            </h1>
            <p className="text-sm text-slate-600 mt-1 max-w-3xl">
              Ubah catatan mutasi rekening yang berantakan menjadi transaksi rapi, temuan audit, laporan laba rugi sederhana, dan panduan kesehatan kas dalam satu alur kerja.
            </p>
          </div>
          {hasAnyResult && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                <span>Unduh Tabel (.csv)</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadMarkdown}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                <span>Unduh Laporan (.md)</span>
              </button>
            </div>
          )}
        </div>

        {/* Error Alert Banner */}
        {errorMessage && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 flex items-start justify-between gap-3 text-xs text-red-800"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="leading-relaxed">{errorMessage}</p>
            </div>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              aria-label="Tutup pesan kesalahan"
              className="text-red-500 hover:text-red-800 p-0.5 rounded cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Top Pipeline Visualization */}
        <PipelineStrip
          steps={pipelineSteps}
          activeAgent={activeAgent}
          onSelectAgent={setActiveAgent}
        />

        {/* Split Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-[380px_minmax(0,1fr)] gap-5 items-start">
          {/* Left Panel: Mutation Input */}
          <InputPanel
            rawData={rawData}
            onChangeRawData={setRawData}
            saldoAwal={saldoAwal}
            onChangeSaldoAwal={setSaldoAwal}
            saldoAkhirTercatat={saldoAkhirTercatat}
            onChangeSaldoAkhirTercatat={setSaldoAkhirTercatat}
            jenisUsaha={jenisUsaha}
            onChangeJenisUsaha={setJenisUsaha}
            onLoadSample={handleLoadSample}
            onReset={handleReset}
            onRunPipeline={handleRunPipeline}
            isRunning={isRunning}
            runningLabel={runningLabel}
          />

          {/* Right Panel: KPI Summary, Inspection Tabs & Chatbox */}
          <div className="flex flex-col gap-5 min-w-0">
            <SummaryCards
              totalPemasukan={liveStatementNumbers?.totalPemasukan ?? 0}
              totalPengeluaran={liveStatementNumbers?.totalPengeluaran ?? 0}
              surplusDefisitBersih={liveStatementNumbers?.surplusDefisitBersih ?? 0}
              marginLabaBersih={liveStatementNumbers?.marginLabaBersih ?? 0}
              openAnomaliesCount={openAnomaliesCount}
              resolvedAnomaliesCount={resolvedAnomaliesCount}
              hasData={Boolean(liveStatementNumbers)}
            />

            {/* Inspection Workspace Card */}
            <section
              aria-label="Hasil inspeksi agen"
              className="bg-white border border-slate-200 rounded-xl overflow-hidden"
            >
              {/* Tabs bar + export quick action */}
              <div className="px-4 sm:px-5 pt-3 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 bg-slate-50/50">
                <div className="flex items-center gap-1 overflow-x-auto pb-2 sm:pb-0">
                  {(
                    [
                      [1, 'Transaksi Terkategori'],
                      [2, `Audit${openAnomaliesCount > 0 ? ` (${openAnomaliesCount})` : ''}`],
                      [3, 'Laba Rugi & Arus Kas'],
                      [4, 'Kesehatan & Pajak'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setActiveAgent(id)}
                      className={`px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                        activeAgent === id
                          ? 'border-emerald-700 text-emerald-800'
                          : 'border-transparent text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {hasAnyResult && (
                  <button
                    type="button"
                    onClick={handleDownloadCsv}
                    className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 hover:text-emerald-800 pb-2 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ekspor CSV</span>
                  </button>
                )}
              </div>

              {/* Active Agent Body */}
              <div className="p-4 sm:p-5">
                {activeAgent === 1 &&
                  (agent1 ? (
                    <Agent1TableView
                      result={agent1}
                      onUpdateCategory={handleUpdateCategory}
                      onDeleteTransaction={handleDeleteTransaction}
                      onAskChat={handleAskChatWithPrefill}
                    />
                  ) : statuses[1] === 'running' ? (
                    <LoadingState
                      title="Agen 1 sedang mengurai dan mengelompokkan transaksi..."
                      subtitle="Membersihkan keterangan bank, memisahkan kredit/debet, dan menentukan kategori akuntansi."
                    />
                  ) : (
                    <EmptyWorkspaceState onLoadSample={handleLoadSample} />
                  ))}

                {activeAgent === 2 &&
                  (agent2 ? (
                    <Agent2AuditView
                      result={agent2}
                      saldoAwal={saldoAwalNum}
                      onToggleResolve={handleToggleFindingResolve}
                      onAskChat={handleAskChatWithPrefill}
                    />
                  ) : statuses[2] === 'running' ? (
                    <LoadingState
                      title="Agen 2 sedang memeriksa anomali dan potensi transaksi ganda..."
                      subtitle="Mendeteksi duplikat, lonjakan nominal, keterangan tidak jelas, dan selisih saldo."
                    />
                  ) : (
                    <EmptyTabState
                      label="Hasil audit & rekonsiliasi akan muncul di sini setelah Agen 2 selesai bekerja."
                      hasSample={!rawData}
                      onLoadSample={handleLoadSample}
                    />
                  ))}

                {activeAgent === 3 &&
                  (effectiveAgent3 ? (
                    <Agent3StatementView result={effectiveAgent3} />
                  ) : statuses[3] === 'running' ? (
                    <LoadingState
                      title="Agen 3 sedang menyusun Laporan Laba Rugi dan Arus Kas..."
                      subtitle="Menghitung total pemasukan, HPP, beban operasional, margin bersih, dan saldo akhir."
                    />
                  ) : (
                    <EmptyTabState
                      label="Laporan Laba Rugi sederhana dan Laporan Arus Kas akan ditampilkan di sini setelah Agen 3 selesai."
                      hasSample={!rawData}
                      onLoadSample={handleLoadSample}
                    />
                  ))}

                {activeAgent === 4 &&
                  (agent4 ? (
                    <Agent4AdvisorView
                      result={agent4}
                      isRefreshing={isRefreshingAdvisor}
                      onRefresh={handleRefreshAdvisor}
                      isStale={advisorStale}
                    />
                  ) : statuses[4] === 'running' ? (
                    <LoadingState
                      title="Agen 4 sedang menganalisis kesehatan kas dan kesiapan pajak..."
                      subtitle="Menyiapkan 3 prioritas penghematan dan ringkasan pajak UMKM yang mudah dipahami."
                    />
                  ) : (
                    <EmptyTabState
                      label="Ringkasan kesehatan kas dan catatan persiapan pajak akan muncul setelah Agen 4 selesai."
                      hasSample={!rawData}
                      onLoadSample={handleLoadSample}
                    />
                  ))}
              </div>
            </section>

            {/* Interactive Multi-Agent Chatbox */}
            <ReconciliationChat
              messages={messages}
              inputValue={chatInput}
              onChangeInput={setChatInput}
              onSend={handleSendChat}
              isSending={isChatSending}
              disabled={!agent1 || isRunning}
              suggestions={chatSuggestions}
            />
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white mt-6">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-slate-500">
          <span>KasRapi Multi-Agent Bookkeeping &amp; Reconciliation</span>
          <span>
            Estimasi laporan dan catatan pajak bersifat bantu pencatatan awal; konsultasikan SPT resmi dengan konsultan pajak terdaftar.
          </span>
        </div>
      </footer>
    </div>
  );
}

function LoadingState({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="py-12 px-4 flex flex-col items-center text-center gap-3">
      <Loader2 className="w-6 h-6 text-emerald-700 animate-spin" aria-hidden="true" />
      <div className="space-y-1 max-w-md">
        <p className="text-sm font-semibold text-slate-900">{title}</p>
        <p className="text-xs text-slate-500 leading-relaxed">{subtitle}</p>
      </div>
      <div className="w-full max-w-lg space-y-2 pt-3">
        <div className="h-8 bg-slate-100 rounded-md animate-pulse" />
        <div className="h-8 bg-slate-100 rounded-md animate-pulse" />
        <div className="h-8 bg-slate-100 rounded-md animate-pulse" />
      </div>
    </div>
  );
}

function EmptyWorkspaceState({ onLoadSample }: { onLoadSample: () => void }) {
  return (
    <div className="py-12 px-6 text-center flex flex-col items-center gap-3">
      <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
        <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />
      </div>
      <div className="space-y-1 max-w-md">
        <h3 className="text-sm font-semibold text-slate-900">
          Siap merapikan catatan keuangan Anda
        </h3>
        <p className="text-xs text-slate-500 leading-relaxed">
          Tempel data mutasi rekening di panel kiri atau muat 25 contoh transaksi UMKM, lalu klik &ldquo;Rapikan Pembukuan Multi-Agent&rdquo;.
        </p>
      </div>
      <button
        type="button"
        onClick={onLoadSample}
        className="mt-1 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer"
      >
        <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Muat 25 Contoh Mutasi Rekening UMKM</span>
      </button>
    </div>
  );
}

function EmptyTabState({
  label,
  hasSample,
  onLoadSample,
}: {
  label: string;
  hasSample: boolean;
  onLoadSample: () => void;
}) {
  return (
    <div className="py-12 px-6 text-center flex flex-col items-center gap-3">
      <p className="text-xs text-slate-500 max-w-md leading-relaxed">{label}</p>
      {hasSample && (
        <button
          type="button"
          onClick={onLoadSample}
          className="text-xs font-medium text-emerald-700 hover:text-emerald-800 cursor-pointer"
        >
          Muat contoh data untuk mencoba
        </button>
      )}
    </div>
  );
}
