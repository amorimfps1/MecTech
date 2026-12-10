import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Plus,
  Printer,
  Trash2,
  XCircle,
} from 'lucide-react';
import { api, ApiError } from '../api/client';
import { useToast } from '../hooks/useToast';
import { Modal } from '../components/Modal';
import { PlateBadge } from '../components/PlateBadge';
import { PageSkeleton } from '../components/Skeleton';
import { StatusBadge } from '../components/StatusBadge';
import { StatusStepper } from '../components/StatusStepper';
import { Tooltip } from '../components/Tooltip';
import { formatCurrency, formatDate, formatDateTime, formatKm, formatPlate } from '../utils/format';
import type { OrdemDetalhe, StatusOS } from '../types';

interface ServicoOption {
  id: number;
  nome: string;
  categoria_nome: string;
  preco_base: string;
}

interface PecaOption {
  id: number;
  sku: string;
  nome: string;
  categoria_nome: string;
  preco_venda: string;
  quantidade: number;
}

interface FuncionarioOption {
  id: number;
  nome: string;
  especialidade: string;
}

export function OrdemDetalhePage() {
  const { id } = useParams<{ id: string }>();
  const ordemId = Number(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const { data: ordem, isLoading, error: loadError } = useQuery<OrdemDetalhe>({
    queryKey: ['ordem', ordemId],
    queryFn: () => api.ordens.get(ordemId),
    enabled: Number.isFinite(ordemId) && ordemId > 0,
  });

  // Catálogos para autocomplete (Nielsen #6)
  const { data: servicosData } = useQuery({
    queryKey: ['cadastros', 'servicos', 'ativos'],
    queryFn: () => api.cadastros.list<ServicoOption>('servicos', { all: 1, ativo: 1 }),
    enabled: Boolean(ordem?.permissoes.pode_editar_itens),
  });

  const { data: pecasData } = useQuery({
    queryKey: ['cadastros', 'pecas', 'ativos'],
    queryFn: () => api.cadastros.list<PecaOption>('pecas', { all: 1, ativo: 1 }),
    enabled: Boolean(ordem?.permissoes.pode_editar_itens),
  });

  const { data: mecanicosData } = useQuery({
    queryKey: ['cadastros', 'funcionarios', 'ativos'],
    queryFn: () =>
      api.cadastros.list<FuncionarioOption>('funcionarios', { all: 1, ativo: 1 }),
    enabled: Boolean(ordem?.permissoes.pode_atribuir),
  });

  // Estados de formulários locais
  const [diagnostico, setDiagnostico] = useState<string | null>(null);
  const [observacoes, setObservacoes] = useState<string | null>(null);
  const [mecanicoId, setMecanicoId] = useState<string | null>(null);
  const [previsaoEntrega, setPrevisaoEntrega] = useState<string | null>(null);

  // Adicionar serviço
  const [servicoModalOpen, setServicoModalOpen] = useState(false);
  const [servicoSearch, setServicoSearch] = useState('');
  const [selectedServico, setSelectedServico] = useState<ServicoOption | null>(null);
  const [servicoQtd, setServicoQtd] = useState('1');
  const [servicoPreco, setServicoPreco] = useState('');
  const [servicoErr, setServicoErr] = useState('');

  // Adicionar peça
  const [pecaModalOpen, setPecaModalOpen] = useState(false);
  const [pecaSearch, setPecaSearch] = useState('');
  const [selectedPeca, setSelectedPeca] = useState<PecaOption | null>(null);
  const [pecaQtd, setPecaQtd] = useState('1');
  const [pecaPreco, setPecaPreco] = useState('');
  const [pecaErr, setPecaErr] = useState('');

  // Desconto
  const [descontoModalOpen, setDescontoModalOpen] = useState(false);
  const [tipoDesconto, setTipoDesconto] = useState<'nenhum' | 'fixo' | 'percentual'>('nenhum');
  const [valorDesconto, setValorDesconto] = useState('0.00');
  const [descontoErr, setDescontoErr] = useState('');

  // Pagamento
  const [pagamentoForma, setPagamentoForma] = useState<'pix' | 'dinheiro' | 'credito' | 'debito'>('pix');
  const [pagamentoValor, setPagamentoValor] = useState('');
  const [pagamentoErr, setPagamentoErr] = useState('');

  // Cancelamento (Nielsen #5)
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelMotivo, setCancelMotivo] = useState('');
  const [cancelErr, setCancelErr] = useState('');

  const actionMutation = useMutation({
    mutationFn: ({ acao, payload }: { acao: string; payload?: Record<string, unknown> }) =>
      api.ordens.action(ordemId, acao, payload || {}),
    onSuccess: (updated) => {
      queryClient.setQueryData(['ordem', ordemId], updated);
      queryClient.invalidateQueries({ queryKey: ['ordens'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['estoque'] });
    },
  });

  const filteredServicos = useMemo(() => {
    const list = servicosData?.results || [];
    const term = servicoSearch.trim().toLowerCase();
    if (!term) return list.slice(0, 12);
    return list
      .filter(
        (s) =>
          s.nome.toLowerCase().includes(term) || s.categoria_nome.toLowerCase().includes(term)
      )
      .slice(0, 12);
  }, [servicosData, servicoSearch]);

  const filteredPecas = useMemo(() => {
    const list = pecasData?.results || [];
    const term = pecaSearch.trim().toLowerCase();
    if (!term) return list.slice(0, 12);
    return list
      .filter(
        (p) =>
          p.nome.toLowerCase().includes(term) ||
          p.sku.toLowerCase().includes(term) ||
          p.categoria_nome.toLowerCase().includes(term)
      )
      .slice(0, 12);
  }, [pecasData, pecaSearch]);

  if (isLoading) return <PageSkeleton />;
  if (loadError || !ordem) {
    return (
      <div className="rounded-md border border-red-300 bg-red-50 p-6 text-sm text-[#B91C1C]">
        Não foi possível carregar a Ordem de Serviço solicitada.
      </div>
    );
  }

  const currentDiagnostico = diagnostico !== null ? diagnostico : ordem.diagnostico;
  const currentObservacoes = observacoes !== null ? observacoes : ordem.observacoes;
  const currentMecanicoId =
    mecanicoId !== null ? mecanicoId : ordem.mecanico ? String(ordem.mecanico.id) : '';
  const currentPrevisao =
    previsaoEntrega !== null ? previsaoEntrega : ordem.previsao_entrega || '';

  const handleTransition = async (destino: StatusOS, rotulo: string) => {
    if (destino === 'cancelada') {
      setCancelMotivo('');
      setCancelErr('');
      setCancelModalOpen(true);
      return;
    }

    try {
      const payload: Record<string, unknown> = {};
      if (destino === 'aprovada') {
        payload.versao = ordem.versao;
      }
      await actionMutation.mutateAsync({ acao: destino, payload });
      notify(`${rotulo} concluído.`, 'success');
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Erro ao atualizar etapa.', 'error');
    }
  };

  const handleConfirmCancel = async (e: FormEvent) => {
    e.preventDefault();
    setCancelErr('');
    if (!cancelMotivo.trim()) {
      setCancelErr('Informe o motivo do cancelamento para registro de auditoria.');
      return;
    }
    try {
      await actionMutation.mutateAsync({
        acao: 'cancelada',
        payload: { motivo: cancelMotivo.trim() },
      });
      setCancelModalOpen(false);
      notify('Ordem cancelada.', 'info');
    } catch (err) {
      setCancelErr(err instanceof ApiError ? err.message : 'Erro ao cancelar ordem.');
    }
  };

  const handleSaveTecnico = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await actionMutation.mutateAsync({
        acao: 'tecnico',
        payload: { diagnostico: currentDiagnostico, observacoes: currentObservacoes },
      });
      setDiagnostico(null);
      setObservacoes(null);
      notify('Ficha técnica salva.', 'success');
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Erro ao salvar ficha técnica.', 'error');
    }
  };

  const handleSaveAtribuicao = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await actionMutation.mutateAsync({
        acao: 'atribuicao',
        payload: {
          mecanico: currentMecanicoId ? Number(currentMecanicoId) : '',
          previsao_entrega: currentPrevisao || '',
        },
      });
      setMecanicoId(null);
      setPrevisaoEntrega(null);
      notify('Responsável e previsão atualizados.', 'success');
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Erro ao atualizar atribuição.', 'error');
    }
  };

  const handleAddServico = async (e: FormEvent) => {
    e.preventDefault();
    setServicoErr('');
    if (!selectedServico) {
      setServicoErr('Selecione um serviço do catálogo.');
      return;
    }
    const qtd = parseInt(servicoQtd, 10);
    if (Number.isNaN(qtd) || qtd < 1) {
      setServicoErr('Informe uma quantidade válida (mínimo 1).');
      return;
    }
    try {
      await actionMutation.mutateAsync({
        acao: 'servico',
        payload: {
          catalogo: selectedServico.id,
          quantidade: qtd,
          preco_unitario: servicoPreco.trim() || undefined,
          versao_edicao: ordem.versao,
        },
      });
      setServicoModalOpen(false);
      setSelectedServico(null);
      setServicoSearch('');
      setServicoQtd('1');
      setServicoPreco('');
      notify(`Serviço "${selectedServico.nome}" incluído.`, 'success');
    } catch (err) {
      setServicoErr(err instanceof ApiError ? err.message : 'Erro ao adicionar serviço.');
    }
  };

  const pecaQtdNum = parseInt(pecaQtd, 10);
  const pecaEstoqueInsuficiente =
    selectedPeca && !Number.isNaN(pecaQtdNum) && pecaQtdNum > selectedPeca.quantidade;

  const handleAddPeca = async (e: FormEvent) => {
    e.preventDefault();
    setPecaErr('');
    if (!selectedPeca) {
      setPecaErr('Selecione uma peça do estoque.');
      return;
    }
    if (Number.isNaN(pecaQtdNum) || pecaQtdNum < 1) {
      setPecaErr('Informe uma quantidade válida (mínimo 1).');
      return;
    }
    if (pecaQtdNum > selectedPeca.quantidade) {
      setPecaErr(
        `Quantidade solicitada (${pecaQtdNum}) excede o saldo disponível em estoque (${selectedPeca.quantidade} un.).`
      );
      return;
    }
    try {
      await actionMutation.mutateAsync({
        acao: 'peca',
        payload: {
          catalogo: selectedPeca.id,
          quantidade: pecaQtdNum,
          preco_unitario: pecaPreco.trim() || undefined,
          versao_edicao: ordem.versao,
        },
      });
      setPecaModalOpen(false);
      setSelectedPeca(null);
      setPecaSearch('');
      setPecaQtd('1');
      setPecaPreco('');
      notify(`Peça "${selectedPeca.nome}" incluída.`, 'success');
    } catch (err) {
      setPecaErr(err instanceof ApiError ? err.message : 'Erro ao adicionar peça.');
    }
  };

  const handleRemoveItem = async (tipo: 'remover-servico' | 'remover-peca', itemId: number) => {
    try {
      await actionMutation.mutateAsync({
        acao: tipo,
        payload: { item_id: itemId, versao_edicao: ordem.versao },
      });
      notify('Item removido do orçamento.', 'info');
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Erro ao remover item.', 'error');
    }
  };

  const handleRealizarServico = async (itemId: number, nome: string) => {
    try {
      await actionMutation.mutateAsync({
        acao: 'realizar-servico',
        payload: { item_id: itemId },
      });
      notify(`Serviço "${nome}" confirmado como realizado.`, 'success');
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Erro ao confirmar serviço.', 'error');
    }
  };

  const handleSaveDesconto = async (e: FormEvent) => {
    e.preventDefault();
    setDescontoErr('');
    try {
      await actionMutation.mutateAsync({
        acao: 'desconto',
        payload: {
          tipo_desconto: tipoDesconto,
          valor_desconto: tipoDesconto === 'nenhum' ? '0.00' : valorDesconto || '0.00',
          versao_edicao: ordem.versao,
        },
      });
      setDescontoModalOpen(false);
      notify('Desconto atualizado.', 'success');
    } catch (err) {
      setDescontoErr(err instanceof ApiError ? err.message : 'Erro ao aplicar desconto.');
    }
  };

  const saldoNum = parseFloat(ordem.saldo);
  const pgtoNum = parseFloat(pagamentoValor.replace(',', '.'));
  const pgtoExcedeSaldo = !Number.isNaN(pgtoNum) && pgtoNum > saldoNum;

  const handleRegistrarPagamento = async (e: FormEvent) => {
    e.preventDefault();
    setPagamentoErr('');
    if (Number.isNaN(pgtoNum) || pgtoNum <= 0) {
      setPagamentoErr('Informe um valor positivo para o pagamento.');
      return;
    }
    if (pgtoNum > saldoNum) {
      setPagamentoErr(
        `O valor do pagamento (${formatCurrency(pgtoNum)}) excede o saldo devedor atual de ${formatCurrency(saldoNum)}.`
      );
      return;
    }
    try {
      await actionMutation.mutateAsync({
        acao: 'pagamento',
        payload: {
          forma: pagamentoForma,
          valor: pgtoNum.toFixed(2),
        },
      });
      setPagamentoValor('');
      notify(`Pagamento de ${formatCurrency(pgtoNum)} registrado.`, 'success');
    } catch (err) {
      setPagamentoErr(err instanceof ApiError ? err.message : 'Erro ao registrar pagamento.');
    }
  };

  return (
    <>
      {/* VIEW INTERATIVA (Oculta na impressão) */}
      <div className="no-print space-y-5">
        {/* Cabeçalho da OS */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/ordens')}
              className="inline-flex items-center gap-1.5 rounded border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Voltar</span>
            </button>
            <div className="flex items-center gap-2.5">
              <h1 className="font-mono text-xl font-bold text-[#0F172A]">{ordem.numero}</h1>
              <PlateBadge placa={ordem.veiculo.placa} size="md" />
              <StatusBadge status={ordem.status} label={ordem.status_label} />
              <span className="rounded border border-[#E2E8F0] bg-white px-2 py-0.5 font-mono text-xs text-slate-600">
                v{ordem.versao}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {ordem.permissoes.pode_imprimir && (
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-slate-50"
              >
                <Printer className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Imprimir Orçamento / OS</span>
              </button>
            )}

            {/* Ações de Transição de Estado */}
            {ordem.acoes.map((acao) => {
              const isCancel = acao.slug === 'cancelada';
              const isExecBlocked = acao.slug === 'execucao' && !ordem.mecanico;
              const btnClass = isCancel
                ? 'border border-red-300 bg-white text-[#DC2626] hover:bg-red-50'
                : 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]';

              return (
                <button
                  key={acao.slug}
                  type="button"
                  disabled={actionMutation.isPending || isExecBlocked}
                  title={
                    isExecBlocked
                      ? 'Atribua um mecânico responsável antes de iniciar a execução.'
                      : undefined
                  }
                  onClick={() => handleTransition(acao.slug, acao.rotulo)}
                  className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium disabled:opacity-50 ${btnClass}`}
                >
                  {isCancel && <XCircle className="h-3.5 w-3.5" strokeWidth={1.75} />}
                  <span>{acao.rotulo}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Nielsen #1: Stepper Horizontal de Status */}
        <StatusStepper status={ordem.status} />

        {/* Alerta de Prevenção se Aprovada mas sem mecânico */}
        {ordem.status === 'aprovada' && !ordem.mecanico && (
          <div className="flex items-center gap-2 rounded-md border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-[#B45309]">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#D97706]" strokeWidth={1.75} />
            <span>
              Orçamento aprovado. Atribua um <strong>mecânico responsável</strong> abaixo para
              liberar o início da execução.
            </span>
          </div>
        )}

        {/* Grid Principal: Dados do Veículo/Cliente + Ficha Técnica + Totais */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Coluna Esquerda (2/3) */}
          <div className="space-y-4 lg:col-span-2">
            {/* Resumo Cliente & Veículo */}
            <div className="grid grid-cols-1 gap-4 rounded-md border border-[#E2E8F0] bg-white p-4 sm:grid-cols-2">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Cliente
                </div>
                <div className="mt-1 text-sm font-semibold text-[#0F172A]">
                  <Link
                    to={`/cadastros/clientes/${ordem.cliente.id}`}
                    className="hover:text-[#2563EB] hover:underline"
                  >
                    {ordem.cliente.nome}
                  </Link>
                </div>
                <div className="mt-0.5 font-mono text-xs text-slate-600">
                  {ordem.cliente.telefone || 'Sem telefone'}
                  {ordem.cliente.documento ? ` · ${ordem.cliente.documento}` : ''}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Veículo
                </div>
                <div className="mt-1 text-sm font-semibold text-[#0F172A]">
                  <Link
                    to={`/cadastros/veiculos/${ordem.veiculo.id}`}
                    className="hover:text-[#2563EB] hover:underline"
                  >
                    {ordem.veiculo.marca} {ordem.veiculo.modelo}
                  </Link>
                </div>
                <div className="mt-0.5 font-mono text-xs text-slate-600 tabular-nums">
                  Odômetro: {formatKm(ordem.quilometragem)} · Aberta em {formatDate(ordem.aberto_em)}
                </div>
              </div>
              <div className="sm:col-span-2 border-t border-[#E2E8F0] pt-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Reclamação do Cliente
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#0F172A]">{ordem.reclamacao}</p>
              </div>
            </div>

            {/* Serviços (Mão de Obra) */}
            <div className="rounded-md border border-[#E2E8F0] bg-white">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3">
                <div className="flex items-center gap-1.5">
                  <h2 className="text-sm font-semibold text-[#0F172A]">
                    Serviços (Mão de Obra)
                  </h2>
                  <Tooltip text="Todos os serviços devem ser confirmados como realizados antes de concluir a Ordem de Serviço." />
                </div>
                {ordem.permissoes.pode_editar_itens && (
                  <button
                    type="button"
                    onClick={() => {
                      setServicoErr('');
                      setServicoModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1 rounded border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-medium text-[#0F172A] hover:bg-slate-50"
                  >
                    <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>Adicionar serviço</span>
                  </button>
                )}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-slate-500">
                    <tr>
                      <th className="px-4 py-2 font-medium">Serviço</th>
                      <th className="px-4 py-2 text-right font-medium">Qtd</th>
                      <th className="px-4 py-2 text-right font-medium">Unitário</th>
                      <th className="px-4 py-2 text-right font-medium">Subtotal</th>
                      <th className="px-4 py-2 font-medium">Execução</th>
                      {(ordem.permissoes.pode_editar_itens ||
                        ordem.permissoes.pode_registrar_servico) && (
                        <th className="px-4 py-2 text-right font-medium">Ação</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {ordem.itens_servico.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-5 text-center text-slate-400">
                          Nenhum serviço lançado no orçamento.
                        </td>
                      </tr>
                    ) : (
                      ordem.itens_servico.map((item) => (
                        <tr key={item.id} className="hover:bg-[#F8FAFC]">
                          <td className="px-4 py-2.5 font-medium text-[#0F172A]">{item.nome}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                            {item.quantidade}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                            {formatCurrency(item.preco_unitario)}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono font-medium tabular-nums">
                            {formatCurrency(item.subtotal)}
                          </td>
                          <td className="px-4 py-2.5">
                            {item.realizado_em ? (
                              <span className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-[#047857]">
                                <CheckCircle2 className="h-3 w-3" strokeWidth={2} />
                                Realizado
                              </span>
                            ) : (
                              <span className="inline-flex rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-500">
                                Pendente
                              </span>
                            )}
                          </td>
                          {(ordem.permissoes.pode_editar_itens ||
                            ordem.permissoes.pode_registrar_servico) && (
                            <td className="px-4 py-2.5 text-right">
                              {ordem.permissoes.pode_editar_itens && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveItem('remover-servico', item.id)}
                                  className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-[#DC2626]"
                                  title="Remover serviço"
                                >
                                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                                </button>
                              )}
                              {ordem.permissoes.pode_registrar_servico && !item.realizado_em && (
                                <button
                                  type="button"
                                  onClick={() => handleRealizarServico(item.id, item.nome)}
                                  className="inline-flex items-center gap-1 rounded bg-[#059669] px-2 py-1 text-[11px] font-medium text-white hover:bg-[#047857]"
                                >
                                  <Check className="h-3 w-3" strokeWidth={2} />
                                  <span>Confirmar</span>
                                </button>
                              )}
                            </td>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Peças Aplicadas */}
            <div className="rounded-md border border-[#E2E8F0] bg-white">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3">
                <div className="flex items-center gap-1.5">
                  <h2 className="text-sm font-semibold text-[#0F172A]">Peças Aplicadas</h2>
                  <Tooltip text="As peças listadas são baixadas automaticamente do estoque quando a ordem entra em Execução, e estornadas caso seja cancelada durante a execução." />
                </div>
                {ordem.permissoes.pode_editar_itens && (
                  <button
                    type="button"
                    onClick={() => {
                      setPecaErr('');
                      setPecaModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1 rounded border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-medium text-[#0F172A] hover:bg-slate-50"
                  >
                    <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>Adicionar peça</span>
                  </button>
                )}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-slate-500">
                    <tr>
                      <th className="px-4 py-2 font-medium">SKU</th>
                      <th className="px-4 py-2 font-medium">Peça</th>
                      <th className="px-4 py-2 text-right font-medium">Qtd</th>
                      <th className="px-4 py-2 text-right font-medium">Unitário</th>
                      <th className="px-4 py-2 text-right font-medium">Subtotal</th>
                      {ordem.permissoes.pode_editar_itens && (
                        <th className="px-4 py-2 text-right font-medium">Ação</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {ordem.itens_peca.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-5 text-center text-slate-400">
                          Nenhuma peça aplicada no orçamento.
                        </td>
                      </tr>
                    ) : (
                      ordem.itens_peca.map((item) => (
                        <tr key={item.id} className="hover:bg-[#F8FAFC]">
                          <td className="px-4 py-2.5 font-mono text-[11px] text-slate-500">
                            {item.sku}
                          </td>
                          <td className="px-4 py-2.5 font-medium text-[#0F172A]">{item.nome}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                            {item.quantidade}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                            {formatCurrency(item.preco_unitario)}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono font-medium tabular-nums">
                            {formatCurrency(item.subtotal)}
                          </td>
                          {ordem.permissoes.pode_editar_itens && (
                            <td className="px-4 py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => handleRemoveItem('remover-peca', item.id)}
                                className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-[#DC2626]"
                                title="Remover peça"
                              >
                                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Ficha Técnica */}
            <form
              onSubmit={handleSaveTecnico}
              className="rounded-md border border-[#E2E8F0] bg-white p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#0F172A]">Diagnóstico e Ficha Técnica</h2>
                {ordem.permissoes.pode_editar_tecnico && (
                  <button
                    type="submit"
                    disabled={actionMutation.isPending}
                    className="rounded bg-[#0F172A] px-3 py-1 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    Salvar ficha
                  </button>
                )}
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Diagnóstico Técnico
                </label>
                <textarea
                  rows={3}
                  disabled={!ordem.permissoes.pode_editar_tecnico}
                  value={currentDiagnostico}
                  onChange={(e) => setDiagnostico(e.target.value)}
                  placeholder="Parecer técnico da inspeção..."
                  className="w-full rounded border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#0F172A] disabled:bg-[#F8FAFC]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Observações Internas
                </label>
                <textarea
                  rows={2}
                  disabled={!ordem.permissoes.pode_editar_tecnico}
                  value={currentObservacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  className="w-full rounded border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#0F172A] disabled:bg-[#F8FAFC]"
                />
              </div>
            </form>
          </div>

          {/* Coluna Direita (1/3): Totais, Atribuição, Pagamentos, Histórico */}
          <div className="space-y-4">
            {/* Resumo Financeiro da OS */}
            <div className="rounded-md border border-[#E2E8F0] bg-white p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                <h2 className="text-sm font-semibold text-[#0F172A]">Resumo de Valores</h2>
                {ordem.permissoes.pode_editar_itens && (
                  <button
                    type="button"
                    onClick={() => {
                      setTipoDesconto(ordem.tipo_desconto);
                      setValorDesconto(ordem.valor_desconto);
                      setDescontoErr('');
                      setDescontoModalOpen(true);
                    }}
                    className="text-xs font-medium text-[#2563EB] hover:underline"
                  >
                    Desconto
                  </button>
                )}
              </div>
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Mão de obra</span>
                  <span className="font-mono tabular-nums">{formatCurrency(ordem.mao_de_obra)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Peças aplicadas</span>
                  <span className="font-mono tabular-nums">{formatCurrency(ordem.valor_pecas)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Desconto</span>
                  <span className="font-mono text-[#059669] tabular-nums">
                    - {formatCurrency(ordem.desconto)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-[#E2E8F0] pt-2 text-sm font-semibold text-[#0F172A]">
                  <span>Total do Orçamento</span>
                  <span className="font-mono tabular-nums">{formatCurrency(ordem.total)}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-600">
                  <span>Valor Pago</span>
                  <span className="font-mono text-[#059669] tabular-nums">
                    {formatCurrency(ordem.pago)}
                  </span>
                </div>
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-700">Saldo Devedor</span>
                  <span
                    className={`font-mono tabular-nums ${
                      saldoNum > 0 ? 'text-[#D97706]' : 'text-[#059669]'
                    }`}
                  >
                    {formatCurrency(ordem.saldo)}
                  </span>
                </div>
              </div>
            </div>

            {/* Atribuição e Entrega */}
            {ordem.permissoes.pode_atribuir ? (
              <form
                onSubmit={handleSaveAtribuicao}
                className="rounded-md border border-[#E2E8F0] bg-white p-4 space-y-3"
              >
                <h2 className="text-sm font-semibold text-[#0F172A]">Responsável e Entrega</h2>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Mecânico Responsável
                  </label>
                  <select
                    value={currentMecanicoId}
                    onChange={(e) => setMecanicoId(e.target.value)}
                    className="w-full rounded border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs text-[#0F172A]"
                  >
                    <option value="">Sem atribuição</option>
                    {(mecanicosData?.results || []).map((mec) => (
                      <option key={mec.id} value={mec.id}>
                        {mec.nome}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Previsão de Entrega
                  </label>
                  <input
                    type="date"
                    value={currentPrevisao}
                    onChange={(e) => setPrevisaoEntrega(e.target.value)}
                    className="w-full rounded border border-[#E2E8F0] bg-white px-2.5 py-1.5 font-mono text-xs text-[#0F172A]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={actionMutation.isPending}
                  className="w-full rounded border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-slate-100"
                >
                  Atualizar atribuição
                </button>
              </form>
            ) : (
              <div className="rounded-md border border-[#E2E8F0] bg-white p-4 text-xs space-y-1">
                <div className="font-semibold text-[#0F172A]">Responsável</div>
                <div className="text-slate-600">
                  {ordem.mecanico ? ordem.mecanico.nome : 'Não atribuído'}
                </div>
                <div className="pt-1 font-semibold text-[#0F172A]">Previsão de Entrega</div>
                <div className="font-mono text-slate-600">{formatDate(ordem.previsao_entrega)}</div>
              </div>
            )}

            {/* Pagamentos */}
            <div className="rounded-md border border-[#E2E8F0] bg-white p-4 space-y-3">
              <h2 className="text-sm font-semibold text-[#0F172A]">Pagamentos</h2>
              {ordem.pagamentos.length === 0 ? (
                <div className="text-xs text-slate-400">Nenhum pagamento registrado.</div>
              ) : (
                <div className="divide-y divide-[#E2E8F0]">
                  {ordem.pagamentos.map((pg) => (
                    <div key={pg.id} className="flex items-center justify-between py-2 text-xs">
                      <div>
                        <div className="font-medium text-[#0F172A]">{pg.forma_label}</div>
                        <div className="font-mono text-[11px] text-slate-400">
                          {formatDateTime(pg.recebido_em)}
                        </div>
                      </div>
                      <span className="font-mono font-semibold text-[#059669] tabular-nums">
                        {formatCurrency(pg.valor)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {ordem.permissoes.pode_pagar && (
                <form
                  onSubmit={handleRegistrarPagamento}
                  className="space-y-2.5 border-t border-[#E2E8F0] pt-3"
                >
                  <div className="text-xs font-medium text-[#0F172A]">Registrar Recebimento</div>
                  {pagamentoErr && (
                    <div className="flex items-start gap-1.5 rounded border border-red-300 bg-red-50 p-2 text-[11px] text-[#B91C1C]">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                      <span>{pagamentoErr}</span>
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={pagamentoForma}
                      onChange={(e) =>
                        setPagamentoForma(
                          e.target.value as 'pix' | 'dinheiro' | 'credito' | 'debito'
                        )
                      }
                      className="rounded border border-[#E2E8F0] bg-white px-2 py-1.5 text-xs text-[#0F172A]"
                    >
                      <option value="pix">PIX</option>
                      <option value="dinheiro">Dinheiro</option>
                      <option value="credito">Crédito</option>
                      <option value="debito">Débito</option>
                    </select>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={pagamentoValor}
                      onChange={(e) => {
                        setPagamentoValor(e.target.value);
                        setPagamentoErr('');
                      }}
                      placeholder={ordem.saldo}
                      className={`rounded border px-2 py-1.5 font-mono text-xs ${
                        pgtoExcedeSaldo
                          ? 'border-[#DC2626] bg-red-50 text-[#B91C1C]'
                          : 'border-[#E2E8F0] bg-white text-[#0F172A]'
                      }`}
                    />
                  </div>
                  {pgtoExcedeSaldo && (
                    <p className="text-[11px] text-[#DC2626]">
                      O valor ({formatCurrency(pgtoNum)}) excede o saldo devedor atual de{' '}
                      {formatCurrency(saldoNum)}.
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={actionMutation.isPending || pgtoExcedeSaldo}
                    className="w-full rounded bg-[#059669] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#047857] disabled:opacity-50"
                  >
                    Receber Pagamento
                  </button>
                </form>
              )}
            </div>

            {/* Histórico de Eventos */}
            <div className="rounded-md border border-[#E2E8F0] bg-white p-4">
              <h2 className="mb-3 text-sm font-semibold text-[#0F172A]">Histórico da Ordem</h2>
              <div className="space-y-2.5">
                {ordem.eventos.map((ev) => (
                  <div key={ev.id} className="border-l-2 border-[#E2E8F0] pl-3 text-xs">
                    <div className="font-medium text-[#0F172A]">{ev.descricao}</div>
                    <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                      {ev.usuario} · {formatDateTime(ev.criado_em)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* VERSÃO PARA IMPRESSÃO (@media print) */}
      <div className="print-only space-y-6 text-black">
        <div className="flex items-start justify-between border-b-2 border-black pb-4">
          <div>
            <div className="text-lg font-bold tracking-tight">MECTECH · OFICINA MECÂNICA</div>
            <div className="text-xs">Orçamento e Ordem de Serviço</div>
          </div>
          <div className="text-right font-mono">
            <div className="text-base font-bold">
              {ordem.numero} (v{ordem.versao})
            </div>
            <div className="text-xs">Emissão: {formatDate(ordem.aberto_em)}</div>
            <div className="text-xs">Status: {ordem.status_label}</div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 border border-slate-300 p-3 text-xs">
          <div>
            <div className="font-bold uppercase">Cliente</div>
            <div>{ordem.cliente.nome}</div>
            <div className="font-mono">
              {ordem.cliente.documento || ''} {ordem.cliente.telefone || ''}
            </div>
          </div>
          <div>
            <div className="font-bold uppercase">Veículo</div>
            <div>
              {ordem.veiculo.marca} {ordem.veiculo.modelo} · Placa{' '}
              <span className="font-mono font-bold">{formatPlate(ordem.veiculo.placa)}</span>
            </div>
            <div className="font-mono">Odômetro: {formatKm(ordem.quilometragem)}</div>
          </div>
        </div>

        <div className="text-xs">
          <div className="font-bold uppercase">Reclamação / Solicitação</div>
          <p className="mt-1">{ordem.reclamacao}</p>
          {ordem.diagnostico && (
            <>
              <div className="mt-3 font-bold uppercase">Diagnóstico Técnico</div>
              <p className="mt-1">{ordem.diagnostico}</p>
            </>
          )}
        </div>

        {ordem.itens_servico.length > 0 && (
          <div>
            <div className="mb-1 text-xs font-bold uppercase">Serviços (Mão de Obra)</div>
            <table className="w-full border-collapse border border-slate-300 text-xs">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-300 px-2 py-1 text-left">Descrição</th>
                  <th className="border border-slate-300 px-2 py-1 text-right">Qtd</th>
                  <th className="border border-slate-300 px-2 py-1 text-right">Unitário</th>
                  <th className="border border-slate-300 px-2 py-1 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {ordem.itens_servico.map((item) => (
                  <tr key={item.id}>
                    <td className="border border-slate-300 px-2 py-1">{item.nome}</td>
                    <td className="border border-slate-300 px-2 py-1 text-right font-mono">
                      {item.quantidade}
                    </td>
                    <td className="border border-slate-300 px-2 py-1 text-right font-mono">
                      {formatCurrency(item.preco_unitario)}
                    </td>
                    <td className="border border-slate-300 px-2 py-1 text-right font-mono">
                      {formatCurrency(item.subtotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {ordem.itens_peca.length > 0 && (
          <div>
            <div className="mb-1 text-xs font-bold uppercase">Peças Aplicadas</div>
            <table className="w-full border-collapse border border-slate-300 text-xs">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-300 px-2 py-1 text-left">SKU</th>
                  <th className="border border-slate-300 px-2 py-1 text-left">Peça</th>
                  <th className="border border-slate-300 px-2 py-1 text-right">Qtd</th>
                  <th className="border border-slate-300 px-2 py-1 text-right">Unitário</th>
                  <th className="border border-slate-300 px-2 py-1 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {ordem.itens_peca.map((item) => (
                  <tr key={item.id}>
                    <td className="border border-slate-300 px-2 py-1 font-mono">{item.sku}</td>
                    <td className="border border-slate-300 px-2 py-1">{item.nome}</td>
                    <td className="border border-slate-300 px-2 py-1 text-right font-mono">
                      {item.quantidade}
                    </td>
                    <td className="border border-slate-300 px-2 py-1 text-right font-mono">
                      {formatCurrency(item.preco_unitario)}
                    </td>
                    <td className="border border-slate-300 px-2 py-1 text-right font-mono">
                      {formatCurrency(item.subtotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="ml-auto w-64 space-y-1 border border-slate-300 p-3 text-xs font-mono">
          <div className="flex justify-between">
            <span>Mão de obra:</span>
            <span>{formatCurrency(ordem.mao_de_obra)}</span>
          </div>
          <div className="flex justify-between">
            <span>Peças:</span>
            <span>{formatCurrency(ordem.valor_pecas)}</span>
          </div>
          <div className="flex justify-between">
            <span>Desconto:</span>
            <span>- {formatCurrency(ordem.desconto)}</span>
          </div>
          <div className="flex justify-between border-t border-slate-400 pt-1 text-sm font-bold">
            <span>TOTAL:</span>
            <span>{formatCurrency(ordem.total)}</span>
          </div>
        </div>

        <div className="mt-12 grid grid-cols-2 gap-12 pt-8 text-center text-xs">
          <div className="border-t border-black pt-2">
            Assinatura do Cliente ({ordem.cliente.nome})
          </div>
          <div className="border-t border-black pt-2">Responsável Técnico · MecTech</div>
        </div>
      </div>

      {/* MODAL: Adicionar Serviço */}
      <Modal
        open={servicoModalOpen}
        onClose={() => setServicoModalOpen(false)}
        title="Adicionar Serviço ao Orçamento"
        footer={
          <>
            <button
              type="button"
              onClick={() => setServicoModalOpen(false)}
              className="rounded border border-[#E2E8F0] bg-white px-3.5 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="form-add-servico"
              disabled={actionMutation.isPending}
              className="rounded bg-[#2563EB] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-50"
            >
              Incluir Serviço
            </button>
          </>
        }
      >
        <form id="form-add-servico" onSubmit={handleAddServico} className="space-y-3 text-xs">
          {servicoErr && (
            <div className="rounded border border-red-300 bg-red-50 p-2 text-[#B91C1C]">
              {servicoErr}
            </div>
          )}
          <div>
            <label className="mb-1 block font-medium text-[#0F172A]">Buscar Serviço</label>
            <input
              type="text"
              value={servicoSearch}
              onChange={(e) => setServicoSearch(e.target.value)}
              placeholder="Digite o nome ou categoria do serviço..."
              className="w-full rounded border border-[#E2E8F0] px-3 py-1.5"
            />
          </div>
          <div className="max-h-44 divide-y divide-[#E2E8F0] overflow-y-auto rounded border border-[#E2E8F0]">
            {filteredServicos.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setSelectedServico(s);
                  setServicoPreco(s.preco_base);
                }}
                className={`flex w-full items-center justify-between px-3 py-2 text-left hover:bg-[#F8FAFC] ${
                  selectedServico?.id === s.id ? 'bg-blue-50 font-semibold' : ''
                }`}
              >
                <div>
                  <div className="text-[#0F172A]">{s.nome}</div>
                  <div className="text-[11px] text-slate-500">{s.categoria_nome}</div>
                </div>
                <span className="font-mono text-[#0F172A] tabular-nums">
                  {formatCurrency(s.preco_base)}
                </span>
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-medium text-[#0F172A]">Quantidade</label>
              <input
                type="number"
                min={1}
                value={servicoQtd}
                onChange={(e) => setServicoQtd(e.target.value)}
                className="w-full rounded border border-[#E2E8F0] px-3 py-1.5 font-mono"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-[#0F172A]">Preço Unitário (R$)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={servicoPreco}
                onChange={(e) => setServicoPreco(e.target.value)}
                placeholder="Padrão do catálogo"
                className="w-full rounded border border-[#E2E8F0] px-3 py-1.5 font-mono"
              />
            </div>
          </div>
        </form>
      </Modal>

      {/* MODAL: Adicionar Peça (Nielsen #5 e #6) */}
      <Modal
        open={pecaModalOpen}
        onClose={() => setPecaModalOpen(false)}
        title="Adicionar Peça ao Orçamento"
        footer={
          <>
            <button
              type="button"
              onClick={() => setPecaModalOpen(false)}
              className="rounded border border-[#E2E8F0] bg-white px-3.5 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="form-add-peca"
              disabled={actionMutation.isPending || Boolean(pecaEstoqueInsuficiente)}
              className="rounded bg-[#2563EB] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-50"
            >
              Incluir Peça
            </button>
          </>
        }
      >
        <form id="form-add-peca" onSubmit={handleAddPeca} className="space-y-3 text-xs">
          {pecaErr && (
            <div className="rounded border border-red-300 bg-red-50 p-2 text-[#B91C1C]">
              {pecaErr}
            </div>
          )}
          <div>
            <label className="mb-1 block font-medium text-[#0F172A]">Buscar Peça (Nome ou SKU)</label>
            <input
              type="text"
              value={pecaSearch}
              onChange={(e) => setPecaSearch(e.target.value)}
              placeholder="Digite o nome, SKU ou categoria..."
              className="w-full rounded border border-[#E2E8F0] px-3 py-1.5"
            />
          </div>
          <div className="max-h-44 divide-y divide-[#E2E8F0] overflow-y-auto rounded border border-[#E2E8F0]">
            {filteredPecas.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setSelectedPeca(p);
                  setPecaPreco(p.preco_venda);
                  setPecaErr('');
                }}
                className={`flex w-full items-center justify-between px-3 py-2 text-left hover:bg-[#F8FAFC] ${
                  selectedPeca?.id === p.id ? 'bg-blue-50 font-semibold' : ''
                }`}
              >
                <div className="min-w-0 pr-2">
                  <div className="truncate text-[#0F172A]">{p.nome}</div>
                  <div className="font-mono text-[11px] text-slate-500">
                    {p.sku} · Saldo:{' '}
                    <span className={p.quantidade <= 0 ? 'font-semibold text-[#DC2626]' : ''}>
                      {p.quantidade} un.
                    </span>
                  </div>
                </div>
                <span className="shrink-0 font-mono text-[#0F172A] tabular-nums">
                  {formatCurrency(p.preco_venda)}
                </span>
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-medium text-[#0F172A]">Quantidade</label>
              <input
                type="number"
                min={1}
                value={pecaQtd}
                onChange={(e) => {
                  setPecaQtd(e.target.value);
                  setPecaErr('');
                }}
                className={`w-full rounded border px-3 py-1.5 font-mono ${
                  pecaEstoqueInsuficiente ? 'border-[#DC2626] bg-red-50' : 'border-[#E2E8F0]'
                }`}
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-[#0F172A]">Preço Unitário (R$)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={pecaPreco}
                onChange={(e) => setPecaPreco(e.target.value)}
                className="w-full rounded border border-[#E2E8F0] px-3 py-1.5 font-mono"
              />
            </div>
          </div>
          {pecaEstoqueInsuficiente && selectedPeca && (
            <p className="text-[11px] font-medium text-[#DC2626]">
              Estoque insuficiente: disponível apenas {selectedPeca.quantidade} un. para{' '}
              {selectedPeca.nome}.
            </p>
          )}
        </form>
      </Modal>

      {/* MODAL: Desconto */}
      <Modal
        open={descontoModalOpen}
        onClose={() => setDescontoModalOpen(false)}
        title="Aplicar Desconto no Orçamento"
        footer={
          <>
            <button
              type="button"
              onClick={() => setDescontoModalOpen(false)}
              className="rounded border border-[#E2E8F0] bg-white px-3.5 py-1.5 text-xs font-medium text-[#0F172A]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="form-desconto"
              disabled={actionMutation.isPending}
              className="rounded bg-[#2563EB] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#1D4ED8]"
            >
              Aplicar
            </button>
          </>
        }
      >
        <form id="form-desconto" onSubmit={handleSaveDesconto} className="space-y-3 text-xs">
          {descontoErr && (
            <div className="rounded border border-red-300 bg-red-50 p-2 text-[#B91C1C]">
              {descontoErr}
            </div>
          )}
          <div>
            <label className="mb-1 block font-medium text-[#0F172A]">Tipo de Desconto</label>
            <select
              value={tipoDesconto}
              onChange={(e) =>
                setTipoDesconto(e.target.value as 'nenhum' | 'fixo' | 'percentual')
              }
              className="w-full rounded border border-[#E2E8F0] px-3 py-1.5"
            >
              <option value="nenhum">Sem desconto</option>
              <option value="fixo">Valor Fixo (R$)</option>
              <option value="percentual">Percentual (%)</option>
            </select>
          </div>
          {tipoDesconto !== 'nenhum' && (
            <div>
              <label className="mb-1 block font-medium text-[#0F172A]">
                {tipoDesconto === 'percentual' ? 'Percentual (%)' : 'Valor (R$)'}
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={valorDesconto}
                onChange={(e) => setValorDesconto(e.target.value)}
                className="w-full rounded border border-[#E2E8F0] px-3 py-1.5 font-mono"
              />
            </div>
          )}
        </form>
      </Modal>

      {/* MODAL: Confirmação de Cancelamento (Nielsen #5) */}
      <Modal
        open={cancelModalOpen}
        onClose={() => setCancelModalOpen(false)}
        title={`Cancelar ${ordem.numero}`}
        footer={
          <>
            <button
              type="button"
              onClick={() => setCancelModalOpen(false)}
              className="rounded border border-[#E2E8F0] bg-white px-3.5 py-1.5 text-xs font-medium text-[#0F172A]"
            >
              Voltar
            </button>
            <button
              type="submit"
              form="form-cancelar-os"
              disabled={actionMutation.isPending}
              className="rounded bg-[#DC2626] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#B91C1C]"
            >
              Confirmar Cancelamento
            </button>
          </>
        }
      >
        <form id="form-cancelar-os" onSubmit={handleConfirmCancel} className="space-y-3 text-xs">
          {ordem.status === 'execucao' && (
            <div className="flex items-start gap-2 rounded border border-amber-300 bg-amber-50 p-2.5 text-[#B45309]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" strokeWidth={1.75} />
              <span>
                Esta ordem já está <strong>Em Execução</strong>. Ao cancelar, todas as peças
                consumidas serão automaticamente estornadas para o estoque.
              </span>
            </div>
          )}
          {parseFloat(ordem.pago) > 0 && (
            <div className="flex items-start gap-2 rounded border border-red-300 bg-red-50 p-2.5 text-[#B91C1C]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" strokeWidth={1.75} />
              <span>
                Existem pagamentos registrados no valor de{' '}
                <strong className="font-mono">{formatCurrency(ordem.pago)}</strong>. Verifique o
                estorno financeiro antes de prosseguir.
              </span>
            </div>
          )}
          {cancelErr && (
            <div className="rounded border border-red-300 bg-red-50 p-2 text-[#B91C1C]">
              {cancelErr}
            </div>
          )}
          <div>
            <label className="mb-1 block font-medium text-[#0F172A]">
              Motivo do Cancelamento *
            </label>
            <textarea
              rows={3}
              required
              value={cancelMotivo}
              onChange={(e) => setCancelMotivo(e.target.value)}
              placeholder="Descreva o motivo do cancelamento..."
              className="w-full rounded border border-[#E2E8F0] px-3 py-2"
            />
          </div>
        </form>
      </Modal>
    </>
  );
}
