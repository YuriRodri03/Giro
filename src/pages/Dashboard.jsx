// src/pages/Dashboard.jsx
import { useContext, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Store,
  Package,
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  Wallet,
  Award,
} from 'lucide-react';
import { AppContext } from '../utils/AppContext';
import {
  BarChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ComposedChart,
  Area,
  AreaChart,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  limparNumero,
  formatarMoeda,
  converterDataBRParaTimestamp,
} from '../utils/formatters';
import { getFluxosDeCaixa, calcularValoresDaVenda } from '../utils/financeiro';
import { SkeletonDashboard } from '../components/SkeletonLoader';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6'];
const MES_NOMES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

const formatarEixoMoeda = (value) => {
  const num = Number(value) || 0;
  const abs = Math.abs(num);
  const sinal = num < 0 ? '-' : '';
  if (abs >= 1000000) return `${sinal}R$${(abs / 1000000).toFixed(1).replace('.', ',')}M`;
  if (abs >= 1000) {
    const k = abs / 1000;
    const str = Number.isInteger(k) ? String(k) : k.toFixed(1).replace('.', ',');
    return `${sinal}R$${str}k`;
  }
  return `${sinal}R$${Math.round(abs)}`;
};

export default function Dashboard() {
  const { nomeLoja, produtos, vendas, clientes, despesas, carregandoDados } = useContext(AppContext);

  const hoje = new Date();
  const [abaAtiva, setAbaAtiva] = useState('geral');
  const [mesSelecionado, setMesSelecionado] = useState(() => String(hoje.getMonth() + 1).padStart(2, '0'));
  const [anoSelecionado, setAnoSelecionado] = useState(() => String(hoje.getFullYear()));

  const dataAtual = useMemo(
    () =>
      new Date().toLocaleDateString('pt-BR', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }),
    []
  );

  const clientesPorId = useMemo(() => {
    const mapa = new Map();
    clientes.forEach((c) => mapa.set(String(c.id), c.nome));
    return mapa;
  }, [clientes]);

  const resumoGlobal = useMemo(() => {
    let totalEmCaixa = 0;
    let totalAReceber = 0;

    vendas.forEach((v) => {
      const { valorCaixa, valorPendente } = calcularValoresDaVenda(v);
      totalEmCaixa += valorCaixa;
      totalAReceber += valorPendente;
    });

    const totalDespesas = despesas.reduce(
      (acc, d) => (d.status === 'PAGO' ? acc + limparNumero(d.valor) : acc),
      0
    );
    const lucroLiquido = totalEmCaixa - totalDespesas;

    const estoqueCritico = produtos
      .filter((p) => limparNumero(p.quantidade) <= 5)
      .sort((a, b) => limparNumero(a.quantidade) - limparNumero(b.quantidade))
      .slice(0, 5);

    const contasPendentes = despesas
      .filter((d) => d.status === 'PENDENTE')
      .sort((a, b) => converterDataBRParaTimestamp(a.data) - converterDataBRParaTimestamp(b.data))
      .slice(0, 5);

    const anosDisponiveis = [
      ...new Set([
        ...vendas.flatMap((v) => getFluxosDeCaixa(v).map((f) => f.data?.split('/')[2])).filter(Boolean),
        ...despesas.map((d) => d.data?.split('/')[2]).filter(Boolean),
        String(new Date().getFullYear()),
      ]),
    ].sort((a, b) => Number(b) - Number(a));

    return {
      totalEmCaixa,
      totalAReceber,
      totalDespesas,
      lucroLiquido,
      estoqueCritico,
      contasPendentes,
      anosDisponiveis,
    };
  }, [vendas, despesas, produtos]);

  const metricasPeriodo = useMemo(() => {
    const diasNoMes = new Date(parseInt(anoSelecionado, 10), parseInt(mesSelecionado, 10), 0).getDate();
    const dadosMensais = Array.from({ length: diasNoMes }, (_, i) => ({
      name: String(i + 1).padStart(2, '0'),
      Caixa: 0,
      Despesas: 0,
      Lucro: 0,
    }));
    const dadosAnuais = MES_NOMES.map((name) => ({ name, Caixa: 0, Despesas: 0, Lucro: 0 }));

    let faturamentoMes = 0;
    let faturamentoAno = 0;

    const produtosMap = {};
    const clientesMesMap = {};
    const formaPagamentoMap = {};

    vendas.forEach((v) => {
      const fluxos = getFluxosDeCaixa(v);

      fluxos.forEach((fluxo) => {
        if (!fluxo.data || !String(fluxo.data).includes('/')) return;
        const [fDia, fMes, fAno] = String(fluxo.data).split('/');

        if (fAno === anoSelecionado) {
          const idxMes = parseInt(fMes, 10) - 1;
          if (dadosAnuais[idxMes]) {
            dadosAnuais[idxMes].Caixa += fluxo.valor;
          }
          faturamentoAno += fluxo.valor;
          const modalidade = v.formaPagamento || 'Outros';
          formaPagamentoMap[modalidade] = (formaPagamentoMap[modalidade] || 0) + fluxo.valor;
        }
        if (fAno === anoSelecionado && fMes === mesSelecionado) {
          const idxDia = parseInt(fDia, 10) - 1;
          if (dadosMensais[idxDia]) {
            dadosMensais[idxDia].Caixa += fluxo.valor;
          }
          faturamentoMes += fluxo.valor;
        }
      });

      if (!v.data || !String(v.data).includes('/')) return;
      const [, vMes, vAno] = String(v.data).split('/');
      if (vAno === anoSelecionado && vMes === mesSelecionado) {
        const nomeProd = v.produto || 'Sem descrição';
        produtosMap[nomeProd] = (produtosMap[nomeProd] || 0) + limparNumero(v.quantidade);

        if (v.clienteId && v.clienteId !== 'AVULSO') {
          const key = String(v.clienteId);
          if (!clientesMesMap[key]) {
            clientesMesMap[key] = {
              nome: clientesPorId.get(key) || 'Desconhecido',
              totalGasto: 0,
            };
          }
          const valorVenda = limparNumero(v.total) || limparNumero(v.quantidade) * limparNumero(v.valorUnitario);
          clientesMesMap[key].totalGasto += valorVenda;
        }
      }
    });

    let despesasDoMesTotal = 0;
    let despesasDoAnoTotal = 0;
    const despesasCategoriaMesMap = {};
    const despesasCategoriaAnoMap = {};

    despesas.forEach((d) => {
      if (d.status !== 'PAGO' || !d.data || !String(d.data).includes('/')) return;
      const [dDia, dMes, dAno] = String(d.data).split('/');
      const valorDespesa = limparNumero(d.valor);
      const categoria = d.categoria || 'Outros';

      if (dAno === anoSelecionado) {
        const idxMes = parseInt(dMes, 10) - 1;
        if (dadosAnuais[idxMes]) {
          dadosAnuais[idxMes].Despesas += valorDespesa;
        }
        despesasDoAnoTotal += valorDespesa;
        despesasCategoriaAnoMap[categoria] = (despesasCategoriaAnoMap[categoria] || 0) + valorDespesa;
      }
      if (dAno === anoSelecionado && dMes === mesSelecionado) {
        const idxDia = parseInt(dDia, 10) - 1;
        if (dadosMensais[idxDia]) {
          dadosMensais[idxDia].Despesas += valorDespesa;
        }
        despesasDoMesTotal += valorDespesa;
        despesasCategoriaMesMap[categoria] = (despesasCategoriaMesMap[categoria] || 0) + valorDespesa;
      }
    });

    dadosMensais.forEach((d) => {
      d.Lucro = d.Caixa - d.Despesas;
    });
    dadosAnuais.forEach((d) => {
      d.Lucro = d.Caixa - d.Despesas;
    });

    return {
      dadosMensais,
      dadosAnuais,
      faturamentoMes,
      faturamentoAno,
      despesasDoMesTotal,
      despesasDoAnoTotal,
      topProdutosMes: Object.entries(produtosMap)
        .map(([name, Quantidade]) => ({ name, Quantidade }))
        .sort((a, b) => b.Quantidade - a.Quantidade)
        .slice(0, 5),
      topClientesMes: Object.values(clientesMesMap)
        .sort((a, b) => b.totalGasto - a.totalGasto)
        .slice(0, 5),
      despesasCategoriaMes: Object.entries(despesasCategoriaMesMap).map(([name, value]) => ({ name, value })),
      despesasCategoriaAno: Object.entries(despesasCategoriaAnoMap).map(([name, value]) => ({ name, value })),
      pagamentosAno: Object.entries(formaPagamentoMap).map(([name, value]) => ({ name, value })),
    };
  }, [vendas, despesas, anoSelecionado, mesSelecionado, clientesPorId]);

  const {
    totalEmCaixa,
    totalAReceber,
    totalDespesas,
    lucroLiquido,
    estoqueCritico,
    contasPendentes,
    anosDisponiveis,
  } = resumoGlobal;

  const {
    dadosMensais,
    dadosAnuais,
    faturamentoMes,
    faturamentoAno,
    despesasDoMesTotal,
    despesasDoAnoTotal,
    topProdutosMes,
    topClientesMes,
    despesasCategoriaMes,
    despesasCategoriaAno,
    pagamentosAno,
  } = metricasPeriodo;

  const mostrarSkeleton =
    carregandoDados && vendas.length === 0 && produtos.length === 0 && despesas.length === 0;

  return (
    <div className="font-sans relative max-w-7xl mx-auto space-y-6 sm:space-y-8 p-4 sm:p-6 lg:p-8 overflow-hidden w-full">
      {/* HEADER PAGE */}
      <div className="bg-white p-5 sm:p-8 rounded-2xl shadow-sm border border-gray-100 flex flex-col md:flex-row justify-between md:items-center gap-4 w-full">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">Painel de Inteligência</h2>
          <p className="text-sm sm:text-base text-gray-500 mt-1 capitalize">{dataAtual}</p>
        </div>
        <div className="px-4 py-3 bg-blue-50 text-blue-700 rounded-xl font-bold border border-blue-100 flex items-center justify-center gap-2.5 shadow-sm w-full md:w-auto">
          <Store className="w-5 h-5 flex-shrink-0" />
          <span className="truncate max-w-[220px] sm:max-w-none">
            {carregandoDados ? 'Sincronizando loja...' : nomeLoja}
          </span>
        </div>
      </div>

      {/* CONTROLES / TABS */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 w-full">
        <div className="w-full lg:w-auto">
          <div className="grid grid-cols-3 lg:inline-flex gap-1 sm:gap-1.5 bg-gray-100 p-1.5 shadow-inner rounded-xl w-full lg:w-auto">
            <button
              type="button"
              onClick={() => setAbaAtiva('geral')}
              className={`px-1.5 sm:px-5 py-2.5 rounded-lg font-bold text-[11px] min-[360px]:text-xs sm:text-sm transition-all text-center whitespace-nowrap cursor-pointer ${
                abaAtiva === 'geral' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              Resumo Geral
            </button>
            <button
              type="button"
              onClick={() => setAbaAtiva('mensal')}
              className={`px-1.5 sm:px-5 py-2.5 rounded-lg font-bold text-[11px] min-[360px]:text-xs sm:text-sm transition-all text-center whitespace-nowrap cursor-pointer ${
                abaAtiva === 'mensal' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              Visão Mensal
            </button>
            <button
              type="button"
              onClick={() => setAbaAtiva('anual')}
              className={`px-1.5 sm:px-5 py-2.5 rounded-lg font-bold text-[11px] min-[360px]:text-xs sm:text-sm transition-all text-center whitespace-nowrap cursor-pointer ${
                abaAtiva === 'anual' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              Visão Anual
            </button>
          </div>
        </div>

        {(abaAtiva === 'mensal' || abaAtiva === 'anual') && (
          <div className="flex flex-col sm:flex-row items-center gap-2 bg-white p-2.5 rounded-xl border border-gray-200 shadow-sm w-full lg:w-auto">
            <span className="hidden sm:inline-block text-gray-500 font-bold text-sm pl-2">Filtrar:</span>
            <div className="flex gap-2 w-full sm:w-auto">
              {abaAtiva === 'mensal' && (
                <select
                  value={mesSelecionado}
                  onChange={(e) => setMesSelecionado(e.target.value)}
                  className="flex-1 sm:flex-none bg-gray-50 border border-gray-200 text-gray-800 text-sm rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 px-3 sm:px-4 py-2 font-bold cursor-pointer transition-colors"
                >
                  <option value="01">Janeiro</option>
                  <option value="02">Fevereiro</option>
                  <option value="03">Março</option>
                  <option value="04">Abril</option>
                  <option value="05">Maio</option>
                  <option value="06">Junho</option>
                  <option value="07">Julho</option>
                  <option value="08">Agosto</option>
                  <option value="09">Setembro</option>
                  <option value="10">Outubro</option>
                  <option value="11">Novembro</option>
                  <option value="12">Dezembro</option>
                </select>
              )}
              <select
                value={anoSelecionado}
                onChange={(e) => setAnoSelecionado(e.target.value)}
                className="flex-1 sm:flex-none bg-gray-50 border border-gray-200 text-gray-800 text-sm rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 px-3 sm:px-4 py-2 font-bold cursor-pointer transition-colors"
              >
                {anosDisponiveis.map((ano) => (
                  <option key={ano} value={ano}>
                    {ano}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {mostrarSkeleton ? (
        <SkeletonDashboard />
      ) : (
        <>
          {/* ABA 1: RESUMO GERAL */}
          {abaAtiva === 'geral' && (
            <div className="animate-fade-in space-y-6 sm:space-y-8 w-full">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 w-full">
                <div className="bg-gradient-to-br from-indigo-600 to-indigo-800 p-5 sm:p-7 rounded-2xl shadow-lg relative overflow-hidden text-white transition-transform sm:hover:-translate-y-1">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-white rounded-bl-full opacity-10 -z-0"></div>
                  <div className="relative z-10">
                    <p className="text-xs font-bold text-indigo-200 uppercase tracking-widest mb-1.5">
                      Lucro Histórico
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight mb-3 truncate tabular-nums">
                      {formatarMoeda(lucroLiquido)}
                    </p>
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-900/50 text-indigo-100 text-xs font-bold rounded-lg backdrop-blur-sm border border-indigo-500/30">
                      <TrendingUp className="w-3.5 h-3.5" />
                      {lucroLiquido >= 0 ? 'Operação Lucrativa' : 'Em Prejuízo'}
                    </div>
                  </div>
                </div>

                <div className="bg-white p-5 sm:p-7 rounded-2xl border border-gray-100 shadow-sm relative overflow-hidden group">
                  <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-green-100 to-green-50 rounded-bl-full opacity-50 -z-0 transition-transform group-hover:scale-110"></div>
                  <div className="relative z-10">
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1.5">
                      Entradas Realizadas
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight mb-3 truncate tabular-nums">
                      {formatarMoeda(totalEmCaixa)}
                    </p>
                    <div className="inline-flex items-center gap-1 px-3 py-1 bg-green-50 text-green-700 border border-green-100 text-xs font-bold rounded-lg">
                      <ArrowUpRight className="w-3.5 h-3.5" />
                      Faturamento
                    </div>
                  </div>
                </div>

                <div className="bg-white p-5 sm:p-7 rounded-2xl border border-gray-100 shadow-sm relative overflow-hidden group">
                  <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-red-100 to-red-50 rounded-bl-full opacity-50 -z-0 transition-transform group-hover:scale-110"></div>
                  <div className="relative z-10">
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1.5">
                      Saídas Pagas
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight mb-3 truncate tabular-nums">
                      {formatarMoeda(totalDespesas)}
                    </p>
                    <div className="inline-flex items-center gap-1 px-3 py-1 bg-red-50 text-red-700 border border-red-100 text-xs font-bold rounded-lg">
                      <ArrowDownRight className="w-3.5 h-3.5" />
                      Despesas
                    </div>
                  </div>
                </div>

                <div className="bg-white p-5 sm:p-7 rounded-2xl border border-gray-100 shadow-sm relative overflow-hidden group">
                  <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-amber-100 to-amber-50 rounded-bl-full opacity-50 -z-0 transition-transform group-hover:scale-110"></div>
                  <div className="relative z-10">
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1.5">
                      A Receber (Fiado)
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight mb-3 truncate tabular-nums">
                      {formatarMoeda(totalAReceber)}
                    </p>
                    <div className="inline-flex items-center gap-1 px-3 py-1 bg-amber-50 text-amber-700 border border-amber-100 text-xs font-bold rounded-lg">
                      <Wallet className="w-3.5 h-3.5" />
                      Capital na Rua
                    </div>
                  </div>
                </div>
              </div>

              {/* Cards de Alertas */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8 w-full">
                <div className="bg-white rounded-2xl p-5 sm:p-8 border border-gray-100 shadow-sm flex flex-col w-full overflow-hidden">
                  <div className="flex justify-between items-center mb-5 sm:mb-6 pb-4 border-b border-gray-100">
                    <h3 className="text-lg sm:text-xl font-extrabold text-gray-900 flex items-center gap-3">
                      <span className="bg-orange-100 text-orange-600 p-2 rounded-xl flex items-center justify-center">
                        <Package className="w-5 h-5" />
                      </span>
                      Estoque Baixo
                    </h3>
                    <Link
                      to="/estoque"
                      className="text-xs sm:text-sm font-bold text-blue-600 hover:text-blue-800 transition-colors bg-blue-50 px-3 py-1.5 rounded-lg whitespace-nowrap"
                    >
                      Ver Todos
                    </Link>
                  </div>

                  {estoqueCritico.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-center py-10 bg-gray-50/50 rounded-xl border border-dashed border-gray-200">
                      <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
                        <CheckCircle2 className="w-6 h-6" />
                      </div>
                      <p className="text-gray-800 font-bold text-base">Estoque Saudável</p>
                      <p className="text-gray-400 text-xs mt-1">Nenhum produto com menos de 6 unidades.</p>
                    </div>
                  ) : (
                    <div className="space-y-3 w-full">
                      {estoqueCritico.map((prod) => (
                        <div
                          key={prod.id}
                          className="flex items-center justify-between p-4 bg-orange-50/50 rounded-xl border border-orange-100 w-full overflow-hidden"
                        >
                          <div className="pr-3 w-[65%]">
                            <p className="font-extrabold text-gray-900 text-sm sm:text-base leading-tight truncate">
                              {prod.nome}
                            </p>
                            <p className="text-xs sm:text-sm font-medium text-gray-500 mt-1 truncate tabular-nums">
                              {formatarMoeda(prod.preco)}
                            </p>
                          </div>
                          <div className="text-right w-[35%] flex justify-end">
                            <p className="font-black text-orange-600 text-xl sm:text-2xl truncate tabular-nums">
                              {prod.quantidade} <span className="text-xs font-bold">un</span>
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white rounded-2xl p-5 sm:p-8 border border-gray-100 shadow-sm flex flex-col w-full overflow-hidden">
                  <div className="flex justify-between items-center mb-5 sm:mb-6 pb-4 border-b border-gray-100">
                    <h3 className="text-lg sm:text-xl font-extrabold text-gray-900 flex items-center gap-3">
                      <span className="bg-red-100 text-red-600 p-2 rounded-xl flex items-center justify-center">
                        <AlertTriangle className="w-5 h-5" />
                      </span>
                      Contas a Pagar
                    </h3>
                    <Link
                      to="/despesas"
                      className="text-xs sm:text-sm font-bold text-blue-600 hover:text-blue-800 transition-colors bg-blue-50 px-3 py-1.5 rounded-lg whitespace-nowrap"
                    >
                      Ver Despesas
                    </Link>
                  </div>

                  {contasPendentes.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-center py-10 bg-gray-50/50 rounded-xl border border-dashed border-gray-200">
                      <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
                        <CheckCircle2 className="w-6 h-6" />
                      </div>
                      <p className="text-gray-800 font-bold text-base">Tudo em dia!</p>
                      <p className="text-gray-400 text-xs mt-1">Nenhuma despesa pendente registrada.</p>
                    </div>
                  ) : (
                    <div className="space-y-3 w-full">
                      {contasPendentes.map((conta) => (
                        <div
                          key={conta.id}
                          className="flex items-center justify-between p-4 bg-red-50/50 rounded-xl border border-red-100 w-full overflow-hidden"
                        >
                          <div className="pr-3 w-[60%]">
                            <p className="font-extrabold text-gray-900 text-sm sm:text-base leading-tight truncate">
                              {conta.descricao}
                            </p>
                            <p className="text-xs font-medium text-gray-500 mt-1 truncate">Venc: {conta.data}</p>
                          </div>
                          <div className="text-right w-[40%] flex justify-end">
                            <p className="font-black text-red-600 text-lg sm:text-xl truncate tabular-nums">
                              {formatarMoeda(conta.valor)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ABA 2: VISÃO MENSAL */}
          {abaAtiva === 'mensal' && (
            <div className="animate-fade-in space-y-6 sm:space-y-8 w-full">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 w-full">
                <div className="bg-white p-5 sm:p-7 rounded-2xl border border-gray-100 shadow-sm flex items-center justify-between w-full">
                  <div className="w-full truncate pr-4">
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-widest truncate">
                      Entradas no Mês
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-green-600 mt-1.5 tracking-tight truncate tabular-nums">
                      {formatarMoeda(faturamentoMes)}
                    </p>
                  </div>
                  <div className="p-3.5 bg-green-50 text-green-600 rounded-2xl flex-shrink-0">
                    <ArrowUpRight className="w-6 h-6" />
                  </div>
                </div>

                <div className="bg-white p-5 sm:p-7 rounded-2xl border border-gray-100 shadow-sm flex items-center justify-between w-full">
                  <div className="w-full truncate pr-4">
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-widest truncate">
                      Saídas no Mês
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-red-600 mt-1.5 tracking-tight truncate tabular-nums">
                      {formatarMoeda(despesasDoMesTotal)}
                    </p>
                  </div>
                  <div className="p-3.5 bg-red-50 text-red-600 rounded-2xl flex-shrink-0">
                    <ArrowDownRight className="w-6 h-6" />
                  </div>
                </div>

                <div className="bg-white p-5 sm:p-7 rounded-2xl border border-gray-100 shadow-sm flex items-center justify-between w-full">
                  <div className="w-full truncate pr-4">
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-widest truncate">
                      Lucro do Mês
                    </p>
                    <p
                      className={`text-2xl sm:text-3xl font-black mt-1.5 tracking-tight truncate tabular-nums ${
                        faturamentoMes - despesasDoMesTotal >= 0 ? 'text-indigo-600' : 'text-gray-900'
                      }`}
                    >
                      {formatarMoeda(faturamentoMes - despesasDoMesTotal)}
                    </p>
                  </div>
                  <div className="p-3.5 bg-indigo-50 text-indigo-600 rounded-2xl flex-shrink-0">
                    <TrendingUp className="w-6 h-6" />
                  </div>
                </div>
              </div>

              <div className="bg-white p-4 sm:p-8 rounded-2xl border border-gray-100 shadow-sm w-full overflow-hidden">
                <div className="mb-4 sm:mb-8 text-center sm:text-left">
                  <h3 className="text-xl sm:text-2xl font-extrabold text-gray-900">Fluxo Diário</h3>
                  <p className="text-xs sm:text-base text-gray-500 mt-1">
                    Acompanhamento de entradas, saídas e resultado
                  </p>
                </div>
                <div className="h-[260px] sm:h-[400px] w-full relative">
                  <div className="absolute inset-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={dadosMensais} margin={{ top: 10, right: 12, left: 4, bottom: 0 }}>
                        <defs>
                          <linearGradient id="colorCaixa" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#22c55e" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                          </linearGradient>
                          <linearGradient id="colorLucro" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis
                          dataKey="name"
                          tick={{ fill: '#64748b', fontSize: 11, fontWeight: 'bold' }}
                          axisLine={false}
                          tickLine={false}
                          dy={8}
                        />
                        <YAxis
                          width={58}
                          tick={{ fill: '#64748b', fontSize: 11, fontWeight: 'bold' }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={formatarEixoMoeda}
                        />
                        <Tooltip
                          formatter={(value) => formatarMoeda(value)}
                          labelFormatter={(label) => `Dia ${label}`}
                          contentStyle={{
                            borderRadius: '12px',
                            border: 'none',
                            boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
                            fontWeight: 'bold',
                            fontSize: '12px',
                          }}
                        />
                        <Legend iconType="circle" wrapperStyle={{ paddingTop: '15px', fontSize: '11px' }} />
                        <Area
                          type="monotone"
                          dataKey="Caixa"
                          name="Entradas"
                          stroke="#22c55e"
                          strokeWidth={2}
                          fillOpacity={1}
                          fill="url(#colorCaixa)"
                        />
                        <Area
                          type="monotone"
                          dataKey="Despesas"
                          name="Saídas"
                          stroke="#ef4444"
                          strokeWidth={2}
                          fillOpacity={0}
                        />
                        <Area
                          type="monotone"
                          dataKey="Lucro"
                          name="Lucro"
                          stroke="#6366f1"
                          strokeWidth={3}
                          fillOpacity={1}
                          fill="url(#colorLucro)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8 w-full">
                <div className="bg-white p-5 sm:p-8 rounded-2xl border border-gray-100 shadow-sm flex flex-col w-full overflow-hidden">
                  <h3 className="text-lg sm:text-xl font-extrabold text-gray-900 mb-4 sm:mb-6 text-center lg:text-left">
                    Top Produtos
                  </h3>
                  <div className="flex-1 w-full min-h-[250px] sm:min-h-[300px] relative">
                    {topProdutosMes.length > 0 ? (
                      <div className="absolute inset-0">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={topProdutosMes} layout="vertical" margin={{ top: 0, right: 12, left: 0, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#f1f5f9" />
                            <XAxis type="number" tick={{ fill: '#64748b', fontSize: 11, fontWeight: 'bold' }} axisLine={false} tickLine={false} />
                            <YAxis dataKey="name" type="category" tick={{ fill: '#334155', fontSize: 11, fontWeight: 'bold' }} axisLine={false} tickLine={false} width={88} />
                            <Tooltip
                              contentStyle={{
                                borderRadius: '12px',
                                border: 'none',
                                boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                                fontSize: '12px',
                              }}
                              cursor={{ fill: '#f8fafc' }}
                            />
                            <Bar dataKey="Quantidade" fill="#3b82f6" radius={[0, 6, 6, 0]} barSize={20} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    ) : (
                      <div className="h-full flex items-center justify-center text-gray-400 font-medium text-sm">
                        Sem vendas no mês.
                      </div>
                    )}
                  </div>
                </div>

                <div className="bg-white p-5 sm:p-8 rounded-2xl border border-gray-100 shadow-sm flex flex-col w-full overflow-hidden">
                  <h3 className="text-lg sm:text-xl font-extrabold text-gray-900 mb-2 text-center lg:text-left">
                    Despesas por Categoria
                  </h3>
                  <div className="flex-1 w-full min-h-[250px] sm:min-h-[300px] relative">
                    {despesasCategoriaMes.length > 0 ? (
                      <div className="absolute inset-0">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie data={despesasCategoriaMes} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={5} dataKey="value">
                              {despesasCategoriaMes.map((_, index) => (
                                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} stroke="transparent" />
                              ))}
                            </Pie>
                            <Tooltip
                              formatter={(value) => formatarMoeda(value)}
                              contentStyle={{
                                borderRadius: '12px',
                                border: 'none',
                                boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                                fontSize: '12px',
                              }}
                            />
                            <Legend iconType="circle" layout="horizontal" verticalAlign="bottom" wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                    ) : (
                      <div className="h-full flex items-center justify-center text-gray-400 font-medium text-sm">
                        Sem despesas no mês.
                      </div>
                    )}
                  </div>
                </div>

                <div className="bg-white p-5 sm:p-8 rounded-2xl border border-gray-100 shadow-sm flex flex-col w-full overflow-hidden">
                  <h3 className="text-lg sm:text-xl font-extrabold text-gray-900 mb-4 sm:mb-6 text-center lg:text-left">
                    Top Clientes
                  </h3>
                  {topClientesMes.length > 0 ? (
                    <div className="flex flex-col space-y-3 flex-1 justify-center w-full">
                      {topClientesMes.map((cli, idx) => (
                        <div
                          key={idx}
                          className="flex justify-between items-center p-3 hover:bg-gray-50 rounded-xl transition-colors w-full overflow-hidden"
                        >
                          <div className="flex items-center w-[60%]">
                            <span className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center text-xs font-black mr-3 shadow-sm flex-shrink-0">
                              {idx + 1}
                            </span>
                            <span className="font-bold text-gray-800 text-sm sm:text-base truncate">{cli.nome}</span>
                          </div>
                          <span className="font-black text-green-600 text-sm sm:text-base w-[40%] text-right truncate tabular-nums">
                            {formatarMoeda(cli.totalGasto)}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="h-full flex items-center justify-center text-gray-400 font-medium text-sm">
                      Sem dados no mês.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ABA 3: VISÃO ANUAL */}
          {abaAtiva === 'anual' && (
            <div className="animate-fade-in space-y-6 sm:space-y-8 w-full">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 w-full">
                <div className="bg-white p-5 sm:p-7 rounded-2xl border border-gray-100 shadow-sm flex items-center justify-between w-full">
                  <div className="w-full truncate pr-4">
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-widest truncate">
                      Entradas do Ano
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-green-600 mt-1.5 tracking-tight truncate tabular-nums">
                      {formatarMoeda(faturamentoAno)}
                    </p>
                  </div>
                  <div className="p-3.5 bg-green-50 text-green-600 rounded-2xl flex-shrink-0">
                    <ArrowUpRight className="w-6 h-6" />
                  </div>
                </div>

                <div className="bg-white p-5 sm:p-7 rounded-2xl border border-gray-100 shadow-sm flex items-center justify-between w-full">
                  <div className="w-full truncate pr-4">
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-widest truncate">
                      Saídas do Ano
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-red-600 mt-1.5 tracking-tight truncate tabular-nums">
                      {formatarMoeda(despesasDoAnoTotal)}
                    </p>
                  </div>
                  <div className="p-3.5 bg-red-50 text-red-600 rounded-2xl flex-shrink-0">
                    <ArrowDownRight className="w-6 h-6" />
                  </div>
                </div>

                <div className="bg-white p-5 sm:p-7 rounded-2xl border border-gray-100 shadow-sm flex items-center justify-between w-full">
                  <div className="w-full truncate pr-4">
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-widest truncate">
                      Lucro Anual
                    </p>
                    <p
                      className={`text-2xl sm:text-3xl font-black mt-1.5 tracking-tight truncate tabular-nums ${
                        faturamentoAno - despesasDoAnoTotal >= 0 ? 'text-indigo-600' : 'text-gray-900'
                      }`}
                    >
                      {formatarMoeda(faturamentoAno - despesasDoAnoTotal)}
                    </p>
                  </div>
                  <div className="p-3.5 bg-indigo-50 text-indigo-600 rounded-2xl flex-shrink-0">
                    <Award className="w-6 h-6" />
                  </div>
                </div>
              </div>

              <div className="bg-white p-4 sm:p-8 rounded-2xl border border-gray-100 shadow-sm w-full overflow-hidden">
                <div className="mb-4 sm:mb-8 text-center sm:text-left">
                  <h3 className="text-xl sm:text-2xl font-extrabold text-gray-900">Balanço Anual</h3>
                  <p className="text-xs sm:text-base text-gray-500 mt-1">Entradas vs Saídas e Margem de Lucro</p>
                </div>
                <div className="h-[260px] sm:h-[400px] w-full relative">
                  <div className="absolute inset-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={dadosAnuais} margin={{ top: 10, right: 12, left: 4, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis
                          dataKey="name"
                          tick={{ fill: '#64748b', fontSize: 11, fontWeight: 'bold' }}
                          axisLine={false}
                          tickLine={false}
                          dy={8}
                        />
                        <YAxis
                          width={58}
                          tick={{ fill: '#64748b', fontSize: 11, fontWeight: 'bold' }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={formatarEixoMoeda}
                        />
                        <Tooltip
                          formatter={(value) => formatarMoeda(value)}
                          contentStyle={{
                            borderRadius: '12px',
                            border: 'none',
                            boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
                            fontWeight: 'bold',
                            fontSize: '12px',
                          }}
                          cursor={{ fill: '#f8fafc' }}
                        />
                        <Legend iconType="circle" wrapperStyle={{ paddingTop: '15px', fontSize: '11px' }} />
                        <Bar dataKey="Caixa" name="Entradas" fill="#22c55e" radius={[4, 4, 0, 0]} barSize={16} />
                        <Bar dataKey="Despesas" name="Saídas" fill="#ef4444" radius={[4, 4, 0, 0]} barSize={16} />
                        <Line
                          type="monotone"
                          dataKey="Lucro"
                          name="Lucro"
                          stroke="#6366f1"
                          strokeWidth={3}
                          dot={{ r: 3, strokeWidth: 2, fill: '#fff', stroke: '#6366f1' }}
                          activeDot={{ r: 6 }}
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 w-full">
                <div className="bg-white p-5 sm:p-8 rounded-2xl border border-gray-100 shadow-sm flex flex-col items-center w-full overflow-hidden">
                  <h3 className="text-lg sm:text-xl font-extrabold text-gray-900 mb-2 sm:mb-6 self-center sm:self-start">
                    Modalidade
                  </h3>
                  <div className="h-[250px] sm:h-[300px] w-full relative">
                    {pagamentosAno.length > 0 ? (
                      <div className="absolute inset-0">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie data={pagamentosAno} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={5} dataKey="value">
                              {pagamentosAno.map((_, index) => (
                                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} stroke="transparent" />
                              ))}
                            </Pie>
                            <Tooltip
                              formatter={(value) => formatarMoeda(value)}
                              contentStyle={{
                                borderRadius: '12px',
                                border: 'none',
                                boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                                fontSize: '12px',
                              }}
                            />
                            <Legend iconType="circle" layout="horizontal" verticalAlign="bottom" wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                    ) : (
                      <div className="h-full flex items-center justify-center text-gray-400 font-medium text-sm">
                        Sem entradas no ano.
                      </div>
                    )}
                  </div>
                </div>

                <div className="bg-white p-5 sm:p-8 rounded-2xl border border-gray-100 shadow-sm flex flex-col items-center w-full overflow-hidden">
                  <h3 className="text-lg sm:text-xl font-extrabold text-gray-900 mb-2 sm:mb-6 self-center sm:self-start">
                    Despesas Anuais
                  </h3>
                  <div className="h-[250px] sm:h-[300px] w-full relative">
                    {despesasCategoriaAno.length > 0 ? (
                      <div className="absolute inset-0">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie data={despesasCategoriaAno} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={5} dataKey="value">
                              {despesasCategoriaAno.map((_, index) => (
                                <Cell key={`cell-${index}`} fill={COLORS[(index + 3) % COLORS.length]} stroke="transparent" />
                              ))}
                            </Pie>
                            <Tooltip
                              formatter={(value) => formatarMoeda(value)}
                              contentStyle={{
                                borderRadius: '12px',
                                border: 'none',
                                boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                                fontSize: '12px',
                              }}
                            />
                            <Legend iconType="circle" layout="horizontal" verticalAlign="bottom" wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                    ) : (
                      <div className="h-full flex items-center justify-center text-gray-400 font-medium text-sm">
                        Sem despesas no ano.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}