import { type ChangeEvent, type DragEvent, useRef, useState } from 'react';
import {
  FileSpreadsheet,
  Loader2,
  Play,
  RotateCcw,
  Upload,
} from 'lucide-react';

interface InputPanelProps {
  rawData: string;
  onChangeRawData: (value: string) => void;
  saldoAwal: string;
  onChangeSaldoAwal: (value: string) => void;
  saldoAkhirTercatat: string;
  onChangeSaldoAkhirTercatat: (value: string) => void;
  jenisUsaha: string;
  onChangeJenisUsaha: (value: string) => void;
  onLoadSample: () => void;
  onReset: () => void;
  onRunPipeline: () => void;
  isRunning: boolean;
  runningLabel: string;
}

export function InputPanel({
  rawData,
  onChangeRawData,
  saldoAwal,
  onChangeSaldoAwal,
  saldoAkhirTercatat,
  onChangeSaldoAkhirTercatat,
  jenisUsaha,
  onChangeJenisUsaha,
  onLoadSample,
  onReset,
  onRunPipeline,
  isRunning,
  runningLabel,
}: InputPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);

  const lineCount = rawData
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean).length;

  const readFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      onChangeRawData(content);
      setUploadedFileName(file.name);
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) readFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) readFile(file);
  };

  return (
    <aside
      aria-label="Panel input data mutasi"
      className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col gap-4 h-fit lg:sticky lg:top-20"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Data Mutasi Rekening
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
            Tempel CSV, salinan Excel, atau catatan kas bebas untuk diurai otomatis oleh 4 Agen AI.
          </p>
        </div>
        {rawData && (
          <button
            type="button"
            onClick={() => {
              setUploadedFileName(null);
              onReset();
            }}
            disabled={isRunning}
            title="Bersihkan input"
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors cursor-pointer shrink-0 disabled:opacity-50"
            aria-label="Bersihkan data input"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Action helpers: Sample & File Upload */}
      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={() => {
            setUploadedFileName(null);
            onLoadSample();
          }}
          disabled={isRunning}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
        >
          <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">Muat 25 Contoh Mutasi Rekening UMKM</span>
        </button>

        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.txt,text/csv,text/plain"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isRunning}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
          >
            <Upload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Unggah File .csv / .txt</span>
          </button>
        </div>
      </div>

      {/* Raw Data Textarea with drag-and-drop */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className="flex flex-col gap-1.5"
      >
        <div className="flex items-center justify-between text-xs">
          <label
            htmlFor="raw-mutasi-input"
            className="font-medium text-slate-700"
          >
            Catatan Mutasi Mentah
          </label>
          <span className="text-slate-500 font-mono tabular-nums">
            {uploadedFileName ? `${uploadedFileName} · ` : ''}
            {lineCount} baris
          </span>
        </div>
        <textarea
          id="raw-mutasi-input"
          value={rawData}
          onChange={(e) => {
            onChangeRawData(e.target.value);
            if (uploadedFileName) setUploadedFileName(null);
          }}
          disabled={isRunning}
          rows={11}
          placeholder={`Contoh format CSV atau teks bebas:\n2026-03-01, QRIS SETTLEMENT, 0, 3420000\n2026-03-02, Beli biji kopi PT Roastery, 2850000, 0\n2026-03-12, TRSF DB KE 7120088192, 1500000, 0`}
          className={`w-full rounded-lg border px-3 py-2.5 text-xs font-mono leading-relaxed text-slate-800 placeholder:text-slate-400 resize-y focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 ledger-scroll transition-colors ${
            isDragging
              ? 'border-emerald-600 bg-emerald-50/40'
              : 'border-slate-200 bg-slate-50/50'
          }`}
        />
      </div>

      {/* Optional context fields */}
      <div className="flex flex-col gap-3 pt-2 border-t border-slate-100">
        <div>
          <label
            htmlFor="jenis-usaha-input"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            Jenis Usaha / Organisasi{' '}
            <span className="text-slate-400 font-normal">(opsional)</span>
          </label>
          <input
            id="jenis-usaha-input"
            type="text"
            value={jenisUsaha}
            onChange={(e) => onChangeJenisUsaha(e.target.value)}
            disabled={isRunning}
            placeholder="Misal: Kedai Kopi, Yayasan Pendidikan, Toko Kelontong"
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="saldo-awal-input"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Saldo Awal Periode (Rp){' '}
              <span className="text-slate-400 font-normal">(opsional)</span>
            </label>
            <input
              id="saldo-awal-input"
              type="text"
              inputMode="numeric"
              value={saldoAwal}
              onChange={(e) =>
                onChangeSaldoAwal(e.target.value.replace(/[^\d]/g, ''))
              }
              disabled={isRunning}
              placeholder="0"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-mono tabular-nums text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
            />
          </div>

          <div>
            <label
              htmlFor="saldo-akhir-input"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Saldo Akhir Bank (Rp){' '}
              <span className="text-slate-400 font-normal">(cek selisih)</span>
            </label>
            <input
              id="saldo-akhir-input"
              type="text"
              inputMode="numeric"
              value={saldoAkhirTercatat}
              onChange={(e) =>
                onChangeSaldoAkhirTercatat(e.target.value.replace(/[^\d]/g, ''))
              }
              disabled={isRunning}
              placeholder="Opsional"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-mono tabular-nums text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
            />
          </div>
        </div>
      </div>

      {/* Primary Action */}
      <button
        type="button"
        onClick={onRunPipeline}
        disabled={isRunning || !rawData.trim()}
        className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 ${
          isRunning || !rawData.trim()
            ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
            : 'bg-emerald-700 text-white hover:bg-emerald-800 cursor-pointer'
        }`}
      >
        {isRunning ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
            <span className="truncate">{runningLabel || 'Memproses 4 Agen...'}</span>
          </>
        ) : (
          <>
            <Play className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Rapikan Pembukuan Multi-Agent</span>
          </>
        )}
      </button>
    </aside>
  );
}
