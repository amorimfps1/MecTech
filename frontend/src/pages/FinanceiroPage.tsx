import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, Hourglass, Receipt, Wallet, X } from 'lucide-react';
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
import { PlateBadge } from '../components/PlateBadge';
import { PageSkeleton } from '../components/Skeleton';
import { formatCurrency, formatDateTime } from '../utils/format';

export function FinanceiroPage() {
  const [inicio, setInicio] = useState('');
  const [fim, setFim] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['financeiro', { inicio, fim }],
    queryFn: () =>
      api.financeiro({
        inicio: inicio || undefined,
        fim: fim || undefined,
      }),
  });

  if (isLoading && !data) return <PageSkeleton />;
  if (!data) return null;

  const chartData = data.graficos.meses.map((mes, idx) => ({
    mes,
    receita: parseFloat(data.graficos.receitas[idx] || '0'),
  }));

  const iconFor = (key: string) => {
    switch (key) {
      case 'faturamento':
        return <Receipt className="h-4 w-4 text-slate-500" strokeWidth={1.75} />;
      case 'recebido':
        return <Wallet className="h-4 w-4 text-[#059669]" strokeWidth={1.75} />;
      case 'pendente':
        return <Hourglass className="h-4 w-4 text-[#D97706]" strokeWidth={1.75} />;
      default:
        return <BarChart3 className="h-4 w-4 text-slate-500" strokeWidth={1.75} />;
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[#0F172A]">Financeiro</h1>
          <p className="text-xs text-slate-500">
            Faturamento de ordens encerradas, recebimentos e saldos em aberto.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2 rounded-md border border-[#E2E8F0] bg-white p-2">
          <div>
            <label className="mb-0.5 block text-[10px] font-medium text-slate-500">De</label>
            <input
              type="date"
              value={inicio}
              onChange={(e) => setInicio(e.target.value)}
              className="rounded border border-[#E2E8F0] px-2 py-1 font-mono text-xs"
            />
          </div>
          <div>
            <label className="mb-0.5 block text-[10px] font-medium text-slate-500">Até</label>
            <input
              type="date"
              value={fim}
              onChange={(e) => setFim(e.target.value)}
              className="rounded border border-[#E2E8F0] px-2 py-1 font-mono text-xs"
            />
          </div>
          {(inicio || fim) && (
            <button
              type="button"
              onClick={() => {
                setInicio('');
                setFim('');
              }}
              className="inline-flex items-center gap-1 rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1 text-xs text-slate-600 hover:text-[#0F172A]"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Limpar</span>
            </button>
          )}
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {data.indicadores.map((ind) => (
          <div key={ind.key} className="rounded-md border border-[#E2E8F0] bg-white p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">{ind.rotulo}</span>
              {iconFor(ind.key)}
            </div>
            <div className="mt-2 font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
              {ind.valor_formatado ?? ind.valor}
            </div>
          </div>
        ))}
      </div>

      {/* Gráfico */}
      <div className="rounded-md border border-[#E2E8F0] bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold text-[#0F172A]">Evolução de Receita</h2>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="mes" tick={{ fontSize: 11, fill: '#64748B' }} />
              <YAxis
                tick={{ fontSize: 11, fill: '#64748B' }}
                tickFormatter={(v) => `R$ ${v}`}
                width={76}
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

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Saldos Pendentes */}
        <div className="rounded-md border border-[#E2E8F0] bg-white">
          <div className="border-b border-[#E2E8F0] px-4 py-3">
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Ordens com Saldo Devedor ({data.pendencias.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-slate-500">
                <tr>
                  <th className="px-4 py-2 font-medium">OS</th>
                  <th className="px-4 py-2 font-medium">Placa / Cliente</th>
                  <th className="px-4 py-2 text-right font-medium">Total</th>
                  <th className="px-4 py-2 text-right font-medium">Saldo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {data.pendencias.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                      Nenhuma pendência financeira no período.
                    </td>
                  </tr>
                ) : (
                  data.pendencias.map((p) => (
                    <tr key={p.ordem_id} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-2.5 font-mono font-semibold">
                        <Link
                          to={`/ordens/${p.ordem_id}`}
                          className="text-[#2563EB] hover:underline"
                        >
                          {p.ordem_numero}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <PlateBadge placa={p.placa} />
                          <span className="truncate text-slate-700">{p.cliente}</span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-slate-600 tabular-nums">
                        {formatCurrency(p.total)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold text-[#D97706] tabular-nums">
                        {formatCurrency(p.saldo)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Pagamentos Recebidos */}
        <div className="rounded-md border border-[#E2E8F0] bg-white">
          <div className="border-b border-[#E2E8F0] px-4 py-3">
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Recebimentos Registrados ({data.pagamentos.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-slate-500">
                <tr>
                  <th className="px-4 py-2 font-medium">Data</th>
                  <th className="px-4 py-2 font-medium">OS / Cliente</th>
                  <th className="px-4 py-2 font-medium">Forma</th>
                  <th className="px-4 py-2 text-right font-medium">Valor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {data.pagamentos.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                      Nenhum pagamento no período.
                    </td>
                  </tr>
                ) : (
                  data.pagamentos.map((pg) => (
                    <tr key={pg.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-2.5 font-mono text-[11px] text-slate-500">
                        {formatDateTime(pg.recebido_em)}
                      </td>
                      <td className="px-4 py-2.5">
                        <Link
                          to={`/ordens/${pg.ordem_id}`}
                          className="font-mono font-semibold text-[#2563EB] hover:underline"
                        >
                          {pg.ordem_numero}
                        </Link>
                        <div className="truncate text-[11px] text-slate-600">{pg.cliente}</div>
                      </td>
                      <td className="px-4 py-2.5 text-slate-700">{pg.forma_label}</td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold text-[#059669] tabular-nums">
                        {formatCurrency(pg.valor)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
