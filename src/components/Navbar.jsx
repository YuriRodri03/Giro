// src/components/Navbar.jsx
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useCallback, useContext, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Receipt,
  Users,
  BellRing,
  Settings,
  RefreshCw,
  LogOut,
  Menu,
  X,
  Loader2,
  Rocket,
  AlertCircle,
} from 'lucide-react';

import { AppContext } from '../utils/AppContext';
import { criarPlanilhaBase } from '../services/googleSheets';
import { useGoogleAuth } from '../hooks/useGoogleAuth';
import { converterDataBRParaTimestamp } from '../utils/formatters';
import { calcularVencimentos, parseStatusParcelas, vendaEstaQuitada } from '../utils/financeiro';
import AlertaFlutuante from './AlertaFlutuante';

export default function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();

  const {
    tokenGoogle,
    idPlanilha,
    setIdPlanilha,
    nomeLoja,
    setNomeLoja,
    isAdmin,
    carregandoDados,
    erroSincronizacao,
    sessaoExpirada,
    setSessaoExpirada,
    planilhaVerificada,
    recarregarDados,
    limparSessao,
    vendas,
  } = useContext(AppContext);

  const [inputNomeLoja, setInputNomeLoja] = useState('');
  const [criandoPlanilha, setCriandoPlanilha] = useState(false);
  const [menuMobileAberto, setMenuMobileAberto] = useState(false);
  const [alerta, setAlerta] = useState({ visivel: false, mensagem: '', tipo: 'sucesso' });

  const mostrarAlerta = useCallback((mensagem, tipo = 'sucesso') => {
    setAlerta({ visivel: true, mensagem, tipo });
  }, []);

  const fecharAlerta = useCallback(() => {
    setAlerta((prev) => ({ ...prev, visivel: false }));
  }, []);

  const { fazerLogin, autenticando } = useGoogleAuth({
    onAviso: mostrarAlerta,
    onTesteIniciado: () =>
      mostrarAlerta(
        'Parabéns! Seu teste grátis de 30 dias começou agora. Configure sua loja para começar!',
        'sucesso'
      ),
  });

  // Conta clientes com parcelas atrasadas ou vencendo hoje para o badge da Navbar
  const cobrancasCriticasCount = useMemo(() => {
    if (!tokenGoogle || isAdmin || vendas.length === 0) return 0;
    const hojeTempo = new Date().setHours(0, 0, 0, 0);
    const clientesComPendencia = new Set();

    vendas.forEach((v) => {
      if (v.formaPagamento === 'Crediário' && !vendaEstaQuitada(v)) {
        const numParcelas = Number(v.parcelasCartao) || 1;
        const statusArr = parseStatusParcelas(v.statusPago, numParcelas);
        const vencimentos = calcularVencimentos(v.dataPrimeiraParcela, numParcelas);

        for (let i = 0; i < vencimentos.length; i++) {
          if (statusArr[i] === 'NÃO') {
            const ts = converterDataBRParaTimestamp(vencimentos[i]);
            if (ts > 0 && ts <= hojeTempo) {
              clientesComPendencia.add(String(v.clienteId || v.id));
              break;
            }
          }
        }
      }
    });

    return clientesComPendencia.size;
  }, [tokenGoogle, isAdmin, vendas]);

  const handleLogout = () => {
    limparSessao(false);
    setMenuMobileAberto(false);
    navigate('/');
  };

  const handleCriarLoja = async (e) => {
    e.preventDefault();
    const nomeLimpo = inputNomeLoja.trim();
    if (!nomeLimpo) return;

    setCriandoPlanilha(true);
    const novoId = await criarPlanilhaBase(tokenGoogle, nomeLimpo);

    if (novoId) {
      setIdPlanilha(novoId);
      localStorage.setItem('idPlanilha', novoId);
      setNomeLoja(nomeLimpo);
      localStorage.setItem('nomeLoja', nomeLimpo);
      setInputNomeLoja('');
      mostrarAlerta('Banco de Dados criado com sucesso no seu Google Drive!', 'sucesso');
    } else {
      mostrarAlerta(
        'Não foi possível criar a planilha no Google Drive. Verifique as permissões e faça login novamente.',
        'erro'
      );
      handleLogout();
    }
    setCriandoPlanilha(false);
  };

  const handleSincronizarManual = async () => {
    await recarregarDados();
    mostrarAlerta('Dados sincronizados com o Google Drive!', 'sucesso');
  };

  const itensNavegacao = useMemo(() => {
    if (isAdmin) {
      return [{ to: '/operacoes', label: 'Operações', Icone: Settings }];
    }
    return [
      { to: '/dashboard', label: 'Dashboard', Icone: LayoutDashboard },
      { to: '/estoque', label: 'Estoque', Icone: Package },
      { to: '/vendas', label: 'Vendas', Icone: ShoppingCart },
      { to: '/despesas', label: 'Despesas', Icone: Receipt },
      { to: '/clientes', label: 'Clientes', Icone: Users },
      { to: '/cobrancas', label: 'Cobranças', Icone: BellRing, badge: cobrancasCriticasCount },
    ];
  }, [isAdmin, cobrancasCriticasCount]);

  const itensBottomNav = useMemo(
    () => [
      { to: '/dashboard', label: 'Painel', Icone: LayoutDashboard },
      { to: '/vendas', label: 'Vendas', Icone: ShoppingCart },
      { to: '/estoque', label: 'Estoque', Icone: Package },
      { to: '/clientes', label: 'Clientes', Icone: Users },
      { to: '/cobrancas', label: 'Cobranças', Icone: BellRing, badge: cobrancasCriticasCount },
    ],
    [cobrancasCriticasCount]
  );

  const classesLinkAtivo = (caminho) => {
    const baseClasses =
      'px-3 xl:px-3.5 py-2 rounded-xl text-sm font-bold transition-all duration-200 ease-in-out whitespace-nowrap flex items-center gap-2';
    return location.pathname === caminho
      ? `${baseClasses} bg-blue-600 text-white shadow-md shadow-blue-500/20`
      : `${baseClasses} text-gray-300 hover:bg-gray-800 hover:text-white`;
  };

  const classesLinkMobileAtivo = (caminho) => {
    const baseClasses = 'flex items-center justify-between px-4 py-3 rounded-xl text-base font-bold transition-colors';
    return location.pathname === caminho
      ? `${baseClasses} bg-blue-600 text-white shadow-md`
      : `${baseClasses} text-gray-300 hover:bg-gray-800 hover:text-white`;
  };

  const fecharMenuMobile = () => setMenuMobileAberto(false);

  const mostrarModalConfiguracao =
    tokenGoogle &&
    !idPlanilha &&
    planilhaVerificada &&
    !erroSincronizacao &&
    !autenticando &&
    !carregandoDados &&
    !isAdmin;

  return (
    <>
      {alerta.visivel && (
        <AlertaFlutuante mensagem={alerta.mensagem} tipo={alerta.tipo} onClose={fecharAlerta} />
      )}

      {sessaoExpirada && (
        <AlertaFlutuante
          mensagem="Sua sessão do Google expirou. Clique em Entrar para continuar."
          tipo="aviso"
          tempo={6000}
          onClose={() => setSessaoExpirada(false)}
        />
      )}

      <nav className="bg-gray-900/95 backdrop-blur-md border-b border-gray-800/60 shadow-sm fixed top-0 left-0 z-50 w-full pt-safe transition-all print:hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 sm:h-20">
            <div className="flex-shrink-0 flex items-center">
              <Link
                to={tokenGoogle ? (isAdmin ? '/operacoes' : '/dashboard') : '/'}
                className="text-white text-lg sm:text-xl font-extrabold tracking-tight flex items-center gap-2.5 sm:gap-3 truncate max-w-[220px] sm:max-w-none"
              >
                <img
                  src="/icon.svg"
                  alt="GIRO"
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl shadow-md flex-shrink-0"
                />
                <span className="truncate">
                  {!tokenGoogle
                    ? 'GIRO'
                    : autenticando || carregandoDados
                      ? 'Sincronizando...'
                      : isAdmin
                        ? 'GIRO Admin'
                        : nomeLoja || 'Minha Loja'}
                </span>
              </Link>
            </div>

            {/* MENU DESKTOP */}
            <div className="hidden lg:block">
              <div className="flex items-center space-x-1 xl:space-x-1.5">
                {tokenGoogle ? (
                  <>
                    {itensNavegacao.map((item) => {
                      const Icone = item.Icone;
                      return (
                        <Link key={item.to} to={item.to} className={classesLinkAtivo(item.to)}>
                          <Icone className="w-4 h-4 flex-shrink-0" />
                          <span>{item.label}</span>
                          {item.badge > 0 && (
                            <span className="ml-0.5 px-1.5 py-0.5 text-[10px] font-black leading-none rounded-full bg-red-500 text-white tabular-nums">
                              {item.badge > 99 ? '99+' : item.badge}
                            </span>
                          )}
                        </Link>
                      );
                    })}

                    <div className="flex items-center space-x-2 ml-2 xl:ml-3 pl-3 xl:pl-5 border-l border-gray-800 h-8">
                      {!isAdmin && (
                        <button
                          type="button"
                          onClick={handleSincronizarManual}
                          disabled={carregandoDados}
                          title="Sincronizar dados do Google Drive"
                          className="px-3 py-1.5 bg-gray-800/70 hover:bg-gray-800 text-emerald-400 border border-gray-700/60 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${carregandoDados ? 'animate-spin' : ''}`} />
                          <span className="hidden xl:inline">
                            {carregandoDados ? 'Atualizando...' : 'Sincronizar'}
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="px-3 py-2 text-gray-400 hover:text-red-400 hover:bg-red-500/10 text-sm font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Sair</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={autenticando}
                    onClick={() => fazerLogin()}
                    className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-bold rounded-xl shadow-lg shadow-blue-600/30 transition-all hover:-translate-y-0.5 cursor-pointer"
                  >
                    {autenticando ? 'Entrando...' : 'Entrar com Google'}
                  </button>
                )}
              </div>
            </div>

            {/* BOTÃO MENU MOBILE */}
            <div className="lg:hidden flex items-center gap-2">
              {tokenGoogle && !isAdmin && (
                <button
                  type="button"
                  onClick={handleSincronizarManual}
                  disabled={carregandoDados}
                  aria-label="Sincronizar Drive"
                  className="p-2 rounded-xl text-emerald-400 bg-gray-800/80 hover:bg-gray-800 transition-colors disabled:opacity-50"
                >
                  <RefreshCw className={`w-5 h-5 ${carregandoDados ? 'animate-spin' : ''}`} />
                </button>
              )}
              {tokenGoogle ? (
                <button
                  type="button"
                  onClick={() => setMenuMobileAberto(!menuMobileAberto)}
                  aria-label={menuMobileAberto ? 'Fechar menu' : 'Abrir menu'}
                  className="inline-flex items-center justify-center p-2 rounded-xl text-gray-300 hover:text-white hover:bg-gray-800 transition-colors focus:outline-none"
                >
                  {menuMobileAberto ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={autenticando}
                  onClick={() => fazerLogin()}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-bold rounded-xl shadow-sm transition-all"
                >
                  {autenticando ? '...' : 'Entrar'}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* DRAWER MOBILE */}
        {menuMobileAberto && tokenGoogle && (
          <div className="lg:hidden bg-gray-900/98 backdrop-blur-xl border-t border-gray-800 absolute w-full shadow-2xl rounded-b-3xl animate-fade-in-down max-h-[80dvh] overflow-y-auto">
            <div className="px-4 pt-4 pb-5 space-y-1.5">
              {itensNavegacao.map((item) => {
                const Icone = item.Icone;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={fecharMenuMobile}
                    className={classesLinkMobileAtivo(item.to)}
                  >
                    <span className="flex items-center gap-3">
                      <Icone className="w-5 h-5" />
                      {item.label}
                    </span>
                    {item.badge > 0 && (
                      <span className="px-2 py-0.5 text-xs font-black rounded-full bg-red-500 text-white tabular-nums">
                        {item.badge > 99 ? '99+' : item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
            <div className="p-4 border-t border-gray-800 bg-gray-900 rounded-b-3xl">
              <button
                type="button"
                onClick={handleLogout}
                className="px-4 py-3 bg-red-500/10 hover:bg-red-500/20 text-red-400 text-sm font-bold rounded-xl transition-colors w-full flex items-center justify-center gap-2 border border-red-500/20"
              >
                <LogOut className="w-4 h-4" />
                Desconectar do Sistema
              </button>
            </div>
          </div>
        )}
      </nav>

      {/* ESPAÇADOR DA NAVBAR FIXA (inclui safe-area-inset-top no iPhone) */}
      <div className="h-navbar-safe w-full opacity-0 pointer-events-none print:hidden"></div>

      {/* BARRA INFERIOR FIXA NO MOBILE (PWA) PARA LOJISTAS */}
      {tokenGoogle && !isAdmin && (
        <nav
          aria-label="Navegação rápida mobile"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-gray-200 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] pb-safe print:hidden"
        >
          <div className="grid grid-cols-5 h-16 max-w-lg mx-auto">
            {itensBottomNav.map((item) => {
              const Icone = item.Icone;
              const ativo = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`relative flex flex-col items-center justify-center gap-1 transition-colors ${
                    ativo ? 'text-blue-600' : 'text-gray-400 hover:text-gray-700'
                  }`}
                >
                  {ativo && <span className="absolute top-0 left-3 right-3 h-0.5 bg-blue-600 rounded-b-full"></span>}
                  <div className="relative">
                    <Icone className="w-5 h-5" strokeWidth={ativo ? 2.5 : 2} />
                    {item.badge > 0 && (
                      <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 flex items-center justify-center text-[9px] font-black rounded-full bg-red-500 text-white tabular-nums">
                        {item.badge > 9 ? '9+' : item.badge}
                      </span>
                    )}
                  </div>
                  <span className={`text-[10px] leading-none ${ativo ? 'font-extrabold' : 'font-semibold'}`}>
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}

      {erroSincronizacao && tokenGoogle && (
        <div className="bg-red-50 border-b border-red-200 px-4 py-3 text-center text-sm font-bold text-red-700 flex flex-wrap items-center justify-center gap-3 print:hidden">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            {erroSincronizacao}
          </span>
          <button
            type="button"
            onClick={recarregarDados}
            className="px-3 py-1 bg-red-600 text-white rounded-lg text-xs hover:bg-red-700 transition-colors cursor-pointer"
          >
            Tentar novamente
          </button>
        </div>
      )}

      {mostrarModalConfiguracao && (
        <div className="fixed inset-0 bg-gray-900/80 backdrop-blur-sm flex items-center justify-center z-[60] p-4 pt-safe pb-safe">
          <div className="bg-white p-6 sm:p-10 rounded-3xl shadow-2xl max-w-md w-full max-h-[88dvh] overflow-y-auto border border-gray-100 animate-fade-in-down">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-5">
              <Rocket className="w-6 h-6" />
            </div>
            <h2 className="text-3xl font-black mb-3 text-gray-900 tracking-tight">Bem-vindo(a)!</h2>
            <p className="text-gray-500 mb-8 text-base leading-relaxed font-medium">
              Não encontramos um banco de dados ativo. Vamos criar a planilha segura da sua loja no seu Google Drive. Qual o nome do estabelecimento?
            </p>

            <form onSubmit={handleCriarLoja}>
              <div className="mb-8">
                <label className="block text-gray-700 font-extrabold mb-3 text-xs uppercase tracking-widest">
                  Nome do Estabelecimento
                </label>
                <input
                  type="text"
                  required
                  value={inputNomeLoja}
                  onChange={(e) => setInputNomeLoja(e.target.value)}
                  placeholder="Ex: Minha Loja Variedades"
                  className="w-full px-5 py-4 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-4 focus:ring-blue-100 focus:border-blue-500 focus:bg-white transition-all font-bold text-gray-900 text-lg shadow-inner"
                />
              </div>
              <button
                type="submit"
                disabled={criandoPlanilha}
                className={`w-full py-4 px-6 text-white text-base font-bold rounded-xl shadow-lg transition-all flex justify-center items-center gap-2 cursor-pointer ${
                  criandoPlanilha
                    ? 'bg-gray-400 cursor-not-allowed'
                    : 'bg-blue-600 hover:bg-blue-700 hover:-translate-y-0.5'
                }`}
              >
                {criandoPlanilha ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Estruturando Banco...
                  </>
                ) : (
                  <>
                    <Rocket className="w-5 h-5" />
                    Criar ERP na Nuvem
                  </>
                )}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-gray-100 text-center">
              <button
                type="button"
                onClick={handleLogout}
                className="text-sm font-bold text-gray-400 hover:text-red-500 transition-colors cursor-pointer"
              >
                Sair / Trocar de conta Google
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}