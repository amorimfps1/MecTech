import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  CarFront,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Cog,
  FileText,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Package,
  Plus,
  Search,
  Settings,
  Users,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../hooks/useAuth';
import { PlateBadge } from '../components/PlateBadge';
import { StatusBadge } from '../components/StatusBadge';
import { QuickGuideModal } from '../components/QuickGuideModal';

export function AppShell({ children }: { children: ReactNode }) {
  const { user, can, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    return localStorage.getItem('mectech_sidebar_collapsed') === '1';
  });
  const [guideOpen, setGuideOpen] = useState(false);

  // Global search state (Nielsen #7: Ctrl+K or / shortcut)
  const [searchTerm, setSearchTerm] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  const toggleSidebar = () => {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('mectech_sidebar_collapsed', next ? '1' : '0');
      return next;
    });
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      const isInput = tag === 'input' || tag === 'textarea' || tag === 'select';

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchOpen(true);
      } else if (e.key === '/' && !isInput) {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchOpen(true);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        searchInputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    setSearchOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const { data: searchResults, isFetching: searching } = useQuery({
    queryKey: ['busca-global', searchTerm.trim()],
    queryFn: () => api.buscaGlobal(searchTerm.trim()),
    enabled: searchOpen && searchTerm.trim().length >= 2,
    staleTime: 10_000,
  });

  const handleLogout = async () => {
    await logout();
    navigate('/entrar');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-2.5 rounded px-2.5 py-2 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-[#1E293B] text-white'
        : 'text-slate-300 hover:bg-[#1E293B]/60 hover:text-white'
    }`;

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Sidebar Fixa Recolhível */}
      <aside
        className={`no-print sticky top-0 flex h-screen shrink-0 flex-col border-r border-[#1E293B] bg-[#0F172A] text-white transition-all duration-150 ${
          collapsed ? 'w-16' : 'w-60'
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-[#1E293B] px-3">
          {!collapsed && (
            <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight text-white">
              <Wrench className="h-5 w-5 text-[#38BDF8]" strokeWidth={1.75} />
              <span className="text-base">MecTech</span>
            </Link>
          )}
          {collapsed && (
            <Link to="/" className="mx-auto" title="MecTech">
              <Wrench className="h-5 w-5 text-[#38BDF8]" strokeWidth={1.75} />
            </Link>
          )}
          <button
            type="button"
            onClick={toggleSidebar}
            className={`rounded p-1 text-slate-400 hover:bg-[#1E293B] hover:text-white ${
              collapsed ? 'hidden' : ''
            }`}
            title="Recolher menu"
            aria-label="Recolher menu lateral"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        {collapsed && (
          <button
            type="button"
            onClick={toggleSidebar}
            className="mx-auto mt-2 rounded p-1.5 text-slate-400 hover:bg-[#1E293B] hover:text-white"
            title="Expandir menu"
            aria-label="Expandir menu lateral"
          >
            <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
          </button>
        )}

        <nav className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4">
          <div className="space-y-1">
            {!collapsed && (
              <div className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Operação
              </div>
            )}
            <NavLink to="/" end className={navLinkClass} title="Visão Geral">
              <LayoutDashboard className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              {!collapsed && <span>Visão Geral</span>}
            </NavLink>
            <NavLink to="/ordens" end className={navLinkClass} title="Ordens de Serviço">
              <ClipboardList className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              {!collapsed && <span>Ordens de Serviço</span>}
            </NavLink>
            {can('pode_cadastrar') && (
              <NavLink
                to="/ordens?orcamentos=1"
                className={() =>
                  `flex items-center gap-2.5 rounded px-2.5 py-2 text-sm font-medium transition-colors ${
                    location.pathname === '/ordens' && location.search.includes('orcamentos=1')
                      ? 'bg-[#1E293B] text-white'
                      : 'text-slate-300 hover:bg-[#1E293B]/60 hover:text-white'
                  }`
                }
                title="Orçamentos"
              >
                <FileText className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                {!collapsed && <span>Orçamentos</span>}
              </NavLink>
            )}
            {can('pode_estoque') && (
              <NavLink to="/estoque" className={navLinkClass} title="Estoque">
                <Package className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                {!collapsed && <span>Estoque</span>}
              </NavLink>
            )}
            {can('pode_financeiro') && (
              <NavLink to="/financeiro" className={navLinkClass} title="Financeiro">
                <Wallet className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                {!collapsed && <span>Financeiro</span>}
              </NavLink>
            )}
          </div>

          {can('pode_cadastrar') && (
            <div className="space-y-1">
              {!collapsed && (
                <div className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Cadastros
                </div>
              )}
              <NavLink to="/cadastros/clientes" className={navLinkClass} title="Clientes">
                <Users className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                {!collapsed && <span>Clientes</span>}
              </NavLink>
              <NavLink to="/cadastros/veiculos" className={navLinkClass} title="Veículos">
                <CarFront className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                {!collapsed && <span>Veículos</span>}
              </NavLink>
              <NavLink to="/cadastros/servicos" className={navLinkClass} title="Serviços">
                <Cog className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                {!collapsed && <span>Serviços</span>}
              </NavLink>
              {can('pode_estoque') && (
                <NavLink to="/cadastros/pecas" className={navLinkClass} title="Peças">
                  <Package className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                  {!collapsed && <span>Peças</span>}
                </NavLink>
              )}
              {can('pode_equipe') && (
                <NavLink to="/cadastros/funcionarios" className={navLinkClass} title="Equipe">
                  <Wrench className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                  {!collapsed && <span>Equipe</span>}
                </NavLink>
              )}
            </div>
          )}

          {can('pode_configurar') && (
            <div className="space-y-1">
              {!collapsed && (
                <div className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Sistema
                </div>
              )}
              <NavLink to="/configuracoes" className={navLinkClass} title="Configurações">
                <Settings className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                {!collapsed && <span>Configurações</span>}
              </NavLink>
            </div>
          )}
        </nav>

        {/* Menu inferior: Guia Rápido & Usuário */}
        <div className="border-t border-[#1E293B] p-2.5 space-y-1">
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="flex w-full items-center gap-2.5 rounded px-2.5 py-2 text-sm font-medium text-slate-300 hover:bg-[#1E293B]/60 hover:text-white"
            title="Guia Rápido e Atalhos"
          >
            <HelpCircle className="h-4 w-4 shrink-0" strokeWidth={1.75} />
            {!collapsed && <span>Guia Rápido / Atalhos</span>}
          </button>

          <div className="flex items-center justify-between gap-2 rounded bg-[#1E293B]/60 px-2.5 py-2">
            {!collapsed && (
              <div className="min-w-0">
                <div className="truncate font-mono text-xs font-semibold text-white">
                  {user?.username}
                </div>
                <div className="truncate text-[11px] text-slate-400">
                  {user?.groups?.[0] || (user?.is_superuser ? 'Administrador' : 'Operador')}
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="rounded p-1 text-slate-400 hover:bg-[#0F172A] hover:text-white"
              title="Sair do sistema"
              aria-label="Sair do sistema"
            >
              <LogOut className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </aside>

      {/* Área Principal */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Cabeçalho Superior com Busca Global Instantânea */}
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-[#E2E8F0] bg-white px-6">
          <div ref={searchBoxRef} className="relative w-full max-w-md">
            <div className="relative flex items-center">
              <Search
                className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400"
                strokeWidth={1.75}
              />
              <input
                ref={searchInputRef}
                type="text"
                value={searchTerm}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Buscar placa, cliente ou nº da OS..."
                className="w-full rounded border border-[#E2E8F0] bg-[#F8FAFC] py-1.5 pr-16 pl-9 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#2563EB] focus:bg-white focus:outline-none"
              />
              {searchTerm ? (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2.5 text-slate-400 hover:text-slate-700"
                  aria-label="Limpar busca"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={1.75} />
                </button>
              ) : (
                <kbd className="pointer-events-none absolute right-2.5 hidden rounded border border-[#CBD5E1] bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-500 sm:inline">
                  Ctrl+K
                </kbd>
              )}
            </div>

            {searchOpen && searchTerm.trim().length >= 2 && (
              <div className="absolute top-full left-0 z-40 mt-1.5 w-full rounded-md border border-[#E2E8F0] bg-white shadow-lg">
                {searching && (
                  <div className="px-3.5 py-2.5 text-xs text-slate-500">Buscando registros...</div>
                )}
                {!searching && searchResults && (
                  <div className="max-h-80 divide-y divide-[#E2E8F0] overflow-y-auto">
                    {searchResults.ordens.length === 0 &&
                      searchResults.veiculos.length === 0 &&
                      searchResults.clientes.length === 0 && (
                        <div className="px-3.5 py-3 text-xs text-slate-500">
                          Nenhum resultado encontrado para &ldquo;{searchTerm}&rdquo;.
                        </div>
                      )}

                    {searchResults.ordens.length > 0 && (
                      <div className="p-2">
                        <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          Ordens de Serviço
                        </div>
                        {searchResults.ordens.map((os) => (
                          <button
                            key={os.id}
                            type="button"
                            onClick={() => {
                              setSearchOpen(false);
                              navigate(`/ordens/${os.id}`);
                            }}
                            className="flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-xs hover:bg-[#F8FAFC]"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-mono font-semibold text-[#0F172A]">
                                {os.numero}
                              </span>
                              <PlateBadge placa={os.placa} />
                              <span className="truncate text-slate-600">{os.cliente}</span>
                            </div>
                            <StatusBadge status={os.status} label={os.status_label} />
                          </button>
                        ))}
                      </div>
                    )}

                    {searchResults.veiculos.length > 0 && (
                      <div className="p-2">
                        <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          Veículos
                        </div>
                        {searchResults.veiculos.map((v) => (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => {
                              setSearchOpen(false);
                              navigate(`/cadastros/veiculos/${v.id}`);
                            }}
                            className="flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-xs hover:bg-[#F8FAFC]"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <PlateBadge placa={v.placa} />
                              <span className="truncate font-medium text-[#0F172A]">
                                {v.marca} {v.modelo}
                              </span>
                            </div>
                            <span className="truncate text-slate-500">{v.proprietario}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {searchResults.clientes.length > 0 && (
                      <div className="p-2">
                        <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          Clientes
                        </div>
                        {searchResults.clientes.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              setSearchOpen(false);
                              navigate(`/cadastros/clientes/${c.id}`);
                            }}
                            className="flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-xs hover:bg-[#F8FAFC]"
                          >
                            <span className="truncate font-medium text-[#0F172A]">{c.nome}</span>
                            <span className="font-mono text-slate-500">
                              {c.documento || c.telefone || '—'}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {can('pode_cadastrar') && (
              <Link
                to="/ordens/nova"
                className="inline-flex items-center gap-1.5 rounded bg-[#2563EB] px-3 py-1.5 text-sm font-medium text-white hover:bg-[#1D4ED8]"
              >
                <Plus className="h-4 w-4" strokeWidth={1.75} />
                <span>Nova OS</span>
              </Link>
            )}
          </div>
        </header>

        {/* Conteúdo da Página */}
        <main className="flex-1 p-6 print-clean">{children}</main>
      </div>

      <QuickGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}
