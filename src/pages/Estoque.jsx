// src/pages/Estoque.jsx
import { useState, useContext, useCallback, useMemo } from 'react';
import { Package, Plus, X, Search, AlertTriangle, Pencil, Trash2, Loader2 } from 'lucide-react';
import { AppContext } from '../utils/AppContext';
import { adicionarLinha, editarLinha, deletarLinha } from '../services/googleSheets';
import AlertaFlutuante from '../components/AlertaFlutuante';
import ModalConfirmacao from '../components/ModalConfirmacao';
import { SkeletonLista } from '../components/SkeletonLoader';
import {
  limparNumero,
  aplicarMascaraMoeda,
  converterMoedaParaNumero,
  formatarMoeda,
  formatarDecimalBR,
  obterDataHojeBR,
  gerarId,
} from '../utils/formatters';

export default function Estoque() {
  const { produtos, setProdutos, tokenGoogle, idPlanilha, nomeLoja, carregandoDados } = useContext(AppContext);

  const estadoInicial = { nome: '', quantidade: '', precoStr: '' };
  const [novoProduto, setNovoProduto] = useState(estadoInicial);
  const [editandoId, setEditandoId] = useState(null);

  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [processandoAcao, setProcessandoAcao] = useState(false);
  const [produtoParaExcluir, setProdutoParaExcluir] = useState(null);
  const [termoBusca, setTermoBusca] = useState('');
  const [apenasCriticos, setApenasCriticos] = useState(false);

  const [alerta, setAlerta] = useState({ visivel: false, mensagem: '', tipo: 'sucesso' });

  const mostrarAlerta = useCallback((mensagem, tipo = 'sucesso') => {
    setAlerta({ visivel: true, mensagem, tipo });
  }, []);

  const fecharAlerta = useCallback(() => {
    setAlerta((prev) => ({ ...prev, visivel: false }));
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === 'precoStr') {
      setNovoProduto((prev) => ({ ...prev, precoStr: aplicarMascaraMoeda(value) }));
    } else {
      setNovoProduto((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    fecharAlerta();

    const nomeLimpo = novoProduto.nome.trim();
    if (!nomeLimpo || novoProduto.quantidade === '' || !novoProduto.precoStr) {
      mostrarAlerta('Por favor, preencha todos os campos do produto.', 'erro');
      return;
    }

    const qtd = Number(novoProduto.quantidade);
    const preco = converterMoedaParaNumero(novoProduto.precoStr);

    if (Number.isNaN(qtd) || qtd < 0) {
      mostrarAlerta('A quantidade não pode ser negativa.', 'erro');
      return;
    }

    if (preco <= 0) {
      mostrarAlerta('Informe um preço unitário maior que zero.', 'erro');
      return;
    }

    if (!tokenGoogle || !idPlanilha) {
      mostrarAlerta('Acesso negado: Faça login com o Google para salvar.', 'erro');
      return;
    }

    setSalvando(true);
    const dataHoje = obterDataHojeBR();
    const produtoOriginal = editandoId
      ? produtos.find((p) => String(p.id) === String(editandoId))
      : null;
    const dataCadastro = produtoOriginal?.dataCadastro || dataHoje;
    const idFinal = editandoId ? String(editandoId) : gerarId();

    const arrayDadosSheet = [idFinal, dataCadastro, nomeLimpo, qtd, preco];

    if (editandoId) {
      const salvo = await editarLinha(tokenGoogle, idPlanilha, 'Estoque', editandoId, arrayDadosSheet);
      if (salvo && !salvo.error) {
        setProdutos((prev) =>
          prev.map((p) =>
            String(p.id) === String(editandoId)
              ? {
                  id: idFinal,
                  nome: nomeLimpo,
                  dataCadastro,
                  quantidade: qtd,
                  preco,
                }
              : p
          )
        );
        mostrarAlerta('Produto atualizado com sucesso!');
        setEditandoId(null);
        setMostrarFormulario(false);
        setNovoProduto(estadoInicial);
      } else {
        mostrarAlerta('Erro ao editar o produto no Drive.', 'erro');
      }
    } else {
      const salvo = await adicionarLinha(tokenGoogle, idPlanilha, 'Estoque', arrayDadosSheet);
      if (salvo && !salvo.error) {
        setProdutos((prev) => [
          ...prev,
          {
            id: idFinal,
            nome: nomeLimpo,
            dataCadastro,
            quantidade: qtd,
            preco,
          },
        ]);
        mostrarAlerta('Produto adicionado ao estoque!');
        setMostrarFormulario(false);
        setNovoProduto(estadoInicial);
      } else {
        mostrarAlerta('Erro ao salvar o produto no Drive.', 'erro');
      }
    }

    setSalvando(false);
  };

  const handleEditar = (produto) => {
    const precoSeguro = limparNumero(produto.preco);
    const qtdSegura = limparNumero(produto.quantidade);

    setNovoProduto({
      nome: produto.nome || '',
      quantidade: qtdSegura,
      precoStr: formatarDecimalBR(precoSeguro),
    });
    setEditandoId(produto.id);
    setMostrarFormulario(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const confirmarExclusao = async () => {
    if (!produtoParaExcluir) return;
    setProcessandoAcao(true);
    const sucesso = await deletarLinha(tokenGoogle, idPlanilha, 'Estoque', produtoParaExcluir.id);

    if (sucesso && !sucesso.error) {
      setProdutos((prev) => prev.filter((p) => String(p.id) !== String(produtoParaExcluir.id)));
      mostrarAlerta('Produto removido do estoque.');
    } else {
      mostrarAlerta('Erro ao remover no Google Drive.', 'erro');
    }
    setProcessandoAcao(false);
    setProdutoParaExcluir(null);
  };

  const totalImobilizado = useMemo(
    () => produtos.reduce((acc, p) => acc + limparNumero(p.quantidade) * limparNumero(p.preco), 0),
    [produtos]
  );

  const produtosFiltrados = useMemo(() => {
    const termo = termoBusca.trim().toLowerCase();
    return produtos.filter((p) => {
      if (apenasCriticos && limparNumero(p.quantidade) > 5) return false;
      if (!termo) return true;
      return String(p.nome || '').toLowerCase().includes(termo);
    });
  }, [produtos, termoBusca, apenasCriticos]);

  const totalItens = produtos.length;
  const mostrarSkeleton = carregandoDados && produtos.length === 0;

  return (
    <div className="font-sans relative max-w-7xl mx-auto space-y-6 sm:space-y-8 p-4 sm:p-6 lg:p-8 w-full">
      {alerta.visivel && (
        <AlertaFlutuante mensagem={alerta.mensagem} tipo={alerta.tipo} onClose={fecharAlerta} />
      )}

      <ModalConfirmacao
        aberto={Boolean(produtoParaExcluir)}
        titulo="Excluir produto"
        mensagem={`Tem certeza que deseja excluir "${produtoParaExcluir?.nome || ''}"? Essa ação remove o item permanentemente do estoque.`}
        textoConfirmar="Excluir produto"
        variante="perigo"
        carregando={processandoAcao}
        onConfirmar={confirmarExclusao}
        onCancelar={() => setProdutoParaExcluir(null)}
      />

      {/* HEADER PAGE */}
      <div className="bg-white p-5 sm:p-8 rounded-2xl shadow-sm border border-gray-100 flex flex-col xl:flex-row justify-between xl:items-center gap-5 sm:gap-6 w-full">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">Gestão de Estoque</h2>
          <p className="text-sm sm:text-base text-gray-500 mt-1">Controle de inventário da {nomeLoja}</p>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-3 sm:gap-4 w-full xl:w-auto">
          <div className="bg-blue-50 px-4 sm:px-5 py-3 rounded-xl border border-blue-200 shadow-sm flex items-center gap-3.5 w-full sm:w-auto">
            <div className="w-11 h-11 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center flex-shrink-0">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[10px] sm:text-xs text-blue-800 font-bold uppercase tracking-widest">
                Valor Imobilizado
              </p>
              <p className="text-xl sm:text-2xl font-black text-blue-700 truncate max-w-[180px] sm:max-w-none tabular-nums">
                {formatarMoeda(totalImobilizado)}
              </p>
              <p className="text-[10px] sm:text-xs text-blue-600 font-semibold">{totalItens} produtos únicos</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditandoId(null);
              setNovoProduto(estadoInicial);
              setMostrarFormulario(!mostrarFormulario);
            }}
            className={`w-full sm:w-auto px-6 sm:px-7 py-3.5 sm:py-4 rounded-xl font-bold shadow-sm transition-all duration-200 flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer ${
              mostrarFormulario
                ? 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                : 'bg-blue-600 hover:bg-blue-700 text-white'
            }`}
          >
            {mostrarFormulario ? (
              <>
                <X className="w-4 h-4" /> Fechar
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" /> Novo Produto
              </>
            )}
          </button>
        </div>
      </div>

      {/* FORMULÁRIO */}
      {mostrarFormulario && (
        <form
          onSubmit={handleSubmit}
          className="bg-white p-5 sm:p-8 rounded-2xl border border-blue-100 shadow-lg shadow-blue-50 animate-fade-in-down w-full"
        >
          <h3 className="text-lg sm:text-xl font-bold text-gray-800 mb-5 sm:mb-6 pb-3 border-b border-gray-100 flex items-center gap-2.5">
            {editandoId ? (
              <>
                <Pencil className="w-5 h-5 text-blue-600" /> Editando Produto
              </>
            ) : (
              <>
                <Package className="w-5 h-5 text-blue-600" /> Adicionar Novo Produto
              </>
            )}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 w-full">
            <div className="flex flex-col lg:col-span-2">
              <label className="mb-1 sm:mb-2 text-xs sm:text-sm font-semibold text-gray-700">
                Nome do Produto <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                name="nome"
                value={novoProduto.nome}
                onChange={handleChange}
                placeholder="Ex: Caderno 10 matérias"
                className="w-full px-4 py-2.5 sm:py-3 bg-gray-50/50 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all text-sm font-medium text-gray-800 placeholder-gray-400"
                required
              />
            </div>

            <div className="flex flex-col lg:col-span-1">
              <label className="mb-1 sm:mb-2 text-xs sm:text-sm font-semibold text-gray-700">
                Quantidade <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                min="0"
                step="1"
                name="quantidade"
                value={novoProduto.quantidade}
                onChange={handleChange}
                placeholder="Ex: 50"
                className="w-full px-4 py-2.5 sm:py-3 bg-gray-50/50 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all text-sm font-medium text-gray-800 placeholder-gray-400"
                required
              />
            </div>

            <div className="flex flex-col lg:col-span-1">
              <label className="mb-1 sm:mb-2 text-xs sm:text-sm font-semibold text-gray-700">
                Preço Unitário (R$) <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                inputMode="numeric"
                name="precoStr"
                value={novoProduto.precoStr}
                onChange={handleChange}
                placeholder="0,00"
                className="w-full px-4 py-2.5 sm:py-3 bg-gray-50/50 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all text-sm font-medium text-gray-800 placeholder-gray-400"
                required
              />
            </div>
          </div>

          <div className="mt-6 sm:mt-8 flex flex-col sm:flex-row justify-end gap-3 pt-5 sm:pt-6 border-t border-gray-100">
            <button
              type="submit"
              disabled={salvando}
              className={`w-full sm:w-auto px-8 sm:px-10 py-3 sm:py-3.5 text-white font-bold text-sm rounded-xl shadow-md transition-all flex items-center justify-center gap-2 ${
                salvando
                  ? 'bg-blue-400 cursor-not-allowed'
                  : 'bg-blue-600 hover:bg-blue-700 hover:-translate-y-0.5 cursor-pointer'
              }`}
            >
              {salvando ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Processando...
                </>
              ) : editandoId ? (
                'Atualizar Produto'
              ) : (
                'Adicionar ao Estoque'
              )}
            </button>
          </div>
        </form>
      )}

      {/* BUSCA E FILTRO */}
      <div className="flex flex-col sm:flex-row gap-3 w-full">
        <div className="flex-1 bg-white px-4 py-3 rounded-xl border border-gray-200 shadow-sm flex items-center gap-3">
          <Search className="w-4 h-4 text-gray-400 flex-shrink-0" />
          <input
            type="text"
            placeholder="Buscar produto pelo nome..."
            value={termoBusca}
            onChange={(e) => setTermoBusca(e.target.value)}
            className="w-full bg-transparent border-none focus:outline-none text-gray-800 font-medium placeholder-gray-400 text-sm"
          />
        </div>
        <button
          type="button"
          onClick={() => setApenasCriticos((prev) => !prev)}
          className={`px-5 py-3 rounded-xl font-bold text-sm border transition-all whitespace-nowrap flex items-center justify-center gap-2 cursor-pointer ${
            apenasCriticos
              ? 'bg-orange-50 text-orange-700 border-orange-300 shadow-sm'
              : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
          }`}
        >
          <AlertTriangle className="w-4 h-4" />
          {apenasCriticos ? 'Mostrando Estoque Baixo (≤ 5)' : 'Filtrar Estoque Baixo'}
        </button>
      </div>

      {/* LISTA / TABELA DE ESTOQUE */}
      {mostrarSkeleton ? (
        <SkeletonLista linhas={5} />
      ) : produtosFiltrados.length === 0 ? (
        <div className="bg-white rounded-2xl shadow-sm border border-dashed border-gray-200 p-10 sm:p-14 text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
            <Package className="w-7 h-7" />
          </div>
          <p className="text-gray-800 text-base sm:text-lg font-extrabold">
            {produtos.length === 0 ? 'Seu estoque está vazio' : 'Nenhum produto encontrado'}
          </p>
          <p className="text-gray-400 text-sm mt-1">
            {produtos.length === 0
              ? 'Cadastre seu primeiro item para controlar quantidades e valor imobilizado.'
              : 'Tente alterar os termos de busca ou desativar o filtro.'}
          </p>
        </div>
      ) : (
        <>
          {/* CARDS NO MOBILE */}
          <div className="md:hidden space-y-3">
            {produtosFiltrados.map((produto) => {
              const qtdSegura = limparNumero(produto.quantidade);
              const precoSeguro = limparNumero(produto.preco);
              const totalProduto = qtdSegura * precoSeguro;

              return (
                <div
                  key={produto.id}
                  className="bg-white rounded-2xl p-4 border border-gray-200 shadow-sm space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-extrabold text-gray-900 text-base truncate">{produto.nome}</p>
                      <p className="text-xs text-gray-400 font-medium mt-0.5">Add em {produto.dataCadastro}</p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-lg font-black text-xs whitespace-nowrap tabular-nums ${
                        qtdSegura <= 5
                          ? 'bg-red-100 text-red-700 ring-1 ring-red-200'
                          : 'bg-gray-100 text-gray-700'
                      }`}
                    >
                      {qtdSegura} un
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                    <div className="tabular-nums">
                      <p className="text-[11px] font-semibold text-gray-400">
                        Unit: <span className="text-gray-700 font-bold">{formatarMoeda(precoSeguro)}</span>
                      </p>
                      <p className="text-base font-black text-blue-700">{formatarMoeda(totalProduto)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleEditar(produto)}
                        disabled={processandoAcao}
                        className="px-3 py-2 bg-gray-100 text-gray-700 hover:bg-gray-200 rounded-xl text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <Pencil className="w-3.5 h-3.5" /> Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => setProdutoParaExcluir(produto)}
                        disabled={processandoAcao}
                        aria-label="Excluir produto"
                        className="p-2 text-red-500 bg-red-50 hover:bg-red-100 rounded-xl disabled:opacity-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* TABELA NO DESKTOP */}
          <div className="hidden md:block bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden w-full">
            <div className="overflow-x-auto w-full">
              <table className="min-w-full text-left border-collapse whitespace-nowrap">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100 text-xs uppercase tracking-widest text-gray-500 font-bold">
                    <th className="px-6 py-4">Produto</th>
                    <th className="px-6 py-4 text-center w-32">Estoque</th>
                    <th className="px-6 py-4 text-right w-40">Preço</th>
                    <th className="px-6 py-4 text-right w-40">Total</th>
                    <th className="px-6 py-4 text-center w-44">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {produtosFiltrados.map((produto) => {
                    const qtdSegura = limparNumero(produto.quantidade);
                    const precoSeguro = limparNumero(produto.preco);
                    const totalProduto = qtdSegura * precoSeguro;

                    return (
                      <tr key={produto.id} className="hover:bg-blue-50/40 transition-colors group">
                        <td className="px-6 py-4">
                          <span className="font-extrabold text-gray-900 text-base block">{produto.nome}</span>
                          <span className="text-xs font-medium text-gray-400 mt-0.5 block">
                            Add em {produto.dataCadastro}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <span
                            className={`px-3 py-1.5 rounded-lg font-black text-sm tabular-nums ${
                              qtdSegura <= 5
                                ? 'bg-red-100 text-red-700 ring-1 ring-red-200'
                                : 'bg-gray-100 text-gray-700'
                            }`}
                          >
                            {qtdSegura} un
                          </span>
                        </td>
                        <td className="px-6 py-4 font-semibold text-gray-600 text-right text-base tabular-nums">
                          {formatarMoeda(precoSeguro)}
                        </td>
                        <td className="px-6 py-4 font-black text-blue-700 text-right text-lg tabular-nums">
                          {formatarMoeda(totalProduto)}
                        </td>
                        <td className="px-6 py-4 text-center">
                          <div className="flex justify-center items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleEditar(produto)}
                              disabled={processandoAcao}
                              className="px-3.5 py-2 bg-gray-50 text-gray-700 hover:bg-gray-200 rounded-lg text-xs font-bold transition-colors disabled:opacity-50 border border-gray-200 flex items-center gap-1.5 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" /> Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => setProdutoParaExcluir(produto)}
                              disabled={processandoAcao}
                              className="p-2 text-red-400 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                              title="Excluir Produto"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}