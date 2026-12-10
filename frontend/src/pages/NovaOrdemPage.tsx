import { useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ArrowLeft, Search } from 'lucide-react';
import { api, ApiError } from '../api/client';
import { useToast } from '../hooks/useToast';
import { PlateBadge } from '../components/PlateBadge';
import { formatKm } from '../utils/format';

interface VeiculoOption {
  id: number;
  placa: string;
  marca: string;
  modelo: string;
  proprietario_nome: string;
  quilometragem: number;
}

interface FuncionarioOption {
  id: number;
  nome: string;
  especialidade: string;
}

export function NovaOrdemPage() {
  const navigate = useNavigate();
  const { notify } = useToast();

  const [veiculoQuery, setVeiculoQuery] = useState('');
  const [selectedVeiculo, setSelectedVeiculo] = useState<VeiculoOption | null>(null);
  const [mecanicoId, setMecanicoId] = useState('');
  const [quilometragem, setQuilometragem] = useState('');
  const [previsaoEntrega, setPrevisaoEntrega] = useState('');
  const [reclamacao, setReclamacao] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { data: veiculosData } = useQuery({
    queryKey: ['cadastros', 'veiculos', 'all'],
    queryFn: () => api.cadastros.list<VeiculoOption>('veiculos', { all: 1 }),
  });

  const { data: mecanicosData } = useQuery({
    queryKey: ['cadastros', 'funcionarios', 'ativos'],
    queryFn: () =>
      api.cadastros.list<FuncionarioOption>('funcionarios', { all: 1, ativo: 1 }),
  });

  // Nielsen #6: Reconhecimento em vez de memorização via autocomplete rico
  const filteredVeiculos = useMemo(() => {
    const list = veiculosData?.results || [];
    const term = veiculoQuery.trim().toLowerCase().replace('-', '');
    if (!term) return list.slice(0, 8);
    return list
      .filter(
        (v) =>
          v.placa.toLowerCase().includes(term) ||
          v.modelo.toLowerCase().includes(term) ||
          v.marca.toLowerCase().includes(term) ||
          v.proprietario_nome.toLowerCase().includes(term)
      )
      .slice(0, 8);
  }, [veiculosData, veiculoQuery]);

  const kmNum = parseInt(quilometragem, 10);
  const kmInvalid =
    selectedVeiculo && !Number.isNaN(kmNum) && kmNum < selectedVeiculo.quilometragem;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!selectedVeiculo) {
      setError('Selecione um veículo para abrir a Ordem de Serviço.');
      return;
    }
    if (Number.isNaN(kmNum) || kmNum < selectedVeiculo.quilometragem) {
      setError(
        `A quilometragem informada (${quilometragem || 0} km) deve ser igual ou superior à atual do veículo (${formatKm(selectedVeiculo.quilometragem)}).`
      );
      return;
    }
    if (!reclamacao.trim()) {
      setError('Descreva a reclamação ou solicitação do cliente.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await api.ordens.create({
        veiculo: selectedVeiculo.id,
        mecanico: mecanicoId ? Number(mecanicoId) : null,
        quilometragem: kmNum,
        previsao_entrega: previsaoEntrega || null,
        reclamacao: reclamacao.trim(),
        observacoes: observacoes.trim(),
      });
      notify(`Ordem ${created.numero} registrada com sucesso.`, 'success');
      navigate(`/ordens/${created.id}`);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Erro ao abrir ordem de serviço.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 rounded border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-slate-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span>Voltar</span>
        </button>
        <div>
          <h1 className="text-xl font-semibold text-[#0F172A]">Abrir Ordem de Serviço</h1>
          <p className="text-xs text-slate-500">Recepção de veículo e registro de reclamação inicial</p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-md border border-[#E2E8F0] bg-white p-6"
      >
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded border border-red-300 bg-red-50 px-3 py-2.5 text-xs text-[#B91C1C]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" strokeWidth={1.75} />
            <span>{error}</span>
          </div>
        )}

        {/* Seleção de Veículo com Autocomplete */}
        <div>
          <label className="mb-1 block text-xs font-medium text-[#0F172A]">
            Veículo (Placa, Modelo ou Proprietário) *
          </label>
          {selectedVeiculo ? (
            <div className="flex items-center justify-between rounded border border-[#2563EB] bg-blue-50/40 px-3 py-2.5">
              <div className="flex items-center gap-3">
                <PlateBadge placa={selectedVeiculo.placa} size="md" />
                <div>
                  <div className="text-sm font-semibold text-[#0F172A]">
                    {selectedVeiculo.marca} {selectedVeiculo.modelo}
                  </div>
                  <div className="text-xs text-slate-600">
                    Proprietário: {selectedVeiculo.proprietario_nome} · KM atual:{' '}
                    <span className="font-mono font-medium">
                      {formatKm(selectedVeiculo.quilometragem)}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedVeiculo(null)}
                className="rounded border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-[#0F172A]"
              >
                Trocar
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400"
                  strokeWidth={1.75}
                />
                <input
                  type="text"
                  value={veiculoQuery}
                  onChange={(e) => setVeiculoQuery(e.target.value)}
                  placeholder="Digite a placa, modelo ou nome do proprietário..."
                  className="w-full rounded border border-[#E2E8F0] bg-white py-2 pr-3 pl-9 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
              <div className="max-h-52 divide-y divide-[#E2E8F0] overflow-y-auto rounded border border-[#E2E8F0]">
                {filteredVeiculos.length === 0 ? (
                  <div className="px-3 py-3 text-xs text-slate-500">
                    Nenhum veículo encontrado.
                  </div>
                ) : (
                  filteredVeiculos.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setSelectedVeiculo(v);
                        setQuilometragem(String(v.quilometragem));
                      }}
                      className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-[#F8FAFC]"
                    >
                      <div className="flex items-center gap-2.5">
                        <PlateBadge placa={v.placa} />
                        <div>
                          <div className="font-medium text-[#0F172A]">
                            {v.marca} {v.modelo}
                          </div>
                          <div className="text-[11px] text-slate-500">{v.proprietario_nome}</div>
                        </div>
                      </div>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {formatKm(v.quilometragem)}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="km" className="mb-1 block text-xs font-medium text-[#0F172A]">
              Odômetro / KM *
            </label>
            <input
              id="km"
              type="number"
              min={selectedVeiculo?.quilometragem ?? 0}
              value={quilometragem}
              onChange={(e) => setQuilometragem(e.target.value)}
              className={`w-full rounded border px-3 py-2 font-mono text-sm focus:outline-none ${
                kmInvalid
                  ? 'border-[#DC2626] bg-red-50 text-[#B91C1C]'
                  : 'border-[#E2E8F0] bg-white text-[#0F172A] focus:border-[#2563EB]'
              }`}
              required
            />
            {kmInvalid && selectedVeiculo && (
              <p className="mt-1 text-[11px] text-[#DC2626]">
                Mínimo registrado: {formatKm(selectedVeiculo.quilometragem)}.
              </p>
            )}
          </div>

          <div>
            <label htmlFor="mecanico" className="mb-1 block text-xs font-medium text-[#0F172A]">
              Mecânico Responsável
            </label>
            <select
              id="mecanico"
              value={mecanicoId}
              onChange={(e) => setMecanicoId(e.target.value)}
              className="w-full rounded border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            >
              <option value="">Definir depois</option>
              {(mecanicosData?.results || []).map((mec) => (
                <option key={mec.id} value={mec.id}>
                  {mec.nome} {mec.especialidade ? `(${mec.especialidade})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="previsao" className="mb-1 block text-xs font-medium text-[#0F172A]">
              Previsão de Entrega
            </label>
            <input
              id="previsao"
              type="date"
              value={previsaoEntrega}
              onChange={(e) => setPrevisaoEntrega(e.target.value)}
              className="w-full rounded border border-[#E2E8F0] bg-white px-3 py-2 font-mono text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="reclamacao" className="mb-1 block text-xs font-medium text-[#0F172A]">
            Reclamação do Cliente / Sintoma Relatado *
          </label>
          <textarea
            id="reclamacao"
            rows={3}
            value={reclamacao}
            onChange={(e) => setReclamacao(e.target.value)}
            placeholder="Descreva ruídos, falhas, revisões solicitadas..."
            className="w-full rounded border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            required
          />
        </div>

        <div>
          <label htmlFor="observacoes" className="mb-1 block text-xs font-medium text-[#0F172A]">
            Observações de Recepção
          </label>
          <textarea
            id="observacoes"
            rows={2}
            value={observacoes}
            onChange={(e) => setObservacoes(e.target.value)}
            placeholder="Avarias prévias, pertences no veículo, observações..."
            className="w-full rounded border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
          />
        </div>

        <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-4">
          <button
            type="button"
            onClick={() => navigate('/ordens')}
            className="rounded border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-medium text-[#0F172A] hover:bg-slate-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting || Boolean(kmInvalid)}
            className="rounded bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-50"
          >
            {submitting ? 'Registrando...' : 'Abrir Ordem de Serviço'}
          </button>
        </div>
      </form>
    </div>
  );
}
