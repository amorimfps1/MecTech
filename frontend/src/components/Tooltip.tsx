import { useState } from 'react';
import { HelpCircle } from 'lucide-react';

interface TooltipProps {
  text: string;
}

/**
 * Nielsen #10 (Ajuda e Documentação):
 * Tooltip explicativo para regras de negócio específicas da oficina.
 */
export function Tooltip({ text }: TooltipProps) {
  const [open, setOpen] = useState(false);

  return (
    <span
      className="relative inline-flex items-center align-middle"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        onBlur={() => setOpen(false)}
        className="ml-1 inline-flex text-slate-400 hover:text-[#0F172A]"
        aria-label="Ajuda sobre regra de negócio"
      >
        <HelpCircle className="h-3.5 w-3.5" strokeWidth={1.75} />
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute bottom-full left-1/2 z-40 mb-1.5 w-64 -translate-x-1/2 rounded border border-[#E2E8F0] bg-[#0F172A] px-2.5 py-2 text-xs font-normal leading-relaxed text-white shadow-sm"
        >
          {text}
        </span>
      )}
    </span>
  );
}
