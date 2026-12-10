import { Keyboard, ShieldCheck, Wrench } from 'lucide-react';
import { Modal } from './Modal';

interface QuickGuideModalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Nielsen #10 (Ajuda e Documentação) e #7 (Flexibilidade e Eficiência de Uso):
 * Painel discreto de Guia Rápido e Atalhos de Teclado acessível pelo menu inferior.
 */
export function QuickGuideModal({ open, onClose }: QuickGuideModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Guia Rápido e Atalhos"
      maxWidthClass="max-w-xl"
      footer={
        <div className="flex w-full justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-[#E2E8F0] bg-white px-3.5 py-1.5 text-sm font-medium text-[#0F172A] hover:bg-slate-50"
          >
            Fechar
          </button>
        </div>
      }
    >
      <div className="space-y-5 text-sm text-slate-700">
        <section>
          <div className="mb-2 flex items-center gap-2 font-semibold text-[#0F172A]">
            <Keyboard className="h-4 w-4 text-[#2563EB]" strokeWidth={1.75} />
            <span>Atalhos de Teclado</span>
          </div>
          <div className="divide-y divide-[#E2E8F0] rounded border border-[#E2E8F0]">
            <div className="flex items-center justify-between px-3 py-2">
              <span>Busca global por placa, cliente ou OS</span>
              <kbd className="rounded border border-[#CBD5E1] bg-[#F8FAFC] px-2 py-0.5 font-mono text-xs text-[#0F172A]">
                Ctrl+K ou /
              </kbd>
            </div>
            <div className="flex items-center justify-between px-3 py-2">
              <span>Fechar modais e menus abertos</span>
              <kbd className="rounded border border-[#CBD5E1] bg-[#F8FAFC] px-2 py-0.5 font-mono text-xs text-[#0F172A]">
                ESC
              </kbd>
            </div>
          </div>
        </section>

        <section>
          <div className="mb-2 flex items-center gap-2 font-semibold text-[#0F172A]">
            <Wrench className="h-4 w-4 text-[#0284C7]" strokeWidth={1.75} />
            <span>Regras Operacionais da Oficina</span>
          </div>
          <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-slate-600">
            <li>
              <strong>Aprovação e Versão:</strong> qualquer alteração de serviço, peça ou desconto
              incrementa a versão do orçamento e exige nova aprovação do cliente.
            </li>
            <li>
              <strong>Baixa Automática de Estoque:</strong> as peças aplicadas no orçamento são
              consumidas do estoque no exato momento em que a OS passa para <em>Em Execução</em>.
            </li>
            <li>
              <strong>Cancelamento com Estorno:</strong> cancelar uma OS que já estava em execução
              gera estorno automático das peças consumidas para o inventário.
            </li>
            <li>
              <strong>Conclusão:</strong> todos os itens de serviço precisam ser confirmados como
              realizados antes de concluir a ordem.
            </li>
          </ul>
        </section>

        <section>
          <div className="mb-2 flex items-center gap-2 font-semibold text-[#0F172A]">
            <ShieldCheck className="h-4 w-4 text-[#059669]" strokeWidth={1.75} />
            <span>Perfis de Acesso (RBAC)</span>
          </div>
          <div className="grid grid-cols-1 gap-2 text-xs text-slate-600 sm:grid-cols-3">
            <div className="rounded border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
              <div className="font-mono font-semibold text-[#0F172A]">demo.admin</div>
              <div className="mt-0.5">Acesso completo, equipe, estoque, financeiro e admin.</div>
            </div>
            <div className="rounded border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
              <div className="font-mono font-semibold text-[#0F172A]">demo.recepcao</div>
              <div className="mt-0.5">Cadastros, abertura de OS, orçamentos e pagamentos.</div>
            </div>
            <div className="rounded border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
              <div className="font-mono font-semibold text-[#0F172A]">demo.mecanico</div>
              <div className="mt-0.5">Ordens atribuídas, diagnóstico e baixa de serviços.</div>
            </div>
          </div>
        </section>
      </div>
    </Modal>
  );
}
