import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { ToastProvider } from './hooks/useToast';
import { AppShell } from './layouts/AppShell';
import { PageSkeleton } from './components/Skeleton';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { OrdensPage } from './pages/OrdensPage';
import { NovaOrdemPage } from './pages/NovaOrdemPage';
import { OrdemDetalhePage } from './pages/OrdemDetalhePage';
import { EstoquePage } from './pages/EstoquePage';
import { FinanceiroPage } from './pages/FinanceiroPage';
import { CadastrosPage } from './pages/CadastrosPage';
import { CadastroDetalhePage } from './pages/CadastroDetalhePage';
import { ConfiguracoesPage } from './pages/ConfiguracoesPage';
import type { UserPermissions } from './types';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

function ProtectedRoute({
  children,
  perm,
}: {
  children: ReactNode;
  perm?: keyof UserPermissions;
}) {
  const { user, isLoading, can } = useAuth();

  if (isLoading) {
    return (
      <div className="p-8">
        <PageSkeleton />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/entrar" replace />;
  }

  if (perm && !can(perm)) {
    return <Navigate to="/" replace />;
  }

  return <AppShell>{children}</AppShell>;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ToastProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/entrar" element={<LoginPage />} />
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/ordens"
                element={
                  <ProtectedRoute>
                    <OrdensPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/ordens/nova"
                element={
                  <ProtectedRoute perm="pode_cadastrar">
                    <NovaOrdemPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/ordens/:id"
                element={
                  <ProtectedRoute>
                    <OrdemDetalhePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/estoque"
                element={
                  <ProtectedRoute perm="pode_estoque">
                    <EstoquePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/financeiro"
                element={
                  <ProtectedRoute perm="pode_financeiro">
                    <FinanceiroPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/cadastros/:modulo"
                element={
                  <ProtectedRoute perm="pode_cadastrar">
                    <CadastrosPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/cadastros/:modulo/:id"
                element={
                  <ProtectedRoute perm="pode_cadastrar">
                    <CadastroDetalhePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/configuracoes"
                element={
                  <ProtectedRoute perm="pode_configurar">
                    <ConfiguracoesPage />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
