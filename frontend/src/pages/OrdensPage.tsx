import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Kanban, List, Plus, Search, X } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../hooks/useAuth';
import { PlateBadge } from '../components/PlateBadge';
import { StatusBadge } from '../components/StatusBadge';
import { PageSkeleton } from '../components/Skeleton';
import { formatCurrency, formatDate } from '../utils/format';
import type { OrdemResumo, StatusOS } from '../types';

type ViewMode = 'table' | 'kanban';

const KANBAN_COLUMNS: { status: StatusOS; title: string; accent: string }[] = [
  { status: 'aberta', title: 'Aberta', accent: 'border-t-slate-400' },
  { status: 'diagnostico', title: 'Em Diagnóstico', accent: 'border-t-[#0F172A]' },
  { status: 'aguardando', title: 'Aguardando Aprovação', accent: 'border-t-[#D97706]' },
  { status: 'aprovada', title: 'Aprovada', accent: 'border-t-[#2563EB]' },
  { status: 'execucao', title: 'Em Execução', accent: 'border-t-[#0284C7]' },
  { status: 'concluida', title: 'Concluída', accent: 'border-t-[#059669]' },
  { status: 'entregue', title: 'Entregue', accent: 'border-t-[#059669]' },
  { status: 'cancelada', title: 'Cancelada', accent: 'border-t-[#DC2626]' },
];

export function OrdensPage() {
  const { can } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const isOrcamentos = searchParams.get('orcamentos') === '1';

  // Nielsen #7: Alternância instantânea com persistência de estado entre Tabela e Kanban
  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    const saved = localStorage.getItem('mectech_ordens_view');
    return saved === 'kanban' ? 'kanban' : 'table';
  });

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '');
  const [mecanicoFilter, setMecanicoFilter] = useState(searchParams.get('mecanico') || '');
  const [inicio, setInicio] = useState(searchParams.get('inicio') || '');
  const [fim, setFim] = useState(searchParams.get('fim') || '');
  const [page, setPage] = useState(1);

  useEffect(() => {
    localStorage.setItem('mectech_ordens_view', viewMode);
  }, [viewMode]);

  const { data: mecanicosData } = useQuery({
    queryKey: ['cadastros', 'funcionarios', 'all'],
    queryFn: () =>
      api.cadastros.list<{ id: number; nome: string }>('funcionarios', { all: 1 }),
    enabled: can('pode_cadastrar'),
  });

  const { data, isLoading } = useQuery({
    queryKey: [
      'ordens',
      { q, statusFilter, mecanicoFilter, inicio, fim, isOrcamentos, page, viewMode },
    ],
    queryFn: () =>
      api.ordens.list({
        q: q.trim() || undefined,
        status: statusFilter || undefined,
        mecanico: mecanicoFilter || undefined,
        inicio: inicio || undefined,
        fim: fim || undefined,
        orcamentos: isOrcamentos ? '1' : undefined,
        page: viewMode === 'kanban' ? 1 : page,
        page_size: viewMode === 'kanban' ? 200 : 25,
      }),
  });

  const hasFilters = Boolean(q || statusFilter || mecanicoFilter || inicio || fim);

  const clearFilters = () => {
    setQ('');
    setStatusFilter('');
    setMecanicoFilter('');
    setInicio('');
    setFim('');
    setPage(1);
    if (isOrcamentos) {
      setSearchParams({ orcamentos: '1' });
    } else {
      setSearchParams({});
    }
  };

  const results: OrdemResumo[] = data?.results || [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[#0F172A]">
            {isOrcamentos ? 'Orçamentos' : 'Ordens de Serviço'}
          </h1>
          <p className="text-xs text-slate-500">
            {data?.pagination?.total ?? 0} registros encontrados
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Toggle Tabela / Kanban */}
          <div
            className="inline-flex rounded border border-[#E2E8F0] bg-white p-0.5"
            role="group"
            aria-label="Modo de visualização"
          >
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium ${
                viewMode === 'table'
                  ? 'bg-[#0F172A] text-white'
                  : 'text-slate-600 hover:text-[#0F172A]'
              }`}
            >
              <List className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Tabela</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium ${
                viewMode === 'kanban'
                  ? 'bg-[#0F172A] text-white'
                  : 'text-slate-600 hover:text-[#0F172A]'
              }`}
            >
              <Kanban className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Kanban</span>
            </button>
          </div>

          {can('pode_cadastrar') && (
            <Link
              to="/ordens/nova"
              className="inline-flex items-center gap-1.5 rounded bg-[#2563EB] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1D4ED8]"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Abrir OS</span>
            </Link>
          )}
        </div>
      </div>

      {/* Barra de Filtros (Nielsen #3: filtros limpáveis com um clique) */}
      <div className="flex flex-wrap items-end gap-3 rounded-md border border-[#E2E8F0] bg-white p-3">
        <div className="min-w-[200px] flex-1">
          <label className="mb-1 block text-[11px] font-medium text-slate-500">
            Buscar OS, placa ou cliente
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-slate-400"
              strokeWidth={1.75}
            />
            <input
              type="text"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Ex: DMO1A21 ou #12"
              className="w-full rounded border border-[#E2E8F0] bg-white py-1.5 pr-3 pl-8 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            />
          </div>
        </div>

        <div className="w-44">
          <label className="mb-1 block text-[11px] font-medium text-slate-500">Etapa</label>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="w-full rounded border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
          >
            <option value="">Todas as etapas</option>
            {(data?.statuses || []).map((st) => (
              <option key={st.value} value={st.value}>
                {st.label}
              </option>
            ))}
          </select>
        </div>

        {can('pode_cadastrar') && (
          <div className="w-44">
            <label className="mb-1 block text-[11px] font-medium text-slate-500">Mecânico</label>
            <select
              value={mecanicoFilter}
              onChange={(e) => {
                setMecanicoFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            >
              <option value="">Todos</option>
              {(mecanicosData?.results || []).map((mec) => (
                <option key={mec.id} value={mec.id}>
                  {mec.nome}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="mb-1 block text-[11px] font-medium text-slate-500">De</label>
          <input
            type="date"
            value={inicio}
            onChange={(e) => {
              setInicio(e.target.value);
              setPage(1);
            }}
            className="rounded border border-[#E2E8F0] bg-white px-2.5 py-1.5 font-mono text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-slate-500">Até</label>
          <input
            type="date"
            value={fim}
            onChange={(e) => {
              setFim(e.target.value);
              setPage(1);
            }}
            className="rounded border border-[#E2E8F0] bg-white px-2.5 py-1.5 font-mono text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
          />
        </div>

        {hasFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center gap-1 rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-[#0F172A]"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Limpar filtros</span>
          </button>
        )}
      </div>

      {isLoading ? (
        <PageSkeleton />
      ) : viewMode === 'table' ? (
        <div className="rounded-md border border-[#E2E8F0] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 font-medium">OS</th>
                  <th className="px-4 py-2.5 font-medium">Placa / Veículo</th>
                  <th className="px-4 py-2.5 font-medium">Cliente</th>
                  <th className="px-4 py-2.5 font-medium">Mecânico</th>
                  <th className="px-4 py-2.5 font-medium">Abertura</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 text-right font-medium">Total</th>
                  <th className="px-4 py-2.5 text-right font-medium">Saldo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {results.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                      Nenhuma ordem de serviço encontrada com os filtros atuais.
                    </td>
                  </tr>
                ) : (
                  results.map((os) => (
                    <tr key={os.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-2.5 font-mono font-semibold text-[#0F172A]">
                        <Link to={`/ordens/${os.id}`} className="text-[#2563EB] hover:underline">
                          {os.numero}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <PlateBadge placa={os.veiculo.placa} />
                          <span className="truncate font-medium text-[#0F172A]">
                            {os.veiculo.marca} {os.veiculo.modelo}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-slate-700">{os.cliente.nome}</td>
                      <td className="px-4 py-2.5 text-slate-600">
                        {os.mecanico ? os.mecanico.nome : <span className="text-slate-400">—</span>}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-slate-600 tabular-nums">
                        {formatDate(os.aberto_em)}
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusBadge status={os.status} label={os.status_label} />
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-medium text-[#0F172A] tabular-nums">
                        {formatCurrency(os.total)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                        <span
                          className={
                            parseFloat(os.saldo) > 0
                              ? 'font-semibold text-[#D97706]'
                              : 'text-slate-500'
                          }
                        >
                          {formatCurrency(os.saldo)}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {data && data.pagination.num_pages > 1 && (
            <div className="flex items-center justify-between border-t border-[#E2E8F0] px-4 py-2.5 text-xs text-slate-600">
              <span className="font-mono">
                Página {data.pagination.page} de {data.pagination.num_pages}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded border border-[#E2E8F0] bg-white px-2.5 py-1 hover:bg-slate-50 disabled:opacity-40"
                >
                  Anterior
                </button>
                <button
                  type="button"
                  disabled={page >= data.pagination.num_pages}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded border border-[#E2E8F0] bg-white px-2.5 py-1 hover:bg-slate-50 disabled:opacity-40"
                >
                  Próxima
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Quadro Kanban Minimalista (Nielsen #8: apenas o essencial nos cards) */
        <div className="flex gap-3 overflow-x-auto pb-3">
          {KANBAN_COLUMNS.filter(
            (col) => !isOrcamentos || ['aberta', 'diagnostico', 'aguardando', 'aprovada'].includes(col.status)
          ).map((col) => {
            const colOrders = results.filter((os) => os.status === col.status);
            return (
              <div
                key={col.status}
                className={`flex w-72 shrink-0 flex-col rounded-md border border-[#E2E8F0] border-t-2 ${col.accent} bg-[#F8FAFC]`}
              >
                <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-white px-3 py-2">
                  <span className="text-xs font-semibold text-[#0F172A]">{col.title}</span>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600">
                    {colOrders.length}
                  </span>
                </div>
                <div className="flex-1 space-y-2 p-2">
                  {colOrders.length === 0 ? (
                    <div className="py-6 text-center text-[11px] text-slate-400">Sem ordens</div>
                  ) : (
                    colOrders.map((os) => (
                      <Link
                        key={os.id}
                        to={`/ordens/${os.id}`}
                        className="block rounded border border-[#E2E8F0] bg-white p-3 hover:border-[#2563EB]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <PlateBadge placa={os.veiculo.placa} />
                          <span className="font-mono text-[11px] font-semibold text-slate-500">
                            {os.numero}
                          </span>
                        </div>
                        <div className="mt-2 truncate text-xs font-semibold text-[#0F172A]">
                          {os.veiculo.marca} {os.veiculo.modelo}
                        </div>
                        <div className="mt-0.5 truncate text-[11px] text-slate-600">
                          {os.cliente.nome}
                        </div>
                        <div className="mt-2.5 flex items-center justify-between border-t border-[#E2E8F0] pt-2 text-[11px]">
                          <span className="truncate text-slate-500">
                            {os.mecanico ? os.mecanico.nome : 'Sem mecânico'}
                          </span>
                          <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                            {formatCurrency(os.total)}
                          </span>
                        </div>
                      </Link>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
