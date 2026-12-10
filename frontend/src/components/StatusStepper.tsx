import { Check, XCircle } from 'lucide-react';
import type { StatusOS } from '../types';

const STEPS: { key: StatusOS; label: string }[] = [
  { key: 'aberta', label: 'Recepção' },
  { key: 'diagnostico', label: 'Diagnóstico' },
  { key: 'aguardando', label: 'Orçamento' },
  { key: 'aprovada', label: 'Aprovado' },
  { key: 'execucao', label: 'Em Execução' },
  { key: 'concluida', label: 'Concluído' },
  { key: 'entregue', label: 'Entregue' },
];

interface StatusStepperProps {
  status: StatusOS;
}

/**
 * Nielsen #1 (Visibilidade do Status do Sistema):
 * Stepper horizontal no topo da Ordem de Serviço indicando etapa atual e concluídas.
 */
export function StatusStepper({ status }: StatusStepperProps) {
  if (status === 'cancelada') {
    return (
      <div className="flex items-center gap-2.5 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-[#B91C1C]">
        <XCircle className="h-4 w-4 shrink-0 text-[#DC2626]" strokeWidth={1.75} />
        <span>Ordem de Serviço Cancelada — estoque e movimentações vinculadas estornados.</span>
      </div>
    );
  }

  const currentIndex = STEPS.findIndex((s) => s.key === status);

  return (
    <div className="rounded-md border border-[#E2E8F0] bg-white px-4 py-3">
      <ol className="flex flex-wrap items-center justify-between gap-2">
        {STEPS.map((step, idx) => {
          const isCompleted = idx < currentIndex;
          const isCurrent = idx === currentIndex;

          const circleClass = isCompleted
            ? 'border-[#059669] bg-[#059669] text-white'
            : isCurrent
              ? step.key === 'aguardando'
                ? 'border-[#D97706] bg-[#D97706] text-white'
                : step.key === 'execucao'
                  ? 'border-[#0284C7] bg-[#0284C7] text-white'
                  : 'border-[#2563EB] bg-[#2563EB] text-white'
              : 'border-[#CBD5E1] bg-[#F8FAFC] text-slate-400';

          const labelClass = isCurrent
            ? 'font-semibold text-[#0F172A]'
            : isCompleted
              ? 'font-medium text-[#059669]'
              : 'text-slate-400';

          return (
            <li key={step.key} className="flex flex-1 items-center gap-2 min-w-[100px]">
              <div
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-mono font-semibold ${circleClass}`}
              >
                {isCompleted ? <Check className="h-3.5 w-3.5" strokeWidth={2.25} /> : idx + 1}
              </div>
              <span className={`text-xs whitespace-nowrap ${labelClass}`}>{step.label}</span>
              {idx < STEPS.length - 1 && (
                <div
                  className={`hidden h-px flex-1 sm:block ${
                    isCompleted ? 'bg-[#059669]' : 'bg-[#E2E8F0]'
                  }`}
                  aria-hidden="true"
                />
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
