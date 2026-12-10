import { formatPlate } from '../utils/format';

interface PlateBadgeProps {
  placa: string;
  size?: 'sm' | 'md';
}

/**
 * Nielsen #2 (Correspondência entre o Sistema e o Mundo Real):
 * Badge estilizada que remete à placa veicular padrão Mercosul/Brasil em fonte monoespaçada.
 */
export function PlateBadge({ placa, size = 'sm' }: PlateBadgeProps) {
  const formatted = formatPlate(placa);
  const textClass = size === 'md' ? 'px-2.5 py-1 text-sm' : 'px-2 py-0.5 text-xs';

  return (
    <span className="inline-flex flex-col overflow-hidden rounded border border-[#CBD5E1] bg-white align-middle">
      <span className="h-1 w-full bg-[#1D4ED8]" aria-hidden="true" />
      <span
        className={`font-mono font-semibold tracking-wider text-[#0F172A] tabular-nums ${textClass}`}
      >
        {formatted}
      </span>
    </span>
  );
}
