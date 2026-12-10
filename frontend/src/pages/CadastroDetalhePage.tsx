import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { api } from '../api/client';
import { PlateBadge } from '../components/PlateBadge';
import { StatusBadge } from '../components/StatusBadge';
import { PageSkeleton } from '../components/Skeleton';
import { formatCurrency, formatDate, formatKm } from '../utils/format';
import type { ModuloCadastro, OrdemResumo } from '../types';

interface CadastroDetalheData extends Record<string, unknown> {
  id: number;
  relacionados?: {
    veiculos?: {
      id: number;
      placa: string;
      marca: string;
      modelo: string;
      quilometragem: number;
    }[];
    ordens?: OrdemResumo[];
    financeiro?: {
      total_concluido: string;
      total_recebido: string;
      saldo_pendente: string;
    };
  };
}

export function CadastroDetalhePage() {
  const { modulo, id } = useParams<{ modulo: string; id: string }>();
  const navigate = useNavigate();

  const { data, isLoading } = useQuery({
    queryKey: ['cadastro-detalhe', modulo, id],
    queryFn: () =>
      api.cadastros.get<CadastroDetalheData>(modulo as ModuloCadastro, Number(id)),
    enabled: Boolean(modulo && id),
  });

  if (isLoading || !data) return <PageSkeleton />;

  const title =
    modulo === 'veiculos'
      ? `${String(data.marca)} ${String(data.modelo)}`
      : String(data.nome || `#${data.id}`);

  const ignoreKeys = new Set([
    'id',
    'relacionados',
    'pode_editar',
    'proprietario',
    'categoria',
    'usuario',
  ]);

  const entries = Object.entries(data).filter(([k]) => !ignoreKeys.has(k));

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate(`/cadastros/${modulo}`)}
          className="inline-flex items-center gap-1.5 rounded border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-slate-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span>Voltar</span>
        </button>
        <div className="flex items-center gap-2.5">
          {modulo === 'veiculos' && <PlateBadge placa={String(data.placa)} size="md" />}
          <h1 className="text-xl font-semibold text-[#0F172A]">{title}</h1>
        </div>
      </div>

      {/* Dados Cadastrais */}
      <div className="rounded-md border border-[#E2E8F0] bg-white p-5">
        <h2 className="mb-3 text-sm font-semibold text-[#0F172A]">Ficha Cadastral</h2>
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 text-xs">
          {entries.map(([key, val]) => (
            <div key={key}>
              <dt className="font-medium uppercase tracking-wider text-slate-400 text-[10px]">
                {key.replace(/_/g, ' ')}
              </dt>
              <dd className="mt-0.5 font-mono text-[#0F172A]">
                {typeof val === 'boolean'
                  ? val
                    ? 'Ativo'
                    : 'Inativo'
                  : val !== null && val !== ''
                    ? String(val)
                    : '—'}
              </dd>
            </div>
          ))}
        </dl>
      </div>

      {/* Resumo Financeiro (Clientes / Veículos) */}
      {data.relacionados?.financeiro && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-md border border-[#E2E8F0] bg-white p-4">
            <div className="text-xs text-slate-500">Total de Serviços Concluídos</div>
            <div className="mt-1 font-mono text-lg font-semibold text-[#0F172A] tabular-nums">
              {formatCurrency(data.relacionados.financeiro.total_concluido)}
            </div>
          </div>
          <div className="rounded-md border border-[#E2E8F0] bg-white p-4">
            <div className="text-xs text-slate-500">Total Recebido</div>
            <div className="mt-1 font-mono text-lg font-semibold text-[#059669] tabular-nums">
              {formatCurrency(data.relacionados.financeiro.total_recebido)}
            </div>
          </div>
          <div className="rounded-md border border-[#E2E8F0] bg-white p-4">
            <div className="text-xs text-slate-500">Saldo Pendente</div>
            <div className="mt-1 font-mono text-lg font-semibold text-[#D97706] tabular-nums">
              {formatCurrency(data.relacionados.financeiro.saldo_pendente)}
            </div>
          </div>
        </div>
      )}

      {/* Veículos Vinculados (Clientes) */}
      {data.relacionados?.veiculos && (
        <div className="rounded-md border border-[#E2E8F0] bg-white">
          <div className="border-b border-[#E2E8F0] px-4 py-3">
            <h2 className="text-sm font-semibold text-[#0F172A]">Veículos Vinculados</h2>
          </div>
          <div className="divide-y divide-[#E2E8F0]">
            {data.relacionados.veiculos.length === 0 ? (
              <div className="px-4 py-4 text-xs text-slate-500">Nenhum veículo vinculado.</div>
            ) : (
              data.relacionados.veiculos.map((v) => (
                <Link
                  key={v.id}
                  to={`/cadastros/veiculos/${v.id}`}
                  className="flex items-center justify-between px-4 py-2.5 text-xs hover:bg-[#F8FAFC]"
                >
                  <div className="flex items-center gap-2.5">
                    <PlateBadge placa={v.placa} />
                    <span className="font-medium text-[#0F172A]">
                      {v.marca} {v.modelo}
                    </span>
                  </div>
                  <span className="font-mono text-slate-500">{formatKm(v.quilometragem)}</span>
                </Link>
              ))
            )}
          </div>
        </div>
      )}

      {/* Histórico de Atendimentos */}
      {data.relacionados?.ordens && (
        <div className="rounded-md border border-[#E2E8F0] bg-white">
          <div className="border-b border-[#E2E8F0] px-4 py-3">
            <h2 className="text-sm font-semibold text-[#0F172A]">Histórico de Atendimentos</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-slate-500">
                <tr>
                  <th className="px-4 py-2 font-medium">OS</th>
                  <th className="px-4 py-2 font-medium">Abertura</th>
                  <th className="px-4 py-2 font-medium">Status</th>
                  <th className="px-4 py-2 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {data.relacionados.ordens.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-5 text-center text-slate-500">
                      Nenhuma ordem de serviço registrada.
                    </td>
                  </tr>
                ) : (
                  data.relacionados.ordens.map((os) => (
                    <tr key={os.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-2.5 font-mono font-semibold">
                        <Link to={`/ordens/${os.id}`} className="text-[#2563EB] hover:underline">
                          {os.numero}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-slate-600">
                        {formatDate(os.aberto_em)}
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusBadge status={os.status} label={os.status_label} />
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-medium tabular-nums">
                        {formatCurrency(os.total)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
