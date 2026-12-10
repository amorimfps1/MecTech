import { ExternalLink, ShieldCheck } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

export function ConfiguracoesPage() {
  const { user } = useAuth();

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-[#0F172A]">Configurações do Sistema</h1>
        <p className="text-xs text-slate-500">
          Administração de contas, grupos de permissão (RBAC) e auditoria Django.
        </p>
      </div>

      <div className="rounded-md border border-[#E2E8F0] bg-white p-5 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 text-[#2563EB]" strokeWidth={1.75} />
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A]">
                Painel Administrativo Django
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                Gerencie usuários, senhas, grupos (Administrador, Atendente, Mecânico) e permissões
                diretamente no módulo administrativo do backend.
              </p>
            </div>
          </div>
          <a
            href="/configuracoes/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex shrink-0 items-center gap-1.5 rounded bg-[#0F172A] px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
          >
            <span>Abrir Admin</span>
            <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />
          </a>
        </div>

        <div className="border-t border-[#E2E8F0] pt-4 text-xs">
          <div className="font-semibold text-[#0F172A]">Sessão Atual</div>
          <div className="mt-2 grid grid-cols-2 gap-3 rounded border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <div>
              <span className="text-slate-500">Usuário:</span>{' '}
              <strong className="font-mono text-[#0F172A]">{user?.username}</strong>
            </div>
            <div>
              <span className="text-slate-500">Grupos:</span>{' '}
              <strong className="text-[#0F172A]">
                {user?.groups.length ? user.groups.join(', ') : 'Superusuário'}
              </strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
