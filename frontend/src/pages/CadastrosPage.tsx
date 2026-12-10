import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Pencil, Plus, Search, X } from 'lucide-react';
import { api, ApiError } from '../api/client';
import { useToast } from '../hooks/useToast';
import { Modal } from '../components/Modal';
import { PlateBadge } from '../components/PlateBadge';
import { PageSkeleton } from '../components/Skeleton';
import { formatCurrency, formatKm } from '../utils/format';
import type { ModuloCadastro } from '../types';

interface FieldDef {
  name: string;
  label: string;
  type: 'text' | 'number' | 'email' | 'textarea' | 'checkbox' | 'select';
  required?: boolean;
  mono?: boolean;
  optionsModule?: ModuloCadastro;
}

const MODULE_META: Record<
  ModuloCadastro,
  {
    title: string;
    subtitle: string;
    fields: FieldDef[];
  }
> = {
  clientes: {
    title: 'Clientes',
    subtitle: 'Proprietários de veículos e faturamento',
    fields: [
      { name: 'nome', label: 'Nome completo / Razão social', type: 'text', required: true },
      { name: 'documento', label: 'CPF / CNPJ', type: 'text', mono: true },
      { name: 'telefone', label: 'Telefone', type: 'text', mono: true },
      { name: 'email', label: 'E-mail', type: 'email' },
      { name: 'endereco', label: 'Endereço', type: 'text' },
      { name: 'observacoes', label: 'Observações', type: 'textarea' },
      { name: 'ativo', label: 'Cadastro ativo', type: 'checkbox' },
    ],
  },
  veiculos: {
    title: 'Veículos',
    subtitle: 'Frota atendida pela oficina',
    fields: [
      {
        name: 'proprietario',
        label: 'Proprietário',
        type: 'select',
        required: true,
        optionsModule: 'clientes',
      },
      { name: 'placa', label: 'Placa', type: 'text', required: true, mono: true },
      { name: 'marca', label: 'Marca', type: 'text', required: true },
      { name: 'modelo', label: 'Modelo', type: 'text', required: true },
      { name: 'quilometragem', label: 'Quilometragem (km)', type: 'number', required: true, mono: true },
      { name: 'ano_fabricacao', label: 'Ano fabricação', type: 'number', mono: true },
      { name: 'ano_modelo', label: 'Ano modelo', type: 'number', mono: true },
      { name: 'cor', label: 'Cor', type: 'text' },
      { name: 'motorizacao', label: 'Motorização', type: 'text' },
      { name: 'combustivel', label: 'Combustível', type: 'text' },
      { name: 'chassi', label: 'Chassi', type: 'text', mono: true },
      { name: 'observacoes', label: 'Observações', type: 'textarea' },
    ],
  },
  servicos: {
    title: 'Catálogo de Serviços',
    subtitle: 'Serviços de mão de obra padronizados',
    fields: [
      { name: 'nome', label: 'Nome do serviço', type: 'text', required: true },
      {
        name: 'categoria',
        label: 'Categoria',
        type: 'select',
        required: true,
        optionsModule: 'categorias-servicos',
      },
      { name: 'preco_base', label: 'Preço base (R$)', type: 'number', required: true, mono: true },
      { name: 'tempo_estimado', label: 'Tempo estimado (min)', type: 'number', mono: true },
      { name: 'descricao', label: 'Descrição', type: 'textarea' },
      { name: 'ativo', label: 'Serviço ativo', type: 'checkbox' },
    ],
  },
  pecas: {
    title: 'Catálogo de Peças',
    subtitle: 'Peças de reposição e parâmetros de estoque',
    fields: [
      { name: 'nome', label: 'Nome da peça', type: 'text', required: true },
      { name: 'sku', label: 'Código SKU', type: 'text', required: true, mono: true },
      {
        name: 'categoria',
        label: 'Categoria',
        type: 'select',
        required: true,
        optionsModule: 'categorias-pecas',
      },
      { name: 'preco_venda', label: 'Preço de venda (R$)', type: 'number', required: true, mono: true },
      { name: 'preco_custo', label: 'Preço de custo (R$)', type: 'number', required: true, mono: true },
      { name: 'estoque_minimo', label: 'Estoque mínimo', type: 'number', required: true, mono: true },
      { name: 'fabricante', label: 'Fabricante', type: 'text' },
      { name: 'descricao', label: 'Descrição', type: 'textarea' },
      { name: 'ativo', label: 'Peça ativa', type: 'checkbox' },
    ],
  },
  funcionarios: {
    title: 'Equipe e Mecânicos',
    subtitle: 'Colaboradores e responsáveis técnicos',
    fields: [
      { name: 'nome', label: 'Nome completo', type: 'text', required: true },
      { name: 'cargo', label: 'Cargo', type: 'text', required: true },
      { name: 'especialidade', label: 'Especialidade', type: 'text' },
      { name: 'telefone', label: 'Telefone', type: 'text', mono: true },
      { name: 'ativo', label: 'Colaborador ativo', type: 'checkbox' },
    ],
  },
  'categorias-servicos': {
    title: 'Categorias de Serviço',
    subtitle: 'Agrupamento do catálogo de serviços',
    fields: [{ name: 'nome', label: 'Nome', type: 'text', required: true }],
  },
  'categorias-pecas': {
    title: 'Categorias de Peça',
    subtitle: 'Agrupamento do catálogo de peças',
    fields: [{ name: 'nome', label: 'Nome', type: 'text', required: true }],
  },
};

export function CadastrosPage() {
  const { modulo: moduloParam } = useParams<{ modulo: string }>();
  const modulo = (moduloParam as ModuloCadastro) || 'clientes';
  const meta = MODULE_META[modulo] || MODULE_META.clientes;

  const queryClient = useQueryClient();
  const { notify } = useToast();

  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Record<string, unknown> | null>(null);
  const [formValues, setFormValues] = useState<Record<string, unknown>>({});
  const [formErr, setFormErr] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const { data, isLoading } = useQuery({
    queryKey: ['cadastros', modulo, { q, page }],
    queryFn: () =>
      api.cadastros.list<Record<string, unknown>>(modulo, {
        q: q.trim() || undefined,
        page,
      }),
  });

  // Carrega opções de select relacionadas quando o modal abre
  const selectModules = meta.fields
    .filter((f) => f.type === 'select' && f.optionsModule)
    .map((f) => f.optionsModule as ModuloCadastro);

  const { data: clientesOpt } = useQuery({
    queryKey: ['cadastros', 'clientes', 'all'],
    queryFn: () => api.cadastros.list<{ id: number; nome: string }>('clientes', { all: 1 }),
    enabled: modalOpen && selectModules.includes('clientes'),
  });

  const { data: catServOpt } = useQuery({
    queryKey: ['cadastros', 'categorias-servicos', 'all'],
    queryFn: () =>
      api.cadastros.list<{ id: number; nome: string }>('categorias-servicos', { all: 1 }),
    enabled: modalOpen && selectModules.includes('categorias-servicos'),
  });

  const { data: catPecaOpt } = useQuery({
    queryKey: ['cadastros', 'categorias-pecas', 'all'],
    queryFn: () =>
      api.cadastros.list<{ id: number; nome: string }>('categorias-pecas', { all: 1 }),
    enabled: modalOpen && selectModules.includes('categorias-pecas'),
  });

  const getOptionsFor = (optMod?: ModuloCadastro) => {
    if (optMod === 'clientes') return clientesOpt?.results || [];
    if (optMod === 'categorias-servicos') return catServOpt?.results || [];
    if (optMod === 'categorias-pecas') return catPecaOpt?.results || [];
    return [];
  };

  const saveMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      editingItem
        ? api.cadastros.update(modulo, Number(editingItem.id), payload)
        : api.cadastros.create(modulo, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cadastros', modulo] });
      setModalOpen(false);
      notify(editingItem ? 'Cadastro atualizado.' : 'Registro criado.', 'success');
    },
  });

  const openCreate = () => {
    const initial: Record<string, unknown> = {};
    meta.fields.forEach((f) => {
      initial[f.name] = f.type === 'checkbox' ? true : '';
    });
    setEditingItem(null);
    setFormValues(initial);
    setFormErr('');
    setFieldErrors({});
    setModalOpen(true);
  };

  const openEdit = (item: Record<string, unknown>) => {
    const initial: Record<string, unknown> = {};
    meta.fields.forEach((f) => {
      initial[f.name] = item[f.name] ?? (f.type === 'checkbox' ? false : '');
    });
    if (modulo === 'veiculos') {
      initial.initial_quilometragem = item.quilometragem;
    }
    setEditingItem(item);
    setFormValues(initial);
    setFormErr('');
    setFieldErrors({});
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormErr('');
    setFieldErrors({});
    try {
      await saveMutation.mutateAsync(formValues);
    } catch (err) {
      if (err instanceof ApiError) {
        setFormErr(err.message);
        setFieldErrors(err.errors);
      } else {
        setFormErr('Erro ao salvar registro.');
      }
    }
  };

  if (isLoading && !data) return <PageSkeleton />;

  const results = data?.results || [];
  const podeEditar = data?.pode_editar ?? false;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[#0F172A]">{meta.title}</h1>
          <p className="text-xs text-slate-500">{meta.subtitle}</p>
        </div>

        {podeEditar && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded bg-[#2563EB] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1D4ED8]"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Novo registro</span>
          </button>
        )}
      </div>

      {/* Busca */}
      <div className="flex items-center gap-3 rounded-md border border-[#E2E8F0] bg-white p-3">
        <div className="relative flex-1">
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
            placeholder={`Buscar em ${meta.title.toLowerCase()}...`}
            className="w-full rounded border border-[#E2E8F0] py-1.5 pr-3 pl-8 text-xs focus:border-[#2563EB] focus:outline-none"
          />
        </div>
        {q && (
          <button
            type="button"
            onClick={() => {
              setQ('');
              setPage(1);
            }}
            className="inline-flex items-center gap-1 rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-slate-600"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Limpar</span>
          </button>
        )}
      </div>

      {/* Tabela Densa */}
      <div className="rounded-md border border-[#E2E8F0] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-slate-500">
              <tr>
                {modulo === 'clientes' && (
                  <>
                    <th className="px-4 py-2.5 font-medium">Nome</th>
                    <th className="px-4 py-2.5 font-medium">Documento</th>
                    <th className="px-4 py-2.5 font-medium">Telefone</th>
                    <th className="px-4 py-2.5 font-medium">E-mail</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                  </>
                )}
                {modulo === 'veiculos' && (
                  <>
                    <th className="px-4 py-2.5 font-medium">Placa</th>
                    <th className="px-4 py-2.5 font-medium">Marca / Modelo</th>
                    <th className="px-4 py-2.5 font-medium">Proprietário</th>
                    <th className="px-4 py-2.5 text-right font-medium">Odômetro</th>
                  </>
                )}
                {modulo === 'servicos' && (
                  <>
                    <th className="px-4 py-2.5 font-medium">Serviço</th>
                    <th className="px-4 py-2.5 font-medium">Categoria</th>
                    <th className="px-4 py-2.5 text-right font-medium">Preço Base</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                  </>
                )}
                {modulo === 'pecas' && (
                  <>
                    <th className="px-4 py-2.5 font-medium">SKU</th>
                    <th className="px-4 py-2.5 font-medium">Peça</th>
                    <th className="px-4 py-2.5 font-medium">Categoria</th>
                    <th className="px-4 py-2.5 text-right font-medium">Estoque</th>
                    <th className="px-4 py-2.5 text-right font-medium">Preço Venda</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                  </>
                )}
                {modulo === 'funcionarios' && (
                  <>
                    <th className="px-4 py-2.5 font-medium">Nome</th>
                    <th className="px-4 py-2.5 font-medium">Cargo</th>
                    <th className="px-4 py-2.5 font-medium">Especialidade</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                  </>
                )}
                <th className="px-4 py-2.5 text-right font-medium">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {results.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Nenhum registro encontrado.
                  </td>
                </tr>
              ) : (
                results.map((item) => (
                  <tr key={String(item.id)} className="hover:bg-[#F8FAFC]">
                    {modulo === 'clientes' && (
                      <>
                        <td className="px-4 py-2.5 font-medium text-[#0F172A]">
                          <Link
                            to={`/cadastros/clientes/${item.id}`}
                            className="text-[#2563EB] hover:underline"
                          >
                            {String(item.nome)}
                          </Link>
                        </td>
                        <td className="px-4 py-2.5 font-mono text-slate-600">
                          {String(item.documento || '—')}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-slate-600">
                          {String(item.telefone || '—')}
                        </td>
                        <td className="px-4 py-2.5 text-slate-600">{String(item.email || '—')}</td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                              item.ativo
                                ? 'border-emerald-300 bg-emerald-50 text-[#047857]'
                                : 'border-slate-300 bg-slate-100 text-slate-600'
                            }`}
                          >
                            {item.ativo ? 'Ativo' : 'Inativo'}
                          </span>
                        </td>
                      </>
                    )}
                    {modulo === 'veiculos' && (
                      <>
                        <td className="px-4 py-2.5">
                          <Link to={`/cadastros/veiculos/${item.id}`}>
                            <PlateBadge placa={String(item.placa)} />
                          </Link>
                        </td>
                        <td className="px-4 py-2.5 font-medium text-[#0F172A]">
                          <Link
                            to={`/cadastros/veiculos/${item.id}`}
                            className="hover:text-[#2563EB] hover:underline"
                          >
                            {String(item.marca)} {String(item.modelo)}
                          </Link>
                        </td>
                        <td className="px-4 py-2.5 text-slate-600">
                          {String(item.proprietario_nome)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-slate-600 tabular-nums">
                          {formatKm(Number(item.quilometragem || 0))}
                        </td>
                      </>
                    )}
                    {modulo === 'servicos' && (
                      <>
                        <td className="px-4 py-2.5 font-medium text-[#0F172A]">
                          <Link
                            to={`/cadastros/servicos/${item.id}`}
                            className="text-[#2563EB] hover:underline"
                          >
                            {String(item.nome)}
                          </Link>
                        </td>
                        <td className="px-4 py-2.5 text-slate-600">
                          {String(item.categoria_nome)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-medium tabular-nums">
                          {formatCurrency(String(item.preco_base))}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                              item.ativo
                                ? 'border-emerald-300 bg-emerald-50 text-[#047857]'
                                : 'border-slate-300 bg-slate-100 text-slate-600'
                            }`}
                          >
                            {item.ativo ? 'Ativo' : 'Inativo'}
                          </span>
                        </td>
                      </>
                    )}
                    {modulo === 'pecas' && (
                      <>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-slate-500">
                          {String(item.sku)}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-[#0F172A]">
                          <Link
                            to={`/cadastros/pecas/${item.id}`}
                            className="text-[#2563EB] hover:underline"
                          >
                            {String(item.nome)}
                          </Link>
                        </td>
                        <td className="px-4 py-2.5 text-slate-600">
                          {String(item.categoria_nome)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                          {String(item.quantidade)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-medium tabular-nums">
                          {formatCurrency(String(item.preco_venda))}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                              item.ativo
                                ? 'border-emerald-300 bg-emerald-50 text-[#047857]'
                                : 'border-slate-300 bg-slate-100 text-slate-600'
                            }`}
                          >
                            {item.ativo ? 'Ativa' : 'Inativa'}
                          </span>
                        </td>
                      </>
                    )}
                    {modulo === 'funcionarios' && (
                      <>
                        <td className="px-4 py-2.5 font-medium text-[#0F172A]">
                          <Link
                            to={`/cadastros/funcionarios/${item.id}`}
                            className="text-[#2563EB] hover:underline"
                          >
                            {String(item.nome)}
                          </Link>
                        </td>
                        <td className="px-4 py-2.5 text-slate-600">{String(item.cargo)}</td>
                        <td className="px-4 py-2.5 text-slate-600">
                          {String(item.especialidade || '—')}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                              item.ativo
                                ? 'border-emerald-300 bg-emerald-50 text-[#047857]'
                                : 'border-slate-300 bg-slate-100 text-slate-600'
                            }`}
                          >
                            {item.ativo ? 'Ativo' : 'Inativo'}
                          </span>
                        </td>
                      </>
                    )}
                    <td className="px-4 py-2.5 text-right">
                      {podeEditar && (
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="inline-flex items-center gap-1 rounded border border-[#E2E8F0] bg-white px-2 py-1 text-[11px] font-medium text-[#0F172A] hover:border-[#2563EB]"
                        >
                          <Pencil className="h-3 w-3" strokeWidth={1.75} />
                          <span>Editar</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {data?.pagination && data.pagination.num_pages > 1 && (
          <div className="flex items-center justify-between border-t border-[#E2E8F0] px-4 py-2.5 text-xs text-slate-600">
            <span className="font-mono">
              Página {data.pagination.page} de {data.pagination.num_pages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded border border-[#E2E8F0] bg-white px-2.5 py-1 disabled:opacity-40"
              >
                Anterior
              </button>
              <button
                type="button"
                disabled={page >= data.pagination.num_pages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded border border-[#E2E8F0] bg-white px-2.5 py-1 disabled:opacity-40"
              >
                Próxima
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal Criar / Editar */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingItem ? `Editar · ${meta.title}` : `Novo · ${meta.title}`}
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded border border-[#E2E8F0] bg-white px-3.5 py-1.5 text-xs font-medium text-[#0F172A]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="form-cadastro"
              disabled={saveMutation.isPending}
              className="rounded bg-[#2563EB] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-50"
            >
              {saveMutation.isPending ? 'Salvando...' : 'Salvar'}
            </button>
          </>
        }
      >
        <form id="form-cadastro" onSubmit={handleSubmit} className="space-y-3 text-xs">
          {formErr && (
            <div className="flex items-start gap-2 rounded border border-red-300 bg-red-50 p-2.5 text-[#B91C1C]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span>{formErr}</span>
            </div>
          )}

          {meta.fields.map((field) => {
            const val = formValues[field.name];
            const errs = fieldErrors[field.name];

            if (field.type === 'checkbox') {
              return (
                <label key={field.name} className="flex items-center gap-2 pt-1 font-medium text-[#0F172A]">
                  <input
                    type="checkbox"
                    checked={Boolean(val)}
                    onChange={(e) =>
                      setFormValues((prev) => ({ ...prev, [field.name]: e.target.checked }))
                    }
                    className="h-4 w-4 rounded border-[#CBD5E1]"
                  />
                  <span>{field.label}</span>
                </label>
              );
            }

            return (
              <div key={field.name}>
                <label className="mb-1 block font-medium text-[#0F172A]">
                  {field.label} {field.required ? '*' : ''}
                </label>
                {field.type === 'select' ? (
                  <select
                    required={field.required}
                    value={String(val ?? '')}
                    onChange={(e) =>
                      setFormValues((prev) => ({
                        ...prev,
                        [field.name]: e.target.value ? Number(e.target.value) : '',
                      }))
                    }
                    className="w-full rounded border border-[#E2E8F0] bg-white px-2.5 py-1.5"
                  >
                    <option value="">Selecione...</option>
                    {getOptionsFor(field.optionsModule).map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.nome}
                      </option>
                    ))}
                  </select>
                ) : field.type === 'textarea' ? (
                  <textarea
                    rows={2}
                    value={String(val ?? '')}
                    onChange={(e) =>
                      setFormValues((prev) => ({ ...prev, [field.name]: e.target.value }))
                    }
                    className="w-full rounded border border-[#E2E8F0] px-2.5 py-1.5"
                  />
                ) : (
                  <input
                    type={field.type}
                    step={field.type === 'number' ? 'any' : undefined}
                    required={field.required}
                    value={String(val ?? '')}
                    onChange={(e) =>
                      setFormValues((prev) => ({ ...prev, [field.name]: e.target.value }))
                    }
                    className={`w-full rounded border border-[#E2E8F0] px-2.5 py-1.5 ${
                      field.mono ? 'font-mono' : ''
                    }`}
                  />
                )}
                {errs && errs.length > 0 && (
                  <p className="mt-1 text-[11px] text-[#DC2626]">{errs.join(' ')}</p>
                )}
              </div>
            );
          })}
        </form>
      </Modal>
    </div>
  );
}
