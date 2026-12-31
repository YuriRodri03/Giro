import { useState, useContext, useMemo } from 'react';
import {
  Search,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  MessageCircle,
} from 'lucide-react';
import { AppContext } from '../utils/AppContext';
import { SkeletonLista } from '../components/SkeletonLoader';
import {
  limparNumero,
  formatarMoeda,
  converterDataBRParaTimestamp,
  formatarTelefoneExibicao,
} from '../utils/formatters';
import { parseStatusParcelas, calcularVencimentos, vendaEstaQuitada } from '../utils/financeiro';

export default function Cobrancas() {
  const { vendas, clientes, nomeLoja, carregandoDados } = useContext(AppContext);
  const [termoBusca, setTermoBusca] = useState('');
  const [clienteExpandido, setClienteExpandido] = useState(null);

  const { totalAtrasado, totalHoje, totalGeralAReceber, listaDevedores } = useMemo(() => {
    let atrasado = 0;
    let hojeValor = 0;
    let futuro = 0;

    const devedoresMap = {};
    const hojeTempo = new Date().setHours(0, 0, 0, 0);

    vendas.forEach((v) => {
      if (v.formaPagamento === 'Crediário' && !vendaEstaQuitada(v)) {
        const numParcelas = Number(v.parcelasCartao) || 1;
        const arrayStatus = parseStatusParcelas(v.statusPago, numParcelas);
        const valorParcela = (limparNumero(v.total) - limparNumero(v.valorEntrada)) / numParcelas;
        const vencimentos = calcularVencimentos(v.dataPrimeiraParcela, numParcelas);

        const cli = clientes.find((c) => String(c.id) === String(v.clienteId)) || {
          id: v.clienteId || 'REMOVIDO',
          nome: 'Cliente Removido',
          telefone: '',
        };

        const chaveCliente = String(cli.id);
        if (!devedoresMap[chaveCliente]) {
          devedoresMap[chaveCliente] = {
            cliente: cli,
            totalDevidoCritico: 0,
            parcelasCriticas: [],
          };
        }

        vencimentos.forEach((dataVenc, idx) => {
          if (arrayStatus[idx] === 'NÃO') {
            const tempoVenc = converterDataBRParaTimestamp(dataVenc);
            let statusTempo = 'FUTURO';

            if (tempoVenc > 0 && tempoVenc < hojeTempo) {
              statusTempo = 'ATRASADO';
              atrasado += valorParcela;
            } else if (tempoVenc === hojeTempo) {
              statusTempo = 'HOJE';
              hojeValor += valorParcela;
            } else {
              futuro += valorParcela;
            }

            if (statusTempo === 'ATRASADO' || statusTempo === 'HOJE') {
              devedoresMap[chaveCliente].totalDevidoCritico += valorParcela;
              devedoresMap[chaveCliente].parcelasCriticas.push({
                vendaId: v.id,
                produto: v.produto,
                numParcela: idx + 1,
                totalParcelas: numParcelas,
                valor: valorParcela,
                dataVenc,
                tempoVenc,
                statusTempo,
              });
            }
          }
        });
      }
    });

    const busca = termoBusca.trim().toLowerCase();
    const lista = Object.values(devedoresMap)
      .filter((d) => d.totalDevidoCritico > 0)
      .filter((d) => String(d.cliente.nome || '').toLowerCase().includes(busca))
      .sort((a, b) => b.totalDevidoCritico - a.totalDevidoCritico);

    lista.forEach((d) => {
      d.parcelasCriticas.sort((a, b) => a.tempoVenc - b.tempoVenc);
    });

    return {
      totalAtrasado: atrasado,
      totalHoje: hojeValor,
      totalGeralAReceber: atrasado + hojeValor + futuro,
      listaDevedores: lista,
    };
  }, [vendas, clientes, termoBusca]);

  const gerarLinkWhatsApp = (telefone, parcela) => {
    const numeroLimpo = String(telefone || '').replace(/\D/g, '');
    if (!numeroLimpo) return null;

    const numeroComDDI = numeroLimpo.startsWith('55') && numeroLimpo.length >= 12 ? numeroLimpo : `55${numeroLimpo}`;
    const valorFormatado = formatarMoeda(parcela.valor);

    let saudacao = '';
    if (parcela.statusTempo === 'ATRASADO') {
      saudacao = `Olá! Passando para lembrar da parcela pendente de ${valorFormatado} referente à compra de "${parcela.produto}". O vencimento foi em ${parcela.dataVenc}.`;
    } else if (parcela.statusTempo === 'HOJE') {
      saudacao = `Olá! Tudo bem? Passando para lembrar que sua parcela de ${valorFormatado} ("${parcela.produto}") vence hoje (${parcela.dataVenc}).`;
    }

    const mensagemFinal = `${saudacao} Qualquer dúvida, estamos à disposição aqui na ${nomeLoja}!`;
    return `https://wa.me/${numeroComDDI}?text=${encodeURIComponent(mensagemFinal)}`;
  };

  const toggleCliente = (id) => setClienteExpandido(clienteExpandido === id ? null : id);
  const mostrarSkeleton = carregandoDados && vendas.length === 0;

  return (
    <div className="font-sans relative max-w-7xl mx-auto space-y-6 sm:space-y-8 p-4 sm:p-6 lg:p-8 w-full">
      {/* HEADER */}
      <div className="bg-white p-5 sm:p-8 rounded-2xl shadow-sm border border-gray-100 flex flex-col md:flex-row justify-between md:items-center gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">Central de Cobranças</h2>
          <p className="text-sm sm:text-base text-gray-500 mt-1">
            Acompanhe vencimentos críticos e cobre devedores via WhatsApp
          </p>
        </div>
      </div>

      {/* CARDS FINANCEIROS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
        <div className="bg-white p-5 sm:p-7 rounded-2xl border border-red-200 shadow-sm ring-1 ring-red-50 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-24 h-24 bg-red-50 rounded-bl-full opacity-50 -z-0"></div>
          <div className="relative z-10">
            <p className="text-xs font-bold text-red-600 uppercase tracking-widest mb-1 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span> Em Atraso
            </p>
            <p className="text-2xl sm:text-3xl font-black text-red-700 mt-2 tabular-nums">
              {formatarMoeda(totalAtrasado)}
            </p>
            <p className="text-xs text-red-500 font-bold mt-2">Urgente: Fazer cobranças</p>
          </div>
        </div>

        <div className="bg-white p-5 sm:p-7 rounded-2xl border border-amber-200 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 right-0 w-24 h-24 bg-amber-50 rounded-bl-full opacity-50 -z-0"></div>
          <div className="relative z-10">
            <p className="text-xs font-bold text-amber-600 uppercase tracking-widest mb-1">Vencem Hoje</p>
            <p className="text-2xl sm:text-3xl font-black text-amber-700 mt-2 tabular-nums">
              {formatarMoeda(totalHoje)}
            </p>
            <p className="text-xs text-amber-600 font-bold mt-2">Enviar lembretes hoje</p>
          </div>
        </div>

        <div className="bg-white p-5 sm:p-7 rounded-2xl border border-blue-200 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 right-0 w-24 h-24 bg-blue-50 rounded-bl-full opacity-50 -z-0"></div>
          <div className="relative z-10">
            <p className="text-xs font-bold text-blue-600 uppercase tracking-widest mb-1">Total a Receber</p>
            <p className="text-2xl sm:text-3xl font-black text-blue-700 mt-2 tabular-nums">
              {formatarMoeda(totalGeralAReceber)}
            </p>
            <p className="text-xs text-blue-500 font-bold mt-2">
              Atrasados + Hoje + <span className="underline">Futuro</span>
            </p>
          </div>
        </div>
      </div>

      {/* BARRA DE PESQUISA */}
      <div className="bg-white px-4 py-3 rounded-xl border border-gray-200 shadow-sm flex items-center gap-3">
        <Search className="w-4 h-4 text-gray-400 flex-shrink-0" />
        <input
          type="text"
          placeholder="Buscar devedor por nome..."
          value={termoBusca}
          onChange={(e) => setTermoBusca(e.target.value)}
          className="w-full bg-transparent border-none focus:outline-none text-gray-800 font-medium placeholder-gray-400 text-sm"
        />
      </div>

      {/* LISTA DE DEVEDORES */}
      <div className="space-y-4">
        {mostrarSkeleton ? (
          <SkeletonLista linhas={4} />
        ) : listaDevedores.length === 0 ? (
          <div className="text-center py-14 bg-white rounded-2xl border border-dashed border-gray-200">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <p className="text-gray-800 font-extrabold text-xl">Carteira Limpa!</p>
            <p className="text-gray-500 text-sm mt-1">
              Nenhum cliente está com parcelas em atraso ou vencendo hoje.
            </p>
          </div>
        ) : (
          listaDevedores.map(({ cliente, totalDevidoCritico, parcelasCriticas }) => {
            const isExpanded = clienteExpandido === cliente.id;
            const atrasadas = parcelasCriticas.filter((p) => p.statusTempo === 'ATRASADO').length;

            return (
              <div
                key={cliente.id}
                className={`bg-white rounded-2xl border transition-all duration-200 overflow-hidden shadow-sm ${
                  atrasadas > 0 ? 'border-red-200' : 'border-gray-200'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleCliente(cliente.id)}
                  className={`w-full text-left p-5 flex flex-col sm:flex-row justify-between sm:items-center cursor-pointer hover:bg-gray-50 transition-colors ${
                    isExpanded ? 'bg-gray-50' : ''
                  }`}
                >
                  <div className="flex items-center gap-4 mb-3 sm:mb-0">
                    <div
                      className={`w-11 h-11 rounded-full flex items-center justify-center text-lg font-extrabold flex-shrink-0 ${
                        atrasadas > 0 ? 'bg-red-100 text-red-600' : 'bg-amber-100 text-amber-600'
                      }`}
                    >
                      {String(cliente.nome || '?').charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-base sm:text-lg font-extrabold text-gray-900 truncate">{cliente.nome}</h3>
                      <p className="text-xs sm:text-sm font-medium text-gray-500">
                        {formatarTelefoneExibicao(cliente.telefone) || 'Sem telefone'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-5 sm:w-auto w-full">
                    <div className="text-left sm:text-right">
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-0.5">
                        Cobrar Agora
                      </p>
                      <p
                        className={`text-xl sm:text-2xl font-black tabular-nums ${
                          atrasadas > 0 ? 'text-red-600' : 'text-amber-600'
                        }`}
                      >
                        {formatarMoeda(totalDevidoCritico)}
                      </p>
                    </div>
                    <div className="text-gray-400">
                      {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                    </div>
                  </div>
                </button>

                {isExpanded && (
                  <div className="bg-gray-50 border-t border-gray-100 p-4 sm:p-5 animate-fade-in-down">
                    <div className="space-y-3">
                      {parcelasCriticas.map((parcela, idx) => {
                        const isAtrasada = parcela.statusTempo === 'ATRASADO';
                        const corBorda = isAtrasada ? 'border-red-200 ring-1 ring-red-100' : 'border-amber-200';
                        const corFundo = isAtrasada ? 'bg-red-50/50' : 'bg-amber-50/50';
                        const labelStatus = isAtrasada ? 'Atrasada' : 'Vence Hoje';
                        const linkWhatsApp = gerarLinkWhatsApp(cliente.telefone, parcela);

                        return (
                          <div
                            key={`${parcela.vendaId}-${parcela.numParcela}-${idx}`}
                            className={`p-4 rounded-xl border flex flex-col md:flex-row justify-between md:items-center gap-4 ${corBorda} ${corFundo}`}
                          >
                            <div>
                              <div className="flex items-center gap-2 mb-1.5">
                                {isAtrasada ? (
                                  <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
                                ) : (
                                  <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                                )}
                                <span className="text-sm font-extrabold text-gray-800">
                                  Parcela {parcela.numParcela}/{parcela.totalParcelas}
                                </span>
                                <span
                                  className={`text-xs font-bold px-2 py-0.5 rounded-md ${
                                    isAtrasada ? 'bg-red-200 text-red-800' : 'bg-amber-200 text-amber-800'
                                  }`}
                                >
                                  {labelStatus}
                                </span>
                              </div>
                              <p className="text-sm font-medium text-gray-600">
                                Referente a: <strong className="text-gray-800">{parcela.produto}</strong>
                              </p>
                            </div>

                            <div className="flex items-center justify-between md:justify-end gap-5 w-full md:w-auto">
                              <div className="text-left md:text-right">
                                <p className="text-xs font-bold text-gray-500 mb-0.5">
                                  Vencimento: {parcela.dataVenc}
                                </p>
                                <p className="text-lg font-black text-gray-900 tabular-nums">
                                  {formatarMoeda(parcela.valor)}
                                </p>
                              </div>

                              {linkWhatsApp ? (
                                <a
                                  href={linkWhatsApp}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-xl shadow-sm transition-all hover:-translate-y-0.5 flex items-center gap-2 whitespace-nowrap"
                                >
                                  <MessageCircle className="w-4 h-4" />
                                  Cobrar <span className="hidden sm:inline">via WhatsApp</span>
                                </a>
                              ) : (
                                <span className="px-4 py-2.5 bg-gray-200 text-gray-500 text-xs font-bold rounded-xl">
                                  Sem telefone
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}