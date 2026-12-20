import { type FormEvent, useEffect, useRef } from 'react';
import { Loader2, Send } from 'lucide-react';
import type { ChatMessage } from '../types.ts';

interface ReconciliationChatProps {
  messages: ChatMessage[];
  inputValue: string;
  onChangeInput: (val: string) => void;
  onSend: (text: string) => void;
  isSending: boolean;
  disabled: boolean;
  suggestions: string[];
}

export function ReconciliationChat({
  messages,
  inputValue,
  onChangeInput,
  onSend,
  isSending,
  disabled,
  suggestions,
}: ReconciliationChatProps) {
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length, isSending]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim() || isSending || disabled) return;
    onSend(inputValue.trim());
  };

  return (
    <section
      id="reconciliation-chat"
      aria-label="Chatbox Rekonsiliasi Multi-Agent"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
    >
      <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Chatbox Rekonsiliasi Multi-Agent
          </h2>
          <p className="text-xs text-slate-500">
            Klarifikasi transaksi mencurigakan, hapus duplikat, atau tanyakan analisis arus kas secara langsung.
          </p>
        </div>
      </div>

      {/* Message log */}
      <div className="max-h-72 overflow-y-auto px-5 py-4 space-y-3 ledger-scroll bg-white">
        {messages.length === 0 ? (
          <div className="text-xs text-slate-500 py-2">
            {disabled
              ? 'Jalankan "Rapikan Pembukuan Multi-Agent" terlebih dahulu agar Anda dapat mengklarifikasi transaksi dan memperbarui laporan lewat percakapan.'
              : 'Belum ada percakapan. Gunakan saran cepat di bawah atau ketik klarifikasi transaksi Anda.'}
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            const updatedCount = msg.updatedTransactionIds?.length ?? 0;
            const deletedCount = msg.deletedTransactionIds?.length ?? 0;
            const resolvedCount = msg.resolvedFindingIds?.length ?? 0;

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    isUser
                      ? 'bg-emerald-700 text-white'
                      : 'bg-slate-100 text-slate-800'
                  }`}
                >
                  <p className="whitespace-pre-line">{msg.content}</p>
                  {!isUser && (updatedCount > 0 || deletedCount > 0 || resolvedCount > 0) && (
                    <div className="mt-2 pt-2 border-t border-slate-200/80 text-[11px] font-medium text-emerald-800 flex flex-wrap gap-x-2 gap-y-0.5">
                      {updatedCount > 0 && (
                        <span>
                          {updatedCount} transaksi diperbarui ({msg.updatedTransactionIds!.join(', ')})
                        </span>
                      )}
                      {deletedCount > 0 && (
                        <span>
                          {deletedCount} duplikat dihapus ({msg.deletedTransactionIds!.join(', ')})
                        </span>
                      )}
                      {resolvedCount > 0 && (
                        <span>{resolvedCount} temuan audit diselesaikan</span>
                      )}
                    </div>
                  )}
                </div>
                <span className="text-[11px] text-slate-400 mt-1 px-1">
                  {isUser ? 'Anda' : 'Asisten KasRapi'} · {msg.timestamp}
                </span>
              </div>
            );
          })
        )}

        {isSending && (
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-700" aria-hidden="true" />
            <span>Memproses klarifikasi dan memperbarui laporan...</span>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Suggestion prompts */}
      {!disabled && suggestions.length > 0 && (
        <div className="px-5 py-2 border-t border-slate-100 bg-slate-50/40 flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-slate-500 shrink-0">Coba:</span>
          {suggestions.map((s, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                onChangeInput(s);
                inputRef.current?.focus();
              }}
              className="text-left text-[11px] text-slate-700 hover:text-emerald-800 bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-200 rounded-md px-2.5 py-1 transition-colors cursor-pointer truncate max-w-full sm:max-w-xs"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {/* Input form */}
      <form
        onSubmit={handleSubmit}
        className="p-3.5 border-t border-slate-200 bg-white flex items-center gap-2"
      >
        <input
          ref={inputRef}
          id="reconciliation-chat-input"
          type="text"
          value={inputValue}
          onChange={(e) => onChangeInput(e.target.value)}
          disabled={disabled || isSending}
          placeholder='Contoh: "Transaksi Rp 1.500.000 tanggal 12 itu pembelian stok barang, tolong perbarui laporannya"'
          className="flex-1 min-w-0 rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:bg-white disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={disabled || isSending || !inputValue.trim()}
          className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
            disabled || isSending || !inputValue.trim()
              ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
              : 'bg-emerald-700 text-white hover:bg-emerald-800 cursor-pointer'
          }`}
        >
          <Send className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Kirim</span>
        </button>
      </form>
    </section>
  );
}
