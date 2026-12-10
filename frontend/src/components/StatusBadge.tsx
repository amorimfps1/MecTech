import type { StatusOS } from '../types';

const STATUS_STYLES: Record<StatusOS, { bg: string; text: string; border: string; dot: string }> = {
  aberta: {
    bg: 'bg-slate-100',
    text: 'text-slate-700',
    border: 'border-slate-300',
    dot: 'bg-slate-500',
  },
  diagnostico: {
    bg: 'bg-slate-100',
    text: 'text-[#0F172A]',
    border: 'border-slate-300',
    dot: 'bg-[#0F172A]',
  },
  aguardando: {
    bg: 'bg-amber-50',
    text: 'text-[#B45309]',
    border: 'border-amber-300',
    dot: 'bg-[#D97706]',
  },
  aprovada: {
    bg: 'bg-blue-50',
    text: 'text-[#1D4ED8]',
    border: 'border-blue-300',
    dot: 'bg-[#2563EB]',
  },
  execucao: {
    bg: 'bg-sky-50',
    text: 'text-[#0369A1]',
    border: 'border-sky-300',
    dot: 'bg-[#0284C7]',
  },
  concluida: {
    bg: 'bg-emerald-50',
    text: 'text-[#047857]',
    border: 'border-emerald-300',
    dot: 'bg-[#059669]',
  },
  entregue: {
    bg: 'bg-emerald-50',
    text: 'text-[#065F46]',
    border: 'border-emerald-300',
    dot: 'bg-[#059669]',
  },
  cancelada: {
    bg: 'bg-red-50',
    text: 'text-[#B91C1C]',
    border: 'border-red-300',
    dot: 'bg-[#DC2626]',
  },
};

interface StatusBadgeProps {
  status: StatusOS;
  label: string;
}

/**
 * Nielsen #4 (Consistência e Padrões):
 * Cores semânticas rigorosas padronizadas em todas as telas e listagens.
 */
export function StatusBadge({ status, label }: StatusBadgeProps) {
  const style = STATUS_STYLES[status] ?? STATUS_STYLES.aberta;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${style.bg} ${style.text} ${style.border}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} aria-hidden="true" />
      {label}
    </span>
  );
}
