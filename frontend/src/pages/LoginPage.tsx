import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle, Lock, User as UserIcon, Wrench } from 'lucide-react';
import { ApiError } from '../api/client';
import { useAuth } from '../hooks/useAuth';

export function LoginPage() {
  const { user, isLoading, login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!isLoading && user) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password) {
      setError('Informe usuário e senha para acessar o sistema.');
      return;
    }
    setSubmitting(true);
    try {
      await login(username.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Não foi possível conectar ao servidor. Tente novamente.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-4">
      <div className="w-full max-w-sm rounded-md border border-[#E2E8F0] bg-white p-6">
        <div className="mb-6 flex items-center gap-2.5 border-b border-[#E2E8F0] pb-4">
          <div className="flex h-9 w-9 items-center justify-center rounded bg-[#0F172A] text-[#38BDF8]">
            <Wrench className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <div>
            <h1 className="text-base font-semibold text-[#0F172A]">MecTech</h1>
            <p className="text-xs text-slate-500">Gestão Operacional de Oficina</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded border border-red-300 bg-red-50 px-3 py-2.5 text-xs text-[#B91C1C]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" strokeWidth={1.75} />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label htmlFor="username" className="mb-1 block text-xs font-medium text-[#0F172A]">
              Usuário
            </label>
            <div className="relative">
              <UserIcon
                className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400"
                strokeWidth={1.75}
              />
              <input
                id="username"
                type="text"
                autoComplete="username"
                autoFocus
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="ex: demo.admin"
                className="w-full rounded border border-[#E2E8F0] bg-white py-2 pr-3 pl-9 font-mono text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="password" className="mb-1 block text-xs font-medium text-[#0F172A]">
              Senha
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400"
                strokeWidth={1.75}
              />
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded border border-[#E2E8F0] bg-white py-2 pr-3 pl-9 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-60"
          >
            {submitting ? 'Autenticando...' : 'Entrar'}
          </button>
        </form>

        <div className="mt-5 border-t border-[#E2E8F0] pt-4 text-[11px] text-slate-500">
          <div className="font-medium text-slate-600">Perfis de demonstração:</div>
          <div className="mt-1 flex flex-wrap gap-1.5 font-mono">
            <button
              type="button"
              onClick={() => setUsername('demo.admin')}
              className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 hover:border-[#2563EB]"
            >
              demo.admin
            </button>
            <button
              type="button"
              onClick={() => setUsername('demo.recepcao')}
              className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 hover:border-[#2563EB]"
            >
              demo.recepcao
            </button>
            <button
              type="button"
              onClick={() => setUsername('demo.mecanico')}
              className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 hover:border-[#2563EB]"
            >
              demo.mecanico
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
