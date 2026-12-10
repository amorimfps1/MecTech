import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CarFront,
  CheckCircle2,
  ClipboardList,
  Clock,
  Package,
  Receipt,
  Wallet,
  Wrench,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api/client';
import { useAuth } from '../hooks/useAuth';
import { PlateBadge } from '../components/PlateBadge';
import { StatusBadge } from '../components/StatusBadge';
import { PageSkeleton } from '../components/Skeleton';
import { formatCurrency, formatDateTime } from '../utils/format';

function renderKpiIcon(name: string) {
  const cls = 'h-4 w-4 text-slate-500';
  switch (name) {
    case 'car-front':
      return <CarFront className={cls} strokeWidth={1.75} />;
    case 'clipboard-list':
      return <ClipboardList className={cls} strokeWidth={1.75} />;
    case 'clock':
      return <Clock className="h-4 w-4 text-[#D97706]" strokeWidth={1.75} />;
    case 'wrench':
      return <Wrench className="h-4 w-4 text-[#0284C7]" strokeWidth={1.75} />;
    case 'circle-check':
      return <CheckCircle2 className="h-4 w-4 text-[#059669]" strokeWidth={1.75} />;
    case 'package':
      return <Package className="h-4 w-4 text-[#DC2626]" strokeWidth={1.75} />;
    case 'receipt':
      return <Receipt className={cls} strokeWidth={1.75} />;
    case 'wallet':
      return <Wallet className={cls} strokeWidth={1.75} />;
    default:
      return <BarChart3 className={cls} strokeWidth={1.75} />;
  }
}

export function DashboardPage() {
  const { can } = useAuth();
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: api.dashboard,
  });

  if (isLoading || !data) {
    return <PageSkeleton />;
  }

  const revenueChartData = data.graficos.meses.map((mes, idx) => ({
    mes,
    receita: parseFloat(data.graficos.receitas[idx] || '0'),
  }));

  const statusChartData = data.graficos.status.map((label, idx) => ({
    status: label,
    quantidade: data.graficos.contagens[idx] || 0,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[#0F172A]">Visão Geral da Oficina</h1>
          <p className="text-xs text-slate-500">
            Indicadores operacionais, ordens em andamento e alertas de reposição.
          </p>
        </div>
        <Link
          to="/ordens"
          className="inline-flex items-center gap-1.5 rounded border border-[#E2E8F0] bg-white px-3 py-1.5 text-sm font-medium text-[#0F172A] hover:bg-slate-50"
        >
          <span>Abrir quadro de ordens</span>
          <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
        </Link>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {data.indicadores.map((ind) => (
          <div
            key={ind.key}
            className="rounded-md border border-[#E2E8F0] bg-white p-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">{ind.rotulo}</span>
              {renderKpiIcon(ind.icone)}
            </div>
            <div className="mt-2 font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
              {ind.valor_formatado ?? ind.valor}
            </div>
          </div>
        ))}
      </div>

      {/* Gráficos sóbrios */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {can('pode_financeiro') && (
          <div className="rounded-md border border-[#E2E8F0] bg-white p-4">
            <h2 className="mb-3 text-sm font-semibold text-[#0F172A]">
              Faturamento dos Últimos 6 Meses
            </h2>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={revenueChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="mes" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    tickFormatter={(v) => `R$ ${v}`}
                    width={72}
                  />
                  <RechartsTooltip
                    formatter={(value) => [formatCurrency(Number(value ?? 0)), 'Faturamento']}
                    contentStyle={{
                      border: '1px solid #E2E8F0',
                      borderRadius: '6px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="receita" fill="#0F172A" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        <div
          className={`rounded-md border border-[#E2E8F0] bg-white p-4 ${
            can('pode_financeiro') ? '' : 'lg:col-span-2'
          }`}
        >
          <h2 className="mb-3 text-sm font-semibold text-[#0F172A]">
            Distribuição de Ordens por Etapa
          </h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="status" tick={{ fontSize: 10, fill: '#64748B' }} interval={0} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} width={36} />
                <RechartsTooltip
                  formatter={(value) => [Number(value ?? 0), 'Ordens']}
                  contentStyle={{
                    border: '1px solid #E2E8F0',
                    borderRadius: '6px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="quantidade" fill="#0284C7" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Tabela de Ordens Recentes + Alertas & Atividades */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2 rounded-md border border-[#E2E8F0] bg-white">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3">
            <h2 className="text-sm font-semibold text-[#0F172A]">Ordens Recentes</h2>
            <Link to="/ordens" className="text-xs font-medium text-[#2563EB] hover:underline">
              Ver todas
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 font-medium">OS</th>
                  <th className="px-4 py-2.5 font-medium">Veículo</th>
                  <th className="px-4 py-2.5 font-medium">Cliente</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {data.recentes.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                      Nenhuma ordem registrada.
                    </td>
                  </tr>
                )}
                {data.recentes.map((os) => (
                  <tr key={os.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-2.5 font-mono font-semibold text-[#0F172A]">
                      <Link to={`/ordens/${os.id}`} className="hover:text-[#2563EB]">
                        {os.numero}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <PlateBadge placa={os.veiculo.placa} />
                        <span className="truncate text-slate-700">
                          {os.veiculo.marca} {os.veiculo.modelo}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">{os.cliente.nome}</td>
                    <td className="px-4 py-2.5">
                      <StatusBadge status={os.status} label={os.status_label} />
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-medium text-[#0F172A] tabular-nums">
                      {formatCurrency(os.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-4">
          {can('pode_estoque') && (
            <div className="rounded-md border border-[#E2E8F0] bg-white">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-[#DC2626]" strokeWidth={1.75} />
                  <h2 className="text-sm font-semibold text-[#0F172A]">Alertas de Estoque</h2>
                </div>
                <Link
                  to="/estoque?baixo=1"
                  className="text-xs font-medium text-[#2563EB] hover:underline"
                >
                  Repor
                </Link>
              </div>
              <div className="divide-y divide-[#E2E8F0]">
                {data.alertas.length === 0 ? (
                  <div className="px-4 py-4 text-xs text-slate-500">
                    Nenhuma peça abaixo do estoque mínimo.
                  </div>
                ) : (
                  data.alertas.map((peca) => (
                    <div key={peca.id} className="flex items-center justify-between px-4 py-2.5 text-xs">
                      <div className="min-w-0 pr-2">
                        <div className="truncate font-medium text-[#0F172A]">{peca.nome}</div>
                        <div className="font-mono text-[11px] text-slate-500">{peca.sku}</div>
                      </div>
                      <div className="shrink-0 text-right font-mono tabular-nums">
                        <span className="font-semibold text-[#DC2626]">{peca.quantidade}</span>
                        <span className="text-slate-400"> / {peca.estoque_minimo}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          <div className="rounded-md border border-[#E2E8F0] bg-white">
            <div className="border-b border-[#E2E8F0] px-4 py-3">
              <h2 className="text-sm font-semibold text-[#0F172A]">Eventos Recentes</h2>
            </div>
            <div className="divide-y divide-[#E2E8F0]">
              {data.atividades.length === 0 ? (
                <div className="px-4 py-4 text-xs text-slate-500">Sem atividades recentes.</div>
              ) : (
                data.atividades.map((ev) => (
                  <div key={ev.id} className="px-4 py-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        to={`/ordens/${ev.ordem_id}`}
                        className="font-mono font-semibold text-[#2563EB] hover:underline"
                      >
                        {ev.ordem_numero}
                      </Link>
                      <span className="font-mono text-[11px] text-slate-400">
                        {formatDateTime(ev.criado_em)}
                      </span>
                    </div>
                    <div className="mt-0.5 text-slate-700">{ev.descricao}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
