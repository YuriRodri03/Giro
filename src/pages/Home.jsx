// src/pages/Home.jsx
import { useCallback, useContext, useState, useEffect } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import {
  Cloud,
  ArrowRight,
  Package,
  TrendingUp,
  FileText,
  Check,
  Lock,
  CreditCard,
  MessageCircle,
  Mail,
  Globe,
  X,
  ShieldCheck,
} from 'lucide-react';
import { AppContext } from '../utils/AppContext';
import { useGoogleAuth } from '../hooks/useGoogleAuth';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { API_URL, INFINITEPAY_HANDLE } from '../config/api';
import {
  DOCUMENTO_LEGAL,
  EMAIL_SUPORTE,
  INSTAGRAM_URL,
  PRAZO_LIBERACAO_PAGAMENTO,
  RESPONSAVEL_LEGAL,
  VERSAO_TERMOS,
  WHATSAPP_SUPORTE,
} from '../config/legal';
import AlertaFlutuante from '../components/AlertaFlutuante';
import QrCodeImage from '../components/QrCodeImage';

export default function Home() {
  const { tokenGoogle, isAdmin } = useContext(AppContext);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [mostrarTermosLogin, setMostrarTermosLogin] = useState(false);
  const [termosAceitos, setTermosAceitos] = useState(false);

  const [planoEscolhido, setPlanoEscolhido] = useState({ nome: '', valor: '0,00' });
  const [mostrarModalPagamento, setMostrarModalPagamento] = useState(false);
  const [alerta, setAlerta] = useState({ visivel: false, mensagem: '', tipo: 'sucesso' });

  const mostrarAlerta = useCallback((mensagem, tipo = 'sucesso') => {
    setAlerta({ visivel: true, mensagem, tipo });
  }, []);

  const fecharAlerta = useCallback(() => {
    setAlerta((prev) => ({ ...prev, visivel: false }));
  }, []);

  useEscapeKey(mostrarTermosLogin, () => setMostrarTermosLogin(false));
  useEscapeKey(mostrarModalPagamento, () => setMostrarModalPagamento(false));

  const { fazerLogin, autenticando } = useGoogleAuth({
    versaoTermos: VERSAO_TERMOS,
    onAviso: mostrarAlerta,
    onTesteIniciado: () =>
      mostrarAlerta(
        'Parabéns! Seu teste grátis de 30 dias começou agora. Configure sua loja a seguir!',
        'sucesso'
      ),
    onContaBloqueada: () => {
      setPlanoEscolhido({ nome: 'Renovação', valor: '35,00' });
      setMostrarModalPagamento(true);
    },
  });

  // Ping silencioso para acordar o servidor no Render antes do usuário clicar em Login
  useEffect(() => {
    if (tokenGoogle) return;
    fetch(`${API_URL}/api/health`).catch(() => {});
  }, [tokenGoogle]);

  useEffect(() => {
    if (searchParams.get('bloqueado') === '1') {
      setPlanoEscolhido({ nome: 'Renovação', valor: '35,00' });
      setMostrarModalPagamento(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (tokenGoogle && !mostrarModalPagamento && !autenticando) {
      navigate(isAdmin ? '/operacoes' : '/dashboard', { replace: true });
    }
  }, [tokenGoogle, isAdmin, navigate, mostrarModalPagamento, autenticando]);

  const iniciarTesteGratis = () => {
    setMostrarTermosLogin(true);
  };

  const iniciarCompraPlano = (nomePlano, valorPlano) => {
    setPlanoEscolhido({ nome: nomePlano, valor: valorPlano });
    setMostrarModalPagamento(true);
  };

  const linkInfinitePay = `https://pay.infinitepay.io/${INFINITEPAY_HANDLE}/${planoEscolhido.valor}`;
  const whatsappLimpo = WHATSAPP_SUPORTE.replace(/\D/g, '');
  const linkComprovanteWhatsapp = whatsappLimpo
    ? `https://wa.me/${whatsappLimpo}?text=${encodeURIComponent(
        `Olá! Acabei de realizar o pagamento do plano ${planoEscolhido.nome} (R$ ${planoEscolhido.valor}) do GIRO. Meu e-mail Google de acesso é: `
      )}`
    : '';

  return (
    <div className="relative bg-gray-50 overflow-x-clip font-sans min-h-dvh w-full flex flex-col items-center">
      {alerta.visivel && (
        <AlertaFlutuante mensagem={alerta.mensagem} tipo={alerta.tipo} onClose={fecharAlerta} />
      )}

      {/* Fundo suave com radial-gradient puro (sem filter: blur pesado, evitando artefatos pretos de GPU no iOS Safari) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage:
            'radial-gradient(600px circle at 15% 6%, rgba(191, 219, 254, 0.55) 0%, rgba(191, 219, 254, 0) 70%), radial-gradient(520px circle at 88% 24%, rgba(199, 210, 254, 0.42) 0%, rgba(199, 210, 254, 0) 70%), radial-gradient(rgba(203, 213, 225, 0.45) 1px, transparent 1px)',
          backgroundSize: '100% 100%, 100% 100%, 32px 32px',
        }}
      ></div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-12 sm:pt-24 sm:pb-16 z-10 w-full text-center">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-blue-600 border border-blue-500 text-white font-bold text-xs sm:text-sm tracking-wide mb-6 sm:mb-8 shadow-sm animate-fade-in">
          <Cloud className="w-4 h-4" />O seu negócio conectado na Nuvem
        </div>

        <h1 className="text-4xl sm:text-5xl lg:text-7xl font-black text-gray-900 tracking-tight mb-4 sm:mb-6 leading-tight animate-fade-in">
          Gestão{' '}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-600">
            simples e poderosa
          </span>{' '}
          <br className="hidden lg:block" /> para quem não tem tempo a perder.
        </h1>

        <p
          className="mt-4 text-base sm:text-lg lg:text-xl text-gray-600 mb-8 sm:mb-10 max-w-3xl mx-auto animate-fade-in font-medium leading-relaxed"
          style={{ animationDelay: '120ms' }}
        >
          O GIRO é um aplicativo de gestão financeira e controle de estoque criado para pequenos lojistas. Organize suas vendas, despesas e carnês armazenando os dados exclusivamente na sua própria conta do Google Drive — com privacidade e controle total.
        </p>

        <div
          className="flex flex-col sm:flex-row items-center justify-center gap-4 animate-fade-in-down w-full"
          style={{ animationDelay: '300ms' }}
        >
          <button
            type="button"
            onClick={iniciarTesteGratis}
            disabled={autenticando}
            className={`w-full sm:w-auto px-8 py-4 text-white font-extrabold text-base sm:text-lg rounded-xl shadow-xl hover:shadow-2xl transition-all transform hover:-translate-y-1 flex items-center justify-center gap-3 cursor-pointer ${
              autenticando ? 'bg-gray-400 cursor-not-allowed' : 'bg-gray-900 hover:bg-black'
            }`}
          >
            {autenticando ? 'Iniciando...' : 'Começar Meu Teste Grátis (30 dias)'}
            {!autenticando && <ArrowRight className="w-5 h-5" />}
          </button>
        </div>
      </div>

      <div className="relative w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 z-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
          <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 sm:hover:shadow-xl sm:hover:border-blue-100 transition-all duration-300">
            <div className="w-14 h-14 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mb-6">
              <Package className="w-7 h-7" />
            </div>
            <h3 className="text-xl font-extrabold text-gray-900 mb-3">Estoque Sem Erro</h3>
            <p className="text-gray-500 font-medium leading-relaxed">
              Controle de inventário visual com baixa automática no PDV. Saiba exatamente o que repor e acompanhe seu capital imobilizado.
            </p>
          </div>
          <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 sm:hover:shadow-xl sm:hover:border-emerald-100 transition-all duration-300">
            <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mb-6">
              <TrendingUp className="w-7 h-7" />
            </div>
            <h3 className="text-xl font-extrabold text-gray-900 mb-3">Painel Financeiro</h3>
            <p className="text-gray-500 font-medium leading-relaxed">
              Dê adeus às planilhas manuais. Acompanhe entradas, despesas e descubra o seu Lucro Líquido real a cada mês em uma única tela.
            </p>
          </div>
          <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 sm:hover:shadow-xl sm:hover:border-amber-100 transition-all duration-300">
            <div className="w-14 h-14 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center mb-6">
              <FileText className="w-7 h-7" />
            </div>
            <h3 className="text-xl font-extrabold text-gray-900 mb-3">Motor de Fiado</h3>
            <p className="text-gray-500 font-medium leading-relaxed">
              Crie carnês prontos para impressão com QR Code PIX. Controle parcelas atrasadas e cobre clientes pelo WhatsApp com 1 clique.
            </p>
          </div>
        </div>
      </div>

      <div className="relative w-full bg-white mt-12 py-16 sm:py-24 border-t border-gray-100 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl sm:text-4xl font-black text-gray-900 mb-4">
            Escolha a melhor opção para a sua loja.
          </h2>
          <p className="text-gray-500 text-lg mb-12 font-medium max-w-2xl mx-auto">
            Sem taxas escondidas. Cancele a qualquer momento. Suporte humano para te ajudar a crescer.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mx-auto">
            <div className="bg-gray-50 rounded-3xl p-8 border border-gray-200 flex flex-col">
              <h3 className="text-xl font-bold text-gray-900 mb-2">Mensal</h3>
              <p className="text-gray-500 text-sm mb-6 font-medium">
                Ideal para testar sem compromisso de longo prazo.
              </p>
              <div className="mb-6 tabular-nums">
                <span className="text-4xl font-black text-gray-900">R$ 35</span>
                <span className="text-gray-500 font-bold">/mês</span>
              </div>
              <ul className="text-left space-y-4 mb-8 flex-1">
                <li className="flex items-center gap-2.5 text-gray-700 font-medium text-sm">
                  <Check className="w-4 h-4 text-emerald-500 flex-shrink-0" /> Acesso completo ao sistema
                </li>
                <li className="flex items-center gap-2.5 text-gray-700 font-medium text-sm">
                  <Check className="w-4 h-4 text-emerald-500 flex-shrink-0" /> Suporte via WhatsApp
                </li>
                <li className="flex items-center gap-2.5 text-gray-700 font-medium text-sm">
                  <Check className="w-4 h-4 text-emerald-500 flex-shrink-0" /> Gerador de Carnês com PIX
                </li>
              </ul>
              <button
                type="button"
                onClick={() => iniciarCompraPlano('Mensal', '35,00')}
                className="w-full py-3.5 bg-white border-2 border-gray-900 text-gray-900 hover:bg-gray-900 hover:text-white font-bold rounded-xl transition-colors cursor-pointer"
              >
                Assinar Mensal
              </button>
            </div>

            <div className="bg-gray-900 rounded-3xl p-8 border border-gray-900 shadow-2xl flex flex-col relative transform md:-translate-y-4">
              <div className="absolute top-0 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-blue-600 text-white px-4 py-1 rounded-full text-xs font-black uppercase tracking-wider whitespace-nowrap">
                Melhor Custo-Benefício
              </div>
              <h3 className="text-xl font-bold text-white mb-2">Anual</h3>
              <p className="text-gray-400 text-sm mb-6 font-medium">
                A economia máxima para focar em crescer seu negócio.
              </p>
              <div className="mb-2 tabular-nums">
                <span className="text-4xl font-black text-white">R$ 28</span>
                <span className="text-gray-400 font-bold">/mês</span>
              </div>
              <p className="text-[11px] text-gray-400 mb-6 font-bold uppercase tracking-wider tabular-nums">
                Faturado em 1x de R$ 336,00
              </p>
              <ul className="text-left space-y-4 mb-8 flex-1">
                <li className="flex items-center gap-2.5 text-gray-300 font-medium text-sm">
                  <Check className="w-4 h-4 text-blue-400 flex-shrink-0" /> Tudo do plano mensal
                </li>
                <li className="flex items-center gap-2.5 text-gray-300 font-medium text-sm">
                  <Check className="w-4 h-4 text-blue-400 flex-shrink-0" />
                  <span>
                    <strong>Economia de 20% ao ano</strong>
                  </span>
                </li>
                <li className="flex items-center gap-2.5 text-gray-300 font-medium text-sm">
                  <Check className="w-4 h-4 text-blue-400 flex-shrink-0" /> Suporte Prioritário
                </li>
              </ul>
              <button
                type="button"
                onClick={() => iniciarCompraPlano('Anual', '336,00')}
                className="w-full py-3.5 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl transition-colors shadow-lg shadow-blue-600/30 cursor-pointer"
              >
                Assinar Anual Agora
              </button>
            </div>

            <div className="bg-gray-50 rounded-3xl p-8 border border-gray-200 flex flex-col">
              <h3 className="text-xl font-bold text-gray-900 mb-2">Trimestral</h3>
              <p className="text-gray-500 text-sm mb-6 font-medium">
                Equilíbrio perfeito entre economia e previsibilidade.
              </p>
              <div className="mb-2 tabular-nums">
                <span className="text-4xl font-black text-gray-900">R$ 32</span>
                <span className="text-gray-500 font-bold">/mês</span>
              </div>
              <p className="text-[11px] text-gray-500 mb-6 font-bold uppercase tracking-wider tabular-nums">
                Faturado em 1x de R$ 96,00
              </p>
              <ul className="text-left space-y-4 mb-8 flex-1">
                <li className="flex items-center gap-2.5 text-gray-700 font-medium text-sm">
                  <Check className="w-4 h-4 text-emerald-500 flex-shrink-0" /> Acesso completo ao sistema
                </li>
                <li className="flex items-center gap-2.5 text-gray-700 font-medium text-sm">
                  <Check className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                  <span>
                    <strong>Economia de 10%</strong>
                  </span>
                </li>
                <li className="flex items-center gap-2.5 text-gray-700 font-medium text-sm">
                  <Check className="w-4 h-4 text-emerald-500 flex-shrink-0" /> Suporte via WhatsApp
                </li>
              </ul>
              <button
                type="button"
                onClick={() => iniciarCompraPlano('Trimestral', '96,00')}
                className="w-full py-3.5 bg-white border-2 border-gray-900 text-gray-900 hover:bg-gray-900 hover:text-white font-bold rounded-xl transition-colors cursor-pointer"
              >
                Assinar Trimestral
              </button>
            </div>
          </div>

          <p className="mt-10 text-xs sm:text-sm text-gray-500 font-medium max-w-2xl mx-auto leading-relaxed">
            Planos pré-pagos <strong>sem renovação automática surpresa</strong>. Direito de arrependimento garantido em
            até 7 dias corridos (Art. 49 do CDC). O GIRO é um sistema de controle gerencial interno e{' '}
            <strong>não emite notas fiscais (NF-e/NFC-e)</strong>.
          </p>
        </div>
      </div>

      <footer className="w-full bg-gray-900 pt-16 pb-8 border-t border-gray-800 z-10 text-center sm:text-left">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-12 mb-12">
            <div className="lg:col-span-2">
              <span className="text-white text-2xl font-black tracking-tight flex items-center gap-3 justify-center sm:justify-start mb-4">
                <img src="/icon.svg" alt="GIRO" className="w-9 h-9 rounded-xl shadow-sm" />
                GIRO - Sistema de Gestão
              </span>
              <p className="text-gray-400 text-sm font-medium leading-relaxed max-w-xs mx-auto sm:mx-0">
                Ajudando pequenos empreendedores a organizar as contas, reduzir a inadimplência no fiado e profissionalizar a gestão interna da loja de forma simples e rápida.
              </p>
              {(RESPONSAVEL_LEGAL || DOCUMENTO_LEGAL) && (
                <p className="text-gray-500 text-xs font-semibold mt-4">
                  {[RESPONSAVEL_LEGAL, DOCUMENTO_LEGAL].filter(Boolean).join(' • ')}
                </p>
              )}
            </div>

            <div>
              <h4 className="text-white font-bold mb-4 uppercase tracking-wider text-sm">Fale Conosco</h4>
              <ul className="space-y-3">
                {whatsappLimpo && (
                  <li>
                    <a
                      href={`https://wa.me/${whatsappLimpo}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-gray-400 hover:text-blue-400 transition-colors text-sm font-medium flex items-center justify-center sm:justify-start gap-2"
                    >
                      <MessageCircle className="w-4 h-4" /> WhatsApp Suporte
                    </a>
                  </li>
                )}
                {EMAIL_SUPORTE && (
                  <li>
                    <a
                      href={`mailto:${EMAIL_SUPORTE}`}
                      className="text-gray-400 hover:text-blue-400 transition-colors text-sm font-medium flex items-center justify-center sm:justify-start gap-2"
                    >
                      <Mail className="w-4 h-4" /> {EMAIL_SUPORTE}
                    </a>
                  </li>
                )}
                {INSTAGRAM_URL && (
                  <li>
                    <a
                      href={INSTAGRAM_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-gray-400 hover:text-blue-400 transition-colors text-sm font-medium flex items-center justify-center sm:justify-start gap-2"
                    >
                      <Globe className="w-4 h-4" /> Instagram Oficial
                    </a>
                  </li>
                )}
                {!whatsappLimpo && !EMAIL_SUPORTE && !INSTAGRAM_URL && (
                  <li className="text-gray-400 text-sm font-medium">
                    Atendimento humano via canais oficiais GIRO.
                  </li>
                )}
              </ul>
            </div>

            <div>
              <h4 className="text-white font-bold mb-4 uppercase tracking-wider text-sm">Transparência</h4>
              <ul className="space-y-3">
                <li>
                  <Link to="/termos" className="text-gray-400 hover:text-white transition-colors text-sm font-medium">
                    Termos de Serviço
                  </Link>
                </li>
                <li>
                  <Link to="/privacidade" className="text-gray-400 hover:text-white transition-colors text-sm font-medium">
                    Políticas de Privacidade
                  </Link>
                </li>
              </ul>
            </div>
          </div>
          <div className="border-t border-gray-800 pt-8 flex flex-col md:flex-row justify-between items-center gap-4">
            <p className="text-gray-500 text-xs font-bold">
              © {new Date().getFullYear()} GIRO — Sistema de Gestão Interna. Todos os direitos reservados.
            </p>
            <p className="text-gray-500 text-xs font-bold flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-blue-500" />
              Integrado com segurança ao Google Drive
            </p>
          </div>
        </div>
      </footer>

      {/* MODAL 1: ACEITE DOS TERMOS */}
      {mostrarTermosLogin && (
        <div
          className="fixed inset-0 bg-gray-900/80 backdrop-blur-sm flex items-center justify-center z-[60] p-4 pt-safe pb-safe"
          onClick={() => setMostrarTermosLogin(false)}
        >
          <div
            className="bg-white w-full max-w-lg rounded-3xl shadow-2xl flex flex-col max-h-[88dvh] overflow-hidden animate-fade-in-down border border-gray-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 sm:p-8 border-b border-gray-100 bg-white flex items-start justify-between gap-4">
              <div>
                <h2 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">Login e Privacidade</h2>
                <p className="text-gray-500 text-sm sm:text-base font-medium mt-1">
                  Como este sistema gerencia os dados da sua loja.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMostrarTermosLogin(false)}
                aria-label="Fechar"
                className="text-gray-400 hover:text-gray-600 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 sm:p-8 overflow-y-auto bg-gray-50/50 flex-1 space-y-5 text-sm sm:text-base text-gray-600 font-medium">
              <div className="flex gap-4 items-start">
                <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 flex-shrink-0 mt-1">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-extrabold text-gray-900 text-base mb-1">Seus dados são 100% seus</h4>
                  <p>
                    As informações de vendas, clientes e estoque são gravadas{' '}
                    <strong>exclusivamente na sua própria conta do Google Drive</strong>, em formato de planilha. Ao prosseguir, você concorda com nossos{' '}
                    <Link to="/termos" target="_blank" className="text-blue-600 hover:underline font-bold">
                      Termos de Serviço
                    </Link>{' '}
                    e{' '}
                    <Link to="/privacidade" target="_blank" className="text-blue-600 hover:underline font-bold">
                      Políticas de Privacidade
                    </Link>
                    .
                  </p>
                </div>
              </div>
            </div>

            <div className="p-6 sm:p-8 bg-white border-t border-gray-100">
              <label className="flex items-start gap-3 cursor-pointer group mb-6">
                <div className="relative flex items-start pt-0.5">
                  <input
                    type="checkbox"
                    className="w-5 h-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                    checked={termosAceitos}
                    onChange={(e) => setTermosAceitos(e.target.checked)}
                  />
                </div>
                <span className="text-sm font-bold text-gray-700 select-none group-hover:text-gray-900 transition-colors leading-snug">
                  Estou ciente de que meus dados serão armazenados na minha conta e compreendo as permissões.
                </span>
              </label>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 sm:gap-4">
                <button
                  type="button"
                  onClick={() => setMostrarTermosLogin(false)}
                  className="w-full sm:w-auto px-6 py-3.5 text-gray-500 font-bold text-sm hover:bg-gray-100 rounded-xl transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMostrarTermosLogin(false);
                    fazerLogin();
                  }}
                  disabled={!termosAceitos}
                  className={`w-full sm:w-auto px-8 py-3.5 font-bold text-sm rounded-xl transition-all flex items-center justify-center gap-2 ${
                    termosAceitos
                      ? 'bg-gray-900 hover:bg-black text-white shadow-md hover:-translate-y-0.5 cursor-pointer'
                      : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                  }`}
                >
                  Continuar com o Google
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: TELA DE PAGAMENTO */}
      {mostrarModalPagamento && (
        <div
          className="fixed inset-0 bg-gray-900/90 backdrop-blur-md flex items-center justify-center z-[60] p-4 pt-safe pb-safe"
          onClick={() => setMostrarModalPagamento(false)}
        >
          <div
            className="bg-white w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-3xl shadow-2xl flex flex-col animate-fade-in-down border border-gray-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 text-center bg-gray-900 relative">
              <button
                type="button"
                onClick={() => setMostrarModalPagamento(false)}
                aria-label="Fechar modal de pagamento"
                className="absolute top-4 right-4 text-gray-400 hover:text-white cursor-pointer"
              >
                <X className="w-6 h-6" />
              </button>
              <h2 className="text-2xl font-black text-white">Finalizar Assinatura</h2>
              <p className="text-gray-400 text-sm font-medium mt-1">Plano {planoEscolhido.nome}</p>
            </div>

            <div className="p-8 flex flex-col items-center">
              <div className="text-center mb-6">
                <span className="text-sm font-bold text-gray-500 uppercase tracking-widest block mb-1">
                  Total a pagar
                </span>
                <span className="text-5xl font-black text-gray-900 tabular-nums">R$ {planoEscolhido.valor}</span>
              </div>

              <div className="bg-gray-50 p-4 rounded-2xl border-2 border-dashed border-gray-200 mb-6 flex flex-col items-center justify-center relative group">
                <QrCodeImage
                  value={linkInfinitePay}
                  size={200}
                  alt="QR Code InfinitePay"
                  className="w-48 h-48 rounded-lg shadow-sm"
                />
                <p className="text-xs font-bold text-gray-400 mt-4 uppercase tracking-widest">
                  Escaneie para pagar
                </p>
              </div>

              <div className="bg-blue-50 border border-blue-100 rounded-xl p-3.5 mb-5 w-full text-left text-xs text-blue-900 space-y-1">
                <p className="font-bold">Como funciona a liberação:</p>
                <p>
                  Após o pagamento, envie o comprovante informando o <strong>e-mail da sua conta Google</strong>. A
                  liberação acontece em <strong>{PRAZO_LIBERACAO_PAGAMENTO}</strong>.
                </p>
                <p className="text-blue-700 font-semibold">
                  Pré-pago sem renovação automática · Garantia de 7 dias (Art. 49 do CDC).
                </p>
              </div>

              <div className="w-full space-y-3">
                <a
                  href={linkInfinitePay}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-4 text-white bg-[#00D77D] hover:bg-[#00c270] font-black text-base rounded-xl transition-all shadow-lg flex items-center justify-center gap-2"
                >
                  <CreditCard className="w-5 h-5" /> Pagar no Cartão / Pix
                </a>

                {linkComprovanteWhatsapp && (
                  <a
                    href={linkComprovanteWhatsapp}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-3.5 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 font-bold text-sm rounded-xl transition-all flex items-center justify-center gap-2"
                  >
                    <MessageCircle className="w-4 h-4" /> Enviar comprovante no WhatsApp
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setMostrarModalPagamento(false);
                    mostrarAlerta(
                      `Recebemos seu aviso! Após a confirmação do comprovante, liberaremos seu acesso em ${PRAZO_LIBERACAO_PAGAMENTO}.`,
                      'sucesso'
                    );
                  }}
                  className="w-full py-3.5 bg-gray-100 text-gray-600 hover:bg-gray-200 font-bold text-sm rounded-xl transition-all cursor-pointer"
                >
                  Já realizei o pagamento
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TELA DE CARREGAMENTO */}
      {autenticando && (
        <div className="fixed inset-0 bg-gray-900/95 backdrop-blur-md flex flex-col items-center justify-center z-[9999] transition-opacity duration-300">
          <div className="relative flex items-center justify-center mb-8 w-24 h-24">
            <div className="absolute inset-0 border-4 border-gray-800 rounded-full"></div>
            <div className="absolute inset-0 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
            <img src="/icon.svg" alt="GIRO" className="w-12 h-12 rounded-xl z-10 shadow-md" />
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-white mb-3 tracking-tight animate-pulse">
            Construindo seu ambiente...
          </h2>
          <p className="text-gray-400 font-medium text-sm sm:text-base text-center max-w-sm px-4">
            Autenticando e sincronizando seu banco de dados seguro com o Google Drive.
          </p>
        </div>
      )}
    </div>
  );
}