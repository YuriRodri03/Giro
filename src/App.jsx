import { lazy, Suspense, useContext } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider } from './utils/AppProvider';
import { AppContext } from './utils/AppContext';

import Navbar from './components/Navbar';
import Home from './pages/Home';

// Code-splitting para páginas internas e legais (evita carregar recharts/qrcode na Home)
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Estoque = lazy(() => import('./pages/Estoque'));
const Vendas = lazy(() => import('./pages/Vendas'));
const Clientes = lazy(() => import('./pages/Clientes'));
const Despesas = lazy(() => import('./pages/Despesas'));
const Cobrancas = lazy(() => import('./pages/Cobrancas'));
const Operacoes = lazy(() => import('./pages/Operacoes'));
const Privacidade = lazy(() => import('./pages/Privacidade'));
const Termos = lazy(() => import('./pages/Termos'));

const CarregandoPagina = () => (
  <div className="flex-1 flex items-center justify-center py-20">
    <div className="flex flex-col items-center gap-3">
      <div className="w-10 h-10 border-4 border-gray-200 border-t-blue-600 rounded-full animate-spin"></div>
      <p className="text-sm font-bold text-gray-400">Carregando...</p>
    </div>
  </div>
);

const RotaAutenticada = ({ children }) => {
  const { tokenGoogle } = useContext(AppContext);
  if (!tokenGoogle) {
    return <Navigate to="/" replace />;
  }
  return children;
};

const RotaProtegidaAdmin = ({ children }) => {
  const { tokenGoogle, isAdmin } = useContext(AppContext);
  if (!tokenGoogle) {
    return <Navigate to="/" replace />;
  }
  if (!isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
};

function AppRoutes() {
  const { tokenGoogle, isAdmin } = useContext(AppContext);
  const temBottomNav = Boolean(tokenGoogle && !isAdmin);

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans text-gray-900 overflow-x-hidden w-full max-w-full">
      <Navbar />

      <main
        className={`flex-1 w-full max-w-full flex flex-col relative ${
          temBottomNav ? 'pb-20 lg:pb-0 print:pb-0' : ''
        }`}
      >
        <Suspense fallback={<CarregandoPagina />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/privacidade" element={<Privacidade />} />
            <Route path="/termos" element={<Termos />} />

            <Route
              path="/dashboard"
              element={
                <RotaAutenticada>
                  <Dashboard />
                </RotaAutenticada>
              }
            />
            <Route
              path="/estoque"
              element={
                <RotaAutenticada>
                  <Estoque />
                </RotaAutenticada>
              }
            />
            <Route
              path="/vendas"
              element={
                <RotaAutenticada>
                  <Vendas />
                </RotaAutenticada>
              }
            />
            <Route
              path="/clientes"
              element={
                <RotaAutenticada>
                  <Clientes />
                </RotaAutenticada>
              }
            />
            <Route
              path="/despesas"
              element={
                <RotaAutenticada>
                  <Despesas />
                </RotaAutenticada>
              }
            />
            <Route
              path="/cobrancas"
              element={
                <RotaAutenticada>
                  <Cobrancas />
                </RotaAutenticada>
              }
            />

            <Route
              path="/operacoes"
              element={
                <RotaProtegidaAdmin>
                  <Operacoes />
                </RotaProtegidaAdmin>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>
    </div>
  );
}

function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AppProvider>
  );
}

export default App;