import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Circle,
  Loader2,
} from 'lucide-react';
import type { AgentId, AgentStatus } from '../types.ts';

export interface PipelineStepInfo {
  id: AgentId;
  title: string;
  subtitle: string;
  status: AgentStatus;
  summaryText: string;
}

interface PipelineStripProps {
  steps: PipelineStepInfo[];
  activeAgent: AgentId;
  onSelectAgent: (id: AgentId) => void;
}

export function PipelineStrip({
  steps,
  activeAgent,
  onSelectAgent,
}: PipelineStripProps) {
  return (
    <section
      aria-label="Pipeline 4 Agen AI"
      className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 mb-4">
        <h2 className="text-sm font-semibold text-slate-900">
          Pipeline 4 Agen Pembukuan
        </h2>
        <p className="text-xs text-slate-500">
          Pilih tahap agen untuk memeriksa hasil kerja dan rinciannya
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {steps.map((step, index) => {
          const isActive = activeAgent === step.id;
          const statusLabel =
            step.status === 'running'
              ? 'Memproses'
              : step.status === 'completed'
              ? 'Selesai'
              : step.status === 'error'
              ? 'Gagal'
              : 'Menunggu';

          const statusColor =
            step.status === 'running'
              ? 'text-emerald-700'
              : step.status === 'completed'
              ? 'text-emerald-700'
              : step.status === 'error'
              ? 'text-red-700'
              : 'text-slate-500';

          return (
            <div key={step.id} className="relative flex items-stretch">
              <button
                type="button"
                onClick={() => onSelectAgent(step.id)}
                aria-pressed={isActive}
                className={`w-full text-left rounded-lg p-3.5 transition-colors border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 cursor-pointer flex flex-col justify-between gap-2 ${
                  isActive
                    ? 'bg-emerald-50/60 border-emerald-600'
                    : 'bg-slate-50/60 border-slate-200 hover:bg-slate-100/70 hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <span>Agen {step.id}</span>
                    <span aria-hidden="true">·</span>
                    <span className={statusColor}>{statusLabel}</span>
                  </div>
                  <div className="shrink-0 mt-0.5">
                    {step.status === 'running' ? (
                      <Loader2
                        className="w-4 h-4 text-emerald-700 animate-spin"
                        aria-hidden="true"
                      />
                    ) : step.status === 'completed' ? (
                      <CheckCircle2
                        className="w-4 h-4 text-emerald-700"
                        aria-hidden="true"
                      />
                    ) : step.status === 'error' ? (
                      <AlertCircle
                        className="w-4 h-4 text-red-600"
                        aria-hidden="true"
                      />
                    ) : (
                      <Circle
                        className="w-4 h-4 text-slate-300"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                </div>

                <div>
                  <div className="text-sm font-semibold text-slate-900 leading-snug">
                    {step.title}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5 leading-snug">
                    {step.subtitle}
                  </div>
                </div>

                <div className="text-xs font-mono tabular-nums text-slate-700 pt-1 border-t border-slate-200/70 truncate">
                  {step.summaryText}
                </div>
              </button>

              {index < steps.length - 1 && (
                <ChevronRight
                  className="hidden lg:block w-4 h-4 text-slate-300 absolute -right-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none"
                  aria-hidden="true"
                />
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
