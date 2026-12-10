import { useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ArrowDownUp, Search, X } from 'lucide-react';
import { api, ApiError } from '../api/client';
import { useToast } from '../hooks/useToast';
import { Modal } from '../components/Modal';
import { PageSkeleton } from '../components/Skeleton';
import { Tooltip } from '../components/Tooltip';
import { formatCurrency, formatDateTime } from '../utils/format';
import type { PecaEstoque } from '../types';

export function EstoquePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [apenasBaixo, setApenasBaixo] = useState(searchParams.get('baixo') === '1');
  const [page, setPage] = useState(1);

  // Modal de movimentação manual
  const [movModalOpen, setMovModalOpen] = useState(false);
  const [selectedPeca, setSelectedPeca] = useState<PecaEstoque | null>(null);
  const [movTipo, setMovTipo] = useState<'entrada' | 'saida' | 'ajuste'>('entrada');
  const [movQtd, setMovQtd] = useState('1');
  const [movMotivo, setMovMotivo] = useState('');
  const [movErr, setMovErr] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['estoque', { q, apenasBaixo, page }],
    queryFn: () =>
      api.estoque.list({
        q: q.trim() || undefined,
        baixo: apenasBaixo ? '1' : undefined,
        page,
      }),
  });

  const movMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => api.estoque.movimentar(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['estoque'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const pecas = data?.pecas || [];
  const movimentos = data?.movimentos || [];

  const movQtdNum = parseInt(movQtd, 10);
  const saidaExcedeSaldo =
    movTipo === 'saida' &&
    selectedPeca !== null &&
    !Number.isNaN(movQtdNum) &&
    movQtdNum > selectedPeca.quantidade;

  const novoSaldoPrevisto = useMemo(() => {
    if (!selectedPeca || Number.isNaN(movQtdNum)) return null;
    if (movTipo === 'entrada') return selectedPeca.quantidade + movQtdNum;
    if (movTipo === 'saida') return selectedPeca.quantidade - movQtdNum;
    return movQtdNum;
  }, [selectedPeca, movTipo, movQtdNum]);

  const openMovModal = (peca: PecaEstoque) => {
    setSelectedPeca(peca);
    setMovTipo('entrada');
    setMovQtd('1');
    setMovMotivo('');
    setMovErr('');
    setMovModalOpen(true);
  };

  const handleMovimentar = async (e: FormEvent) => {
    e.preventDefault();
    setMovErr('');
    if (!selectedPeca) return;
    if (Number.isNaN(movQtdNum) || movQtdNum < 0) {
      setMovErr('Informe uma quantidade válida.');
      return;
    }
    if (movTipo !== 'ajuste' && movQtdNum === 0) {
      setMovErr('Para entrada ou saída, informe uma quantidade maior que zero.');
      return;
    }
    if (saidaExcedeSaldo) {
      setMovErr(
        `Saída (${movQtdNum} un.) excede o saldo atual de ${selectedPeca.quantidade} un. para ${selectedPeca.nome}.`
      );
      return;
    }
    if (!movMotivo.trim()) {
      setMovErr('Informe o motivo da movimentação.');
      return;
    }

    try {
      await movMutation.mutateAsync({
        peca: selectedPeca.id,
        tipo: movTipo,
        quantidade: movQtdNum,
        motivo: movMotivo.trim(),
      });
      setMovModalOpen(false);
      notify(`Estoque de "${selectedPeca.nome}" atualizado.`, 'success');
    } catch (err) {
      setMovErr(err instanceof ApiError ? err.message : 'Erro ao movimentar estoque.');
    }
  };

  if (isLoading && !data) return <PageSkeleton />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[#0F172A]">Estoque e Inventário</h1>
          <p className="text-xs text-slate-500">
            Controle de saldo de peças, alertas de reposição e histórico de movimentações.
          </p>
        </div>

        {(data?.alertas_count ?? 0) > 0 && (
          <button
            type="button"
            onClick={() => {
              const next = !apenasBaixo;
              setApenasBaixo(next);
              setPage(1);
              setSearchParams(next ? { baixo: '1' } : {});
            }}
            className={`inline-flex items-center gap-2 rounded border px-3 py-1.5 text-xs font-medium ${
              apenasBaixo
                ? 'border-[#DC2626] bg-[#DC2626] text-white'
                : 'border-red-300 bg-red-50 text-[#B91C1C] hover:bg-red-100'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>
              {data?.alertas_count} peças abaixo do mínimo{' '}
              {apenasBaixo ? '(filtro ativo)' : ''}
            </span>
          </button>
        )}
      </div>

      {/* Filtro de busca */}
      <div className="flex flex-wrap items-center gap-3 rounded-md border border-[#E2E8F0] bg-white p-3">
        <div className="relative flex-1 min-w-[220px]">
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
            placeholder="Buscar peça por nome ou código SKU..."
            className="w-full rounded border border-[#E2E8F0] py-1.5 pr-3 pl-8 text-xs focus:border-[#2563EB] focus:outline-none"
          />
        </div>
        {(q || apenasBaixo) && (
          <button
            type="button"
            onClick={() => {
              setQ('');
              setApenasBaixo(false);
              setPage(1);
              setSearchParams({});
            }}
            className="inline-flex items-center gap-1 rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-[#0F172A]"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Limpar filtros</span>
          </button>
        )}
      </div>

      {/* Tabela de Peças */}
      <div className="rounded-md border border-[#E2E8F0] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-slate-500">
              <tr>
                <th className="px-4 py-2.5 font-medium">SKU</th>
                <th className="px-4 py-2.5 font-medium">Peça</th>
                <th className="px-4 py-2.5 font-medium">Categoria</th>
                <th className="px-4 py-2.5 text-right font-medium">Saldo Atual</th>
                <th className="px-4 py-2.5 text-right font-medium">Mínimo</th>
                <th className="px-4 py-2.5 text-right font-medium">Preço Venda</th>
                <th className="px-4 py-2.5 text-right font-medium">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {pecas.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Nenhuma peça encontrada.
                  </td>
                </tr>
              ) : (
                pecas.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-2.5 font-mono text-[11px] text-slate-600">{p.sku}</td>
                    <td className="px-4 py-2.5">
                      <Link
                        to={`/cadastros/pecas/${p.id}`}
                        className="font-medium text-[#0F172A] hover:text-[#2563EB] hover:underline"
                      >
                        {p.nome}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">{p.categoria}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      <span
                        className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-semibold ${
                          p.critico
                            ? 'bg-red-50 text-[#DC2626] border border-red-300'
                            : 'text-[#0F172A]'
                        }`}
                      >
                        {p.quantidade}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-slate-500 tabular-nums">
                      {p.estoque_minimo}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-[#0F172A] tabular-nums">
                      {formatCurrency(p.preco_venda)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => openMovModal(p)}
                        className="inline-flex items-center gap-1 rounded border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#0F172A] hover:border-[#2563EB] hover:text-[#2563EB]"
                      >
                        <ArrowDownUp className="h-3 w-3" strokeWidth={1.75} />
                        <span>Movimentar</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Histórico de Movimentações */}
      <div className="rounded-md border border-[#E2E8F0] bg-white">
        <div className="flex items-center gap-1.5 border-b border-[#E2E8F0] px-4 py-3">
          <h2 className="text-sm font-semibold text-[#0F172A]">Movimentações Recentes</h2>
          <Tooltip text="Inclui entradas/saídas manuais, ajustes de inventário, consumos automáticos em OS e estornos de cancelamento." />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-slate-500">
              <tr>
                <th className="px-4 py-2 font-medium">Data</th>
                <th className="px-4 py-2 font-medium">Peça</th>
                <th className="px-4 py-2 font-medium">Tipo</th>
                <th className="px-4 py-2 text-right font-medium">Variação</th>
                <th className="px-4 py-2 text-right font-medium">Saldo Após</th>
                <th className="px-4 py-2 font-medium">Motivo / OS</th>
                <th className="px-4 py-2 font-medium">Operador</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {movimentos.map((m) => (
                <tr key={m.id} className="hover:bg-[#F8FAFC]">
                  <td className="px-4 py-2 font-mono text-[11px] text-slate-500">
                    {formatDateTime(m.criado_em)}
                  </td>
                  <td className="px-4 py-2">
                    <span className="font-medium text-[#0F172A]">{m.peca_nome}</span>
                    <span className="ml-1.5 font-mono text-[11px] text-slate-400">
                      ({m.peca_sku})
                    </span>
                  </td>
                  <td className="px-4 py-2 text-slate-700">{m.tipo_label}</td>
                  <td
                    className={`px-4 py-2 text-right font-mono font-semibold tabular-nums ${
                      m.variacao > 0 ? 'text-[#059669]' : 'text-[#DC2626]'
                    }`}
                  >
                    {m.variacao > 0 ? `+${m.variacao}` : m.variacao}
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-[#0F172A] tabular-nums">
                    {m.saldo_apos}
                  </td>
                  <td className="px-4 py-2 text-slate-600">
                    {m.ordem_id ? (
                      <Link
                        to={`/ordens/${m.ordem_id}`}
                        className="font-mono font-medium text-[#2563EB] hover:underline"
                      >
                        {m.motivo}
                      </Link>
                    ) : (
                      m.motivo
                    )}
                  </td>
                  <td className="px-4 py-2 font-mono text-[11px] text-slate-500">{m.usuario}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal de Movimentação */}
      <Modal
        open={movModalOpen}
        onClose={() => setMovModalOpen(false)}
        title={selectedPeca ? `Movimentar · ${selectedPeca.nome}` : 'Movimentar Estoque'}
        footer={
          <>
            <button
              type="button"
              onClick={() => setMovModalOpen(false)}
              className="rounded border border-[#E2E8F0] bg-white px-3.5 py-1.5 text-xs font-medium text-[#0F172A]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="form-mov-estoque"
              disabled={movMutation.isPending || saidaExcedeSaldo}
              className="rounded bg-[#2563EB] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-50"
            >
              Registrar Movimentação
            </button>
          </>
        }
      >
        {selectedPeca && (
          <form id="form-mov-estoque" onSubmit={handleMovimentar} className="space-y-3 text-xs">
            <div className="flex items-center justify-between rounded border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
              <span className="text-slate-600">
                SKU: <strong className="font-mono text-[#0F172A]">{selectedPeca.sku}</strong>
              </span>
              <span className="text-slate-600">
                Saldo Atual:{' '}
                <strong className="font-mono text-[#0F172A]">{selectedPeca.quantidade} un.</strong>
              </span>
            </div>

            {movErr && (
              <div className="rounded border border-red-300 bg-red-50 p-2 text-[#B91C1C]">
                {movErr}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-medium text-[#0F172A]">Tipo</label>
                <select
                  value={movTipo}
                  onChange={(e) => {
                    setMovTipo(e.target.value as 'entrada' | 'saida' | 'ajuste');
                    setMovErr('');
                  }}
                  className="w-full rounded border border-[#E2E8F0] px-2.5 py-1.5"
                >
                  <option value="entrada">Entrada (+)</option>
                  <option value="saida">Saída (-)</option>
                  <option value="ajuste">Ajuste de inventário (=)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-medium text-[#0F172A]">
                  {movTipo === 'ajuste' ? 'Novo Saldo Contado' : 'Quantidade'}
                </label>
                <input
                  type="number"
                  min={0}
                  value={movQtd}
                  onChange={(e) => {
                    setMovQtd(e.target.value);
                    setMovErr('');
                  }}
                  className={`w-full rounded border px-2.5 py-1.5 font-mono ${
                    saidaExcedeSaldo ? 'border-[#DC2626] bg-red-50' : 'border-[#E2E8F0]'
                  }`}
                />
              </div>
            </div>

            {novoSaldoPrevisto !== null && (
              <div className="text-[11px] text-slate-600">
                Saldo previsto após operação:{' '}
                <strong
                  className={`font-mono ${
                    novoSaldoPrevisto < 0 ? 'text-[#DC2626]' : 'text-[#0F172A]'
                  }`}
                >
                  {novoSaldoPrevisto} un.
                </strong>
              </div>
            )}

            <div>
              <label className="mb-1 block font-medium text-[#0F172A]">Motivo *</label>
              <input
                type="text"
                required
                value={movMotivo}
                onChange={(e) => setMovMotivo(e.target.value)}
                placeholder="Ex: Compra NF 1042, avaria, contagem física..."
                className="w-full rounded border border-[#E2E8F0] px-2.5 py-1.5"
              />
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
