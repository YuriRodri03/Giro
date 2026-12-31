import { useState, useContext, useCallback, useMemo } from 'react';
import { AppContext } from '../utils/AppContext';
import { adicionarLinha, editarLinha, deletarLinha } from '../services/googleSheets';
import AlertaFlutuante from '../components/AlertaFlutuante';
import {
  gerarId,
  limparNumero,
  aplicarMascaraMoeda,
  converterMoedaParaNumero,
  formatarMoeda,
  formatarDecimalBR,
  obterDataHojeISO,
  formataDataBrasil,
  formataDataIso,
  converterDataBRParaTimestamp,
} from '../utils/formatters';

const CATEGORIAS = [
  'Contas Fixas',
  'Fornecedores',
  'Salários',
  'Impostos',
  'Marketing',
  'Manutenção',
  'Outros',
];

export default function Despesas() {
  const { despesas, setDespesas, tokenGoogle, idPlanilha, nomeLoja } = useContext(AppContext);

  const criarEstadoInicial = () => ({
    descricao: '',
    categoria: 'Contas Fixas',
    valorStr: '',
    status: 'PAGO',
    data: obterDataHojeISO(),
  });

  const [novaDespesa, setNovaDespesa] = useState(criarEstadoInicial);
  const [editandoId, setEditandoId] = useState(null);

  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [processandoAcao, setProcessandoAcao] = useState(false);

  const [termoBusca, setTermoBusca] = useState('');
  const [filtroStatus, setFiltroStatus] = useState('TODOS');
  const [filtroCategoria, setFiltroCategoria] = useState('TODAS');

  const [alerta, setAlerta] = useState({ visivel: false, mensagem: '', tipo: 'sucesso' });

  const mostrarAlerta = useCallback((mensagem, tipo = 'sucesso') => {
    setAlerta({ visivel: true, mensagem, tipo });
  }, []);

  const fecharAlerta = useCallback(() => {
    setAlerta((prev) => ({ ...prev, visivel: false }));
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === 'valorStr') {
      setNovaDespesa((prev) => ({ ...prev, valorStr: aplicarMascaraMoeda(value) }));
    } else {
      setNovaDespesa((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    fecharAlerta();

    const descricaoLimpa = novaDespesa.descricao.trim();
    const valorNumerico = converterMoedaParaNumero(novaDespesa.valorStr);

    if (!descricaoLimpa || !novaDespesa.valorStr || !novaDespesa.data) {
      mostrarAlerta('Preencha Descrição, Valor e Data.', 'erro');
      return;
    }
    if (valorNumerico <= 0) {
      mostrarAlerta('Informe um valor maior que zero.', 'erro');
      return;
    }
    if (!tokenGoogle || !idPlanilha) {
      mostrarAlerta('Acesso negado: Faça login com o Google.', 'erro');
      return;
    }

    setSalvando(true);
    const dataFormatada = formataDataBrasil(novaDespesa.data);
    const idFinal = editandoId ? String(editandoId) : gerarId();

    const arrayDadosSheet = [
      idFinal,
      dataFormatada,
      descricaoLimpa,
      novaDespesa.categoria,
      valorNumerico,
      novaDespesa.status,
    ];

    if (editandoId) {
      const salvo = await editarLinha(tokenGoogle, idPlanilha, 'Despesas', editandoId, arrayDadosSheet);
      if (salvo && !salvo.error) {
        setDespesas((prev) =>
          prev.map((d) =>
            String(d.id) === String(editandoId)
              ? {
                  id: idFinal,
                  descricao: descricaoLimpa,
                  categoria: novaDespesa.categoria,
                  valor: valorNumerico,
                  status: novaDespesa.status,
                  data: dataFormatada,
                }
              : d
          )
        );
        mostrarAlerta('Despesa atualizada com sucesso!');
        setEditandoId(null);
        setMostrarFormulario(false);
        setNovaDespesa(criarEstadoInicial());
      } else {
        mostrarAlerta('Erro ao editar no Drive.', 'erro');
      }
    } else {
      const salvo = await adicionarLinha(tokenGoogle, idPlanilha, 'Despesas', arrayDadosSheet);
      if (salvo && !salvo.error) {
        setDespesas((prev) => [
          ...prev,
          {
            id: idFinal,
            descricao: descricaoLimpa,
            categoria: novaDespesa.categoria,
            valor: valorNumerico,
            status: novaDespesa.status,
            data: dataFormatada,
          },
        ]);
        mostrarAlerta('Despesa registrada com sucesso!');
        setMostrarFormulario(false);
        setNovaDespesa(criarEstadoInicial());
      } else {
        mostrarAlerta('Erro ao salvar no Drive.', 'erro');
      }
    }

    setSalvando(false);
  };

  const handleEditar = (despesa) => {
    setNovaDespesa({
      descricao: despesa.descricao || '',
      categoria: despesa.categoria || 'Outros',
      valorStr: formatarDecimalBR(despesa.valor),
      status: despesa.status || 'PAGO',
      data: formataDataIso(despesa.data),
    });
    setEditandoId(despesa.id);
    setMostrarFormulario(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeletar = async (id) => {
    if (window.confirm('Atenção: Excluir esta despesa apagará seu registro financeiro. Continuar?')) {
      setProcessandoAcao(true);
      const sucesso = await deletarLinha(tokenGoogle, idPlanilha, 'Despesas', id);
      if (sucesso && !sucesso.error) {
        setDespesas((prev) => prev.filter((d) => String(d.id) !== String(id)));
        mostrarAlerta('Despesa removida do sistema.');
      } else {
        mostrarAlerta('Erro ao remover no Google Drive.', 'erro');
      }
      setProcessandoAcao(false);
    }
  };

  const handlePagarPendente = async (despesa) => {
    if (window.confirm(`Confirmar o pagamento de ${formatarMoeda(despesa.valor)} para "${despesa.descricao}"?`)) {
      setProcessandoAcao(true);

      const arrayDadosSheet = [
        despesa.id,
        despesa.data,
        despesa.descricao,
        despesa.categoria,
        limparNumero(despesa.valor),
        'PAGO',
      ];
      const sucesso = await editarLinha(tokenGoogle, idPlanilha, 'Despesas', despesa.id, arrayDadosSheet);

      if (sucesso && !sucesso.error) {
        setDespesas((prev) =>
          prev.map((d) => (String(d.id) === String(despesa.id) ? { ...d, status: 'PAGO' } : d))
        );
        mostrarAlerta('Pagamento registrado com sucesso!');
      } else {
        mostrarAlerta('Erro ao registrar pagamento no Drive.', 'erro');
      }
      setProcessandoAcao(false);
    }
  };

  const { totalPago, totalPendente } = useMemo(() => {
    let pago = 0;
    let pendente = 0;
    despesas.forEach((d) => {
      const v = limparNumero(d.valor);
      if (d.status === 'PAGO') pago += v;
      else if (d.status === 'PENDENTE') pendente += v;
    });
    return { totalPago: pago, totalPendente: pendente };
  }, [despesas]);

  const despesasFiltradas = useMemo(() => {
    const termo = termoBusca.trim().toLowerCase();
    return despesas
      .filter((d) => {
        if (filtroStatus !== 'TODOS' && d.status !== filtroStatus) return false;
        if (filtroCategoria !== 'TODAS' && d.categoria !== filtroCategoria) return false;
        if (!termo) return true;
        return (
          String(d.descricao || '').toLowerCase().includes(termo) ||
          String(d.categoria || '').toLowerCase().includes(termo)
        );
      })
      .sort((a, b) => {
        const diffData = converterDataBRParaTimestamp(b.data) - converterDataBRParaTimestamp(a.data);
        return diffData !== 0 ? diffData : String(b.id).localeCompare(String(a.id));
      });
  }, [despesas, termoBusca, filtroStatus, filtroCategoria]);

  return (
    <div className="font-sans relative max-w-7xl mx-auto space-y-6 sm:space-y-8 p-4 sm:p-6 lg:p-8 w-full overflow-hidden">
      {alerta.visivel && (
        <AlertaFlutuante mensagem={alerta.mensagem} tipo={alerta.tipo} onClose={fecharAlerta} />
      )}

      {/* HEADER PAGE */}
      <div className="bg-white p-5 sm:p-8 rounded-2xl shadow-sm border border-gray-100 flex flex-col xl:flex-row justify-between xl:items-center gap-5 sm:gap-6 w-full">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">Gestão de Despesas</h2>
          <p className="text-sm sm:text-base text-gray-500 mt-1">Controle de contas e saídas da {nomeLoja}</p>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-3 sm:gap-4 w-full xl:w-auto">
          <div className="bg-red-50 px-4 sm:px-5 py-3 rounded-xl border border-red-200 shadow-sm flex items-center w-full sm:w-auto">
            <span className="text-2xl sm:text-3xl mr-3 sm:mr-4">💸</span>
            <div>
              <p className="text-[10px] sm:text-xs text-red-800 font-bold uppercase tracking-widest">Total Pago</p>
              <p className="text-xl sm:text-2xl font-black text-red-700 truncate max-w-[140px] sm:max-w-none">
                {formatarMoeda(totalPago)}
              </p>
            </div>
          </div>
          <div className="bg-yellow-50 px-4 sm:px-5 py-3 rounded-xl border border-yellow-200 shadow-sm flex items-center w-full sm:w-auto">
            <span className="text-2xl sm:text-3xl mr-3 sm:mr-4">⚠️</span>
            <div>
              <p className="text-[10px] sm:text-xs text-yellow-800 font-bold uppercase tracking-widest">A Pagar</p>
              <p className="text-xl sm:text-2xl font-black text-yellow-700 truncate max-w-[140px] sm:max-w-none">
                {formatarMoeda(totalPendente)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditandoId(null);
              setNovaDespesa(criarEstadoInicial());
              setMostrarFormulario(!mostrarFormulario);
            }}
            className={`w-full sm:w-auto px-6 sm:px-8 py-3.5 sm:py-4 rounded-xl font-bold shadow-sm transition-all duration-200 flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer ${
              mostrarFormulario
                ? 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                : 'bg-red-600 hover:bg-red-700 text-white'
            }`}
          >
            {mostrarFormulario ? (
              <>
                <span>✕</span> Fechar
              </>
            ) : (
              <>
                <span>➕</span> Nova Despesa
              </>
            )}
          </button>
        </div>
      </div>

      {/* FORMULÁRIO DE DESPESA */}
      {mostrarFormulario && (
        <form
          onSubmit={handleSubmit}
          className="bg-white p-5 sm:p-8 rounded-2xl border border-red-100 shadow-lg shadow-red-50 animate-fade-in-down w-full overflow-hidden"
        >
          <h3 className="text-lg sm:text-xl font-bold text-gray-800 mb-5 sm:mb-6 pb-3 border-b border-gray-100">
            {editandoId ? '✏️ Editando Despesa' : '💸 Lançar Nova Despesa'}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 sm:gap-6 w-full">
            <div className="flex flex-col lg:col-span-2">
              <label className="mb-1 sm:mb-2 text-xs sm:text-sm font-semibold text-gray-700">
                Descrição <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                name="descricao"
                value={novaDespesa.descricao}
                onChange={handleChange}
                placeholder="Ex: Conta de Luz"
                className="w-full px-4 py-2.5 sm:py-3 bg-gray-50/50 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-red-500 focus:bg-white transition-all text-sm font-medium text-gray-800"
                required
              />
            </div>

            <div className="flex flex-col w-full">
              <label className="mb-1 sm:mb-2 text-xs sm:text-sm font-semibold text-gray-700">Categoria</label>
              <select
                name="categoria"
                value={novaDespesa.categoria}
                onChange={handleChange}
                className="w-full px-4 py-2.5 sm:py-3 bg-gray-50/50 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-red-500 focus:bg-white transition-all text-sm font-medium text-gray-800"
              >
                {CATEGORIAS.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col w-full">
              <label className="mb-1 sm:mb-2 text-xs sm:text-sm font-semibold text-gray-700">
                Valor (R$) <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                inputMode="numeric"
                name="valorStr"
                value={novaDespesa.valorStr}
                onChange={handleChange}
                placeholder="0,00"
                className="w-full px-4 py-2.5 sm:py-3 bg-gray-50/50 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-red-500 focus:bg-white transition-all text-sm font-medium text-gray-800"
                required
              />
            </div>

            <div className="flex flex-col w-full">
              <label className="mb-1 sm:mb-2 text-xs sm:text-sm font-semibold text-gray-700">
                Vencimento / Pagamento <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                name="data"
                value={novaDespesa.data}
                onChange={handleChange}
                className="w-full px-4 py-2.5 sm:py-3 bg-gray-50/50 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-red-500 focus:bg-white transition-all text-sm font-medium text-gray-800"
                required
              />
            </div>

            <div className="flex flex-col lg:col-span-5 border-t border-gray-100 pt-4 sm:pt-5 mt-1 sm:mt-2 w-full">
              <label className="mb-1 sm:mb-2 text-xs sm:text-sm font-semibold text-gray-700">
                Status Financeiro
              </label>
              <select
                name="status"
                value={novaDespesa.status}
                onChange={handleChange}
                className="w-full sm:w-1/3 px-4 py-2.5 sm:py-3 bg-gray-50/50 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-red-500 focus:bg-white transition-all text-sm font-black text-gray-800"
              >
                <option value="PAGO">✅ PAGO (Já saiu do caixa)</option>
                <option value="PENDENTE">⏳ PENDENTE (Contas a Pagar)</option>
              </select>
            </div>
          </div>

          <div className="mt-6 sm:mt-8 flex flex-col sm:flex-row justify-end gap-3 pt-5 sm:pt-6 border-t border-gray-100 w-full">
            <button
              type="submit"
              disabled={salvando}
              className={`w-full sm:w-auto px-8 sm:px-10 py-3 sm:py-3.5 text-white font-bold text-sm rounded-xl shadow-md transition-all flex items-center justify-center gap-2 ${
                salvando
                  ? 'bg-red-400 cursor-not-allowed'
                  : 'bg-red-600 hover:bg-red-700 hover:-translate-y-0.5 cursor-pointer'
              }`}
            >
              {salvando ? (
                <>
                  <span className="animate-spin">⏳</span> Salvando...
                </>
              ) : editandoId ? (
                'Atualizar Despesa'
              ) : (
                'Registrar Despesa'
              )}
            </button>
          </div>
        </form>
      )}

      {/* BUSCA E FILTROS */}
      <div className="flex flex-col md:flex-row gap-3 w-full">
        <div className="flex-1 bg-white px-4 py-3 rounded-xl border border-gray-200 shadow-sm flex items-center">
          <span className="text-gray-400 text-lg mr-3">🔍</span>
          <input
            type="text"
            placeholder="Buscar despesa por descrição..."
            value={termoBusca}
            onChange={(e) => setTermoBusca(e.target.value)}
            className="w-full bg-transparent border-none focus:outline-none text-gray-800 font-medium placeholder-gray-400 text-sm"
          />
        </div>
        <select
          value={filtroStatus}
          onChange={(e) => setFiltroStatus(e.target.value)}
          className="bg-white border border-gray-200 text-gray-700 text-sm rounded-xl px-4 py-3 font-bold shadow-sm cursor-pointer"
        >
          <option value="TODOS">Todos os Status</option>
          <option value="PAGO">✅ Pagas</option>
          <option value="PENDENTE">⏳ Pendentes</option>
        </select>
        <select
          value={filtroCategoria}
          onChange={(e) => setFiltroCategoria(e.target.value)}
          className="bg-white border border-gray-200 text-gray-700 text-sm rounded-xl px-4 py-3 font-bold shadow-sm cursor-pointer"
        >
          <option value="TODAS">Todas Categorias</option>
          {CATEGORIAS.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      {/* TABELA DE DESPESAS */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden w-full">
        <div className="overflow-x-auto hide-scrollbar w-full">
          <table className="min-w-full text-left border-collapse whitespace-nowrap">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100 text-[10px] sm:text-xs uppercase tracking-widest text-gray-500 font-bold">
                <th className="px-4 sm:px-6 py-4 sm:py-5 w-24 sm:w-32">Data</th>
                <th className="px-4 sm:px-6 py-4 sm:py-5">Descrição</th>
                <th className="px-4 sm:px-6 py-4 sm:py-5 hidden md:table-cell">Categoria</th>
                <th className="px-4 sm:px-6 py-4 sm:py-5 text-right">Valor</th>
                <th className="px-4 sm:px-6 py-4 sm:py-5 text-center">Status</th>
                <th className="px-4 sm:px-6 py-4 sm:py-5 text-center">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {despesasFiltradas.length === 0 ? (
                <tr>
                  <td colSpan="6" className="p-8 sm:p-12 text-center">
                    <p className="text-gray-400 text-sm sm:text-base font-medium">
                      {despesas.length === 0
                        ? 'Nenhuma despesa registrada.'
                        : 'Nenhuma despesa encontrada para os filtros aplicados.'}
                    </p>
                  </td>
                </tr>
              ) : (
                despesasFiltradas.map((despesa) => (
                  <tr key={despesa.id} className="hover:bg-red-50/30 transition-colors group">
                    <td className="px-4 sm:px-6 py-3 sm:py-4 text-gray-500 text-xs sm:text-sm font-medium">
                      {despesa.data}
                    </td>
                    <td className="px-4 sm:px-6 py-3 sm:py-4 font-extrabold text-gray-900 text-sm sm:text-base truncate max-w-[140px] sm:max-w-none">
                      {despesa.descricao}
                    </td>
                    <td className="px-4 sm:px-6 py-3 sm:py-4 hidden md:table-cell">
                      <span className="bg-gray-100 text-gray-600 px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg text-[10px] sm:text-xs font-bold tracking-wide">
                        {despesa.categoria}
                      </span>
                    </td>
                    <td className="px-4 sm:px-6 py-3 sm:py-4 font-black text-red-600 text-right text-sm sm:text-base">
                      {formatarMoeda(despesa.valor)}
                    </td>
                    <td className="px-4 sm:px-6 py-3 sm:py-4 text-center">
                      <span
                        className={`px-2 sm:px-3 py-1 sm:py-1.5 text-[10px] sm:text-xs font-black rounded-lg uppercase tracking-wider ${
                          despesa.status === 'PAGO'
                            ? 'bg-green-100 text-green-800'
                            : 'bg-yellow-100 text-yellow-800'
                        }`}
                      >
                        {despesa.status}
                      </span>
                    </td>
                    <td className="px-4 sm:px-6 py-3 sm:py-4 text-center">
                      <div className="flex justify-center items-center space-x-1 sm:space-x-2">
                        {despesa.status === 'PENDENTE' && (
                          <button
                            type="button"
                            onClick={() => handlePagarPendente(despesa)}
                            disabled={processandoAcao}
                            className="px-2 sm:px-4 py-1.5 sm:py-2 bg-green-500 text-white hover:bg-green-600 rounded-lg text-[10px] sm:text-xs font-bold transition-colors disabled:opacity-50 shadow-sm cursor-pointer"
                          >
                            <span className="hidden sm:inline">Dar Baixa</span>
                            <span className="sm:hidden">Baixa</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleEditar(despesa)}
                          disabled={processandoAcao}
                          className="px-2 sm:px-4 py-1.5 sm:py-2 bg-gray-50 text-gray-700 hover:bg-gray-200 rounded-lg text-[10px] sm:text-xs font-bold transition-colors disabled:opacity-50 border border-gray-200 cursor-pointer"
                        >
                          ✏️ <span className="hidden sm:inline">Editar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletar(despesa.id)}
                          disabled={processandoAcao}
                          className="px-2 sm:px-3 py-1.5 sm:py-2 text-red-400 hover:text-red-700 hover:bg-red-50 rounded-lg text-[10px] sm:text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}