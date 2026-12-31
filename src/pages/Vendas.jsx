import { useState, useContext, useCallback, useMemo } from 'react';
import {
  ShoppingCart,
  Plus,
  X,
  Pencil,
  Trash2,
  Loader2,
  Receipt,
  TrendingUp,
} from 'lucide-react';
import { AppContext } from '../utils/AppContext';
import {
  adicionarLinha,
  editarLinha,
  editarMultiplasLinhas,
  deletarLinha,
} from '../services/googleSheets';
import AlertaFlutuante from '../components/AlertaFlutuante';
import ModalConfirmacao from '../components/ModalConfirmacao';
import ProdutoVendaResumo from '../components/ProdutoVendaResumo';
import { SkeletonLista } from '../components/SkeletonLoader';
import {
  gerarId,
  limparNumero,
  aplicarMascaraMoeda,
  converterMoedaParaNumero,
  formatarMoeda,
  formatarDecimalBR,
  formatarCPFExibicao,
  obterDataHojeISO,
  obterDataHojeBR,
  formataDataBrasil,
  formataDataIso,
  converterDataBRParaTimestamp,
} from '../utils/formatters';
import { getFluxosDeCaixa, vendaEstaQuitada } from '../utils/financeiro';

export default function Vendas() {
  const {
    vendas,
    setVendas,
    clientes,
    produtos,
    setProdutos,
    tokenGoogle,
    idPlanilha,
    nomeLoja,
    carregandoDados,
  } = useContext(AppContext);

  const hoje = new Date();

  const [editandoId, setEditandoId] = useState(null);
  const [produtoAgrupadoOriginal, setProdutoAgrupadoOriginal] = useState(null);

  const [clienteSelecionado, setClienteSelecionado] = useState(null);
  const [termoBuscaCliente, setTermoBuscaCliente] = useState('');
  const [mostrarDropdownCliente, setMostrarDropdownCliente] = useState(false);

  const [carrinho, setCarrinho] = useState([]);
  const [prodAtual, setProdAtual] = useState('');
  const [qtdAtual, setQtdAtual] = useState('1');
  const [precoAtual, setPrecoAtual] = useState('');
  const [termoBuscaProduto, setTermoBuscaProduto] = useState('');
  const [mostrarDropdownProduto, setMostrarDropdownProduto] = useState(false);

  const [dataVenda, setDataVenda] = useState(() => obterDataHojeISO());
  const [formaPagamento, setFormaPagamento] = useState('Dinheiro');
  const [parcelasCartao, setParcelasCartao] = useState('1');
  const [parcelasCrediario, setParcelasCrediario] = useState('1');
  const [valorEntrada, setValorEntrada] = useState('');
  const [dataPrimeiraParcela, setDataPrimeiraParcela] = useState('');

  const [filtroMes, setFiltroMes] = useState(() => String(hoje.getMonth() + 1).padStart(2, '0'));
  const [filtroAno, setFiltroAno] = useState(() => String(hoje.getFullYear()));

  const [salvando, setSalvando] = useState(false);
  const [processandoAcao, setProcessandoAcao] = useState(false);
  const [modalConfirmacao, setModalConfirmacao] = useState(null);
  const [alerta, setAlerta] = useState({ visivel: false, mensagem: '', tipo: 'sucesso' });

  const mostrarAlerta = useCallback((mensagem, tipo = 'sucesso') => {
    setAlerta({ visivel: true, mensagem, tipo });
  }, []);
  const fecharAlerta = useCallback(() => {
    setAlerta((prev) => ({ ...prev, visivel: false }));
  }, []);

  const clientesFiltrados = useMemo(() => {
    const buscaLimpa = termoBuscaCliente.toLowerCase().trim();
    const buscaDigitos = termoBuscaCliente.replace(/\D/g, '');
    return clientes.filter((c) => {
      const nome = String(c.nome || '').toLowerCase();
      const cpfLimpo = String(c.cpf || '').replace(/\D/g, '');
      return nome.includes(buscaLimpa) || (buscaDigitos && cpfLimpo.includes(buscaDigitos));
    });
  }, [clientes, termoBuscaCliente]);

  const selecionarCliente = (cliente) => {
    if (cliente) {
      setClienteSelecionado(cliente);
      setTermoBuscaCliente(`${cliente.nome} (CPF: ${formatarCPFExibicao(cliente.cpf) || 'N/A'})`);
    } else {
      setClienteSelecionado(null);
      setTermoBuscaCliente('');
    }
    setMostrarDropdownCliente(false);
  };

  const produtosFiltrados = useMemo(() => {
    const busca = termoBuscaProduto.toLowerCase().trim();
    return produtos.filter((p) => String(p.nome || '').toLowerCase().includes(busca));
  }, [produtos, termoBuscaProduto]);

  const selecionarProduto = (produto) => {
    if (produto) {
      setProdAtual(produto.nome);
      setPrecoAtual(formatarDecimalBR(produto.preco));
      setTermoBuscaProduto(produto.nome);
    } else {
      setProdAtual(termoBuscaProduto);
      setPrecoAtual('');
    }
    setMostrarDropdownProduto(false);
  };

  const adicionarAoCarrinho = () => {
    if (!prodAtual.trim() || !qtdAtual || !precoAtual) {
      mostrarAlerta('Preencha o Nome, Qtd e Valor do produto para adicionar.', 'erro');
      return;
    }
    const q = Number(qtdAtual);
    const p = converterMoedaParaNumero(precoAtual);

    if (Number.isNaN(q) || q <= 0 || p < 0) {
      mostrarAlerta('Quantidade ou preço inválidos.', 'erro');
      return;
    }

    const nomeLimpo = prodAtual.trim();
    const indexExistente = carrinho.findIndex(
      (item) => item.produto === nomeLimpo && item.valorUnitario === p
    );

    if (indexExistente >= 0) {
      const novoCarrinho = carrinho.map((item, idx) =>
        idx === indexExistente
          ? { ...item, quantidade: item.quantidade + q, total: (item.quantidade + q) * p }
          : item
      );
      setCarrinho(novoCarrinho);
    } else {
      setCarrinho((prev) => [
        ...prev,
        {
          idTemp: gerarId(),
          produto: nomeLimpo,
          quantidade: q,
          valorUnitario: p,
          total: q * p,
        },
      ]);
    }

    setProdAtual('');
    setQtdAtual('1');
    setPrecoAtual('');
    setTermoBuscaProduto('');
  };

  const removerDoCarrinho = (idTemp) => {
    setCarrinho((prev) => prev.filter((item) => item.idTemp !== idTemp));
  };

  const totalVendaAtual = carrinho.reduce((acc, item) => acc + item.total, 0);

  const atualizarEstoqueEmLote = async (diferencasPorNome) => {
    const atualizacoesSheet = [];
    const novasQuantidadesPorId = new Map();

    for (const [nomeProduto, diferencaQtd] of Object.entries(diferencasPorNome)) {
      if (!diferencaQtd) continue;
      const prod = produtos.find((p) => p.nome === nomeProduto);
      if (prod) {
        const novaQtd = limparNumero(prod.quantidade) + diferencaQtd;
        novasQuantidadesPorId.set(String(prod.id), novaQtd);
        atualizacoesSheet.push({
          id: prod.id,
          valores: [prod.id, prod.dataCadastro, prod.nome, novaQtd, prod.preco],
        });
      }
    }

    if (atualizacoesSheet.length === 0) return true;

    const sucesso =
      atualizacoesSheet.length === 1
        ? await editarLinha(
            tokenGoogle,
            idPlanilha,
            'Estoque',
            atualizacoesSheet[0].id,
            atualizacoesSheet[0].valores
          )
        : await editarMultiplasLinhas(tokenGoogle, idPlanilha, 'Estoque', atualizacoesSheet);

    if (sucesso && !sucesso.error) {
      setProdutos((prev) =>
        prev.map((p) =>
          novasQuantidadesPorId.has(String(p.id))
            ? { ...p, quantidade: novasQuantidadesPorId.get(String(p.id)) }
            : p
        )
      );
      return true;
    }
    return false;
  };

  const cancelarEdicao = () => {
    setEditandoId(null);
    setProdutoAgrupadoOriginal(null);
    setClienteSelecionado(null);
    setTermoBuscaCliente('');
    setCarrinho([]);
    setProdAtual('');
    setQtdAtual('1');
    setPrecoAtual('');
    setTermoBuscaProduto('');
    setDataVenda(obterDataHojeISO());
    setFormaPagamento('Dinheiro');
    setParcelasCartao('1');
    setParcelasCrediario('1');
    setValorEntrada('');
    setDataPrimeiraParcela('');
  };

  const efetivarSalvamentoVenda = async (resumoEstoqueParaAbater) => {
    setSalvando(true);
    const valorEntradaNumerico = converterMoedaParaNumero(valorEntrada);
    const vendaAntiga = editandoId ? vendas.find((v) => String(v.id) === String(editandoId)) : null;

    const nomeProdutoAgrupado =
      editandoId && produtoAgrupadoOriginal
        ? produtoAgrupadoOriginal
        : carrinho.map((item) => `${item.quantidade}x ${item.produto}`).join(' | ');

    const quantidadeAgrupada =
      editandoId && produtoAgrupadoOriginal ? 1 : carrinho.length === 1 ? carrinho[0].quantidade : 1;

    const valorUnitarioAgrupado =
      editandoId && produtoAgrupadoOriginal
        ? totalVendaAtual
        : carrinho.length === 1
          ? carrinho[0].valorUnitario
          : totalVendaAtual;

    const totalAgrupado = totalVendaAtual;
    const numParcelas =
      formaPagamento === 'Cartão'
        ? parcelasCartao
        : formaPagamento === 'Crediário'
          ? parcelasCrediario
          : '-';

    let pago = formaPagamento === 'Crediário' ? 'NÃO' : 'SIM';
    if (
      editandoId &&
      vendaAntiga &&
      formaPagamento === 'Crediário' &&
      vendaAntiga.formaPagamento === 'Crediário' &&
      String(vendaAntiga.parcelasCartao) === String(numParcelas)
    ) {
      pago = vendaAntiga.statusPago || 'NÃO';
    }

    const idParaSalvar = editandoId ? String(editandoId) : gerarId();
    const dataFormatada = formataDataBrasil(dataVenda);
    const dataPrimeiraParcelaBR =
      formaPagamento === 'Crediário' ? formataDataBrasil(dataPrimeiraParcela) : '-';

    const arrayDadosSheet = [
      idParaSalvar,
      dataFormatada,
      nomeProdutoAgrupado,
      quantidadeAgrupada,
      valorUnitarioAgrupado,
      totalAgrupado,
      clienteSelecionado ? String(clienteSelecionado.id) : 'AVULSO',
      formaPagamento,
      numParcelas,
      formaPagamento === 'Crediário' ? valorEntradaNumerico : 0,
      dataPrimeiraParcelaBR,
      pago,
    ];

    const salvo = editandoId
      ? await editarLinha(tokenGoogle, idPlanilha, 'Vendas', idParaSalvar, arrayDadosSheet)
      : await adicionarLinha(tokenGoogle, idPlanilha, 'Vendas', arrayDadosSheet);

    if (!salvo || salvo.error) {
      mostrarAlerta('Erro ao salvar a venda no Google Drive. Nenhuma alteração foi aplicada.', 'erro');
      setSalvando(false);
      return;
    }

    let estoqueOk = true;
    if (!editandoId) {
      const deltas = {};
      for (const [nomeProd, qtd] of Object.entries(resumoEstoqueParaAbater)) {
        deltas[nomeProd] = -qtd;
      }
      estoqueOk = await atualizarEstoqueEmLote(deltas);
    }

    const novoRegistro = {
      id: idParaSalvar,
      data: dataFormatada,
      produto: nomeProdutoAgrupado,
      quantidade: quantidadeAgrupada,
      valorUnitario: valorUnitarioAgrupado,
      total: totalAgrupado,
      clienteId: clienteSelecionado ? String(clienteSelecionado.id) : 'AVULSO',
      formaPagamento,
      parcelasCartao: numParcelas,
      valorEntrada: formaPagamento === 'Crediário' ? valorEntradaNumerico : 0,
      dataPrimeiraParcela: dataPrimeiraParcelaBR,
      statusPago: pago,
    };

    if (editandoId) {
      setVendas((prev) => prev.map((v) => (String(v.id) === String(editandoId) ? novoRegistro : v)));
      mostrarAlerta('Venda atualizada com sucesso!');
    } else {
      setVendas((prev) => [...prev, novoRegistro]);
      mostrarAlerta(
        estoqueOk
          ? 'Venda registrada e estoque atualizado!'
          : 'Venda registrada, mas houve falha ao atualizar o estoque no Drive.',
        estoqueOk ? 'sucesso' : 'aviso'
      );
    }

    cancelarEdicao();
    setSalvando(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    fecharAlerta();

    if (carrinho.length === 0) {
      mostrarAlerta('O carrinho está vazio! Adicione produtos antes de finalizar.', 'erro');
      return;
    }
    if (!dataVenda) {
      mostrarAlerta('A data da venda é obrigatória.', 'erro');
      return;
    }

    const valorEntradaNumerico = converterMoedaParaNumero(valorEntrada);

    if (formaPagamento === 'Crediário') {
      if (!clienteSelecionado) {
        mostrarAlerta('Vendas no Crediário exigem um Cliente vinculado!', 'erro');
        return;
      }
      if (!dataPrimeiraParcela) {
        mostrarAlerta('Defina a data de vencimento da 1ª parcela.', 'erro');
        return;
      }
      if (valorEntradaNumerico < 0) {
        mostrarAlerta('O valor de entrada não pode ser negativo!', 'erro');
        return;
      }
      if (valorEntradaNumerico >= totalVendaAtual) {
        mostrarAlerta('A entrada não pode quitar 100% da venda.', 'erro');
        return;
      }
    }

    if (!tokenGoogle || !idPlanilha) {
      mostrarAlerta('Acesso negado: Faça login com o Google.', 'erro');
      return;
    }

    const resumoEstoqueParaAbater = {};
    carrinho.forEach((item) => {
      if (!resumoEstoqueParaAbater[item.produto]) resumoEstoqueParaAbater[item.produto] = 0;
      resumoEstoqueParaAbater[item.produto] += item.quantidade;
    });

    if (!editandoId) {
      const alertasEstoque = [];
      for (const nomeProd of Object.keys(resumoEstoqueParaAbater)) {
        const prodEstoque = produtos.find((p) => p.nome === nomeProd);
        const qtdRequerida = resumoEstoqueParaAbater[nomeProd];
        if (prodEstoque && limparNumero(prodEstoque.quantidade) < qtdRequerida) {
          alertasEstoque.push(`• "${nomeProd}": disponível ${prodEstoque.quantidade}x, vendendo ${qtdRequerida}x`);
        }
      }

      if (alertasEstoque.length > 0) {
        setModalConfirmacao({
          tipo: 'estoque-insuficiente',
          titulo: 'Estoque insuficiente',
          mensagem: `Os seguintes itens ficarão com estoque negativo:\n${alertasEstoque.join('\n')}\n\nDeseja prosseguir com a venda?`,
          textoConfirmar: 'Prosseguir venda',
          variante: 'aviso',
          payload: resumoEstoqueParaAbater,
        });
        return;
      }
    }

    await efetivarSalvamentoVenda(resumoEstoqueParaAbater);
  };

  const handleEditar = (venda) => {
    const clienteObj = clientes.find((c) => String(c.id) === String(venda.clienteId));
    setClienteSelecionado(clienteObj || null);
    setTermoBuscaCliente(
      clienteObj ? `${clienteObj.nome} (CPF: ${formatarCPFExibicao(clienteObj.cpf) || 'N/A'})` : ''
    );

    const textoProduto = String(venda.produto || '');
    const isAgrupada = textoProduto.includes('|');
    if (isAgrupada) {
      setProdutoAgrupadoOriginal(textoProduto);
      setCarrinho([
        {
          idTemp: venda.id,
          produto: textoProduto.replace(/ \| /g, ', '),
          quantidade: 1,
          valorUnitario: limparNumero(venda.total),
          total: limparNumero(venda.total),
        },
      ]);
    } else {
      setProdutoAgrupadoOriginal(null);
      const nomeLimpo = textoProduto.replace(/^\d+x\s/, '');
      const qtd = limparNumero(venda.quantidade) || 1;
      const unit = limparNumero(venda.valorUnitario);
      setCarrinho([
        {
          idTemp: venda.id,
          produto: nomeLimpo,
          quantidade: qtd,
          valorUnitario: unit,
          total: qtd * unit,
        },
      ]);
    }

    setDataVenda(formataDataIso(venda.data));
    setFormaPagamento(venda.formaPagamento || 'Dinheiro');
    setParcelasCartao(venda.formaPagamento === 'Cartão' ? String(venda.parcelasCartao || '1') : '1');
    setParcelasCrediario(venda.formaPagamento === 'Crediário' ? String(venda.parcelasCartao || '1') : '1');

    setValorEntrada(venda.valorEntrada ? formatarDecimalBR(venda.valorEntrada) : '');
    setDataPrimeiraParcela(formataDataIso(venda.dataPrimeiraParcela));

    setEditandoId(venda.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const executarConfirmacaoModal = async () => {
    if (!modalConfirmacao) return;

    if (modalConfirmacao.tipo === 'estoque-insuficiente') {
      const resumo = modalConfirmacao.payload;
      setModalConfirmacao(null);
      await efetivarSalvamentoVenda(resumo);
      return;
    }

    if (modalConfirmacao.tipo === 'excluir-venda') {
      const vendaExcluida = modalConfirmacao.payload;
      setProcessandoAcao(true);
      const sucesso = await deletarLinha(tokenGoogle, idPlanilha, 'Vendas', vendaExcluida.id);

      if (sucesso && !sucesso.error) {
        setVendas((prev) => prev.filter((v) => String(v.id) !== String(vendaExcluida.id)));
        const textoProduto = String(vendaExcluida?.produto || '');
        setProcessandoAcao(false);

        if (!textoProduto.includes('|')) {
          setModalConfirmacao({
            tipo: 'devolver-estoque',
            titulo: 'Devolver itens ao estoque?',
            mensagem: `Venda removida! Deseja devolver as ${vendaExcluida.quantidade} unidades de "${textoProduto.replace(/^\d+x\s/, '')}" ao estoque?`,
            textoConfirmar: 'Sim, devolver',
            textoCancelar: 'Não devolver',
            variante: 'primario',
            payload: vendaExcluida,
          });
        } else {
          setModalConfirmacao(null);
          mostrarAlerta('Venda removida definitivamente.');
        }
      } else {
        setProcessandoAcao(false);
        setModalConfirmacao(null);
        mostrarAlerta('Erro ao remover a venda no Google Drive.', 'erro');
      }
      return;
    }

    if (modalConfirmacao.tipo === 'devolver-estoque') {
      const vendaExcluida = modalConfirmacao.payload;
      setProcessandoAcao(true);
      const nomeLimpo = String(vendaExcluida.produto || '').replace(/^\d+x\s/, '');
      await atualizarEstoqueEmLote({ [nomeLimpo]: limparNumero(vendaExcluida.quantidade) });
      setProcessandoAcao(false);
      setModalConfirmacao(null);
      mostrarAlerta('Itens devolvidos ao estoque com sucesso!');
    }
  };

  const getNomeCliente = (id) => {
    if (id === 'AVULSO' || !id) return 'Venda Avulsa';
    const c = clientes.find((cli) => String(cli.id) === String(id));
    return c ? c.nome : 'Desconhecido';
  };

  const anosDisponiveis = useMemo(
    () =>
      [
        ...new Set([
          ...vendas.map((v) => v.data?.split('/')[2]).filter(Boolean),
          String(new Date().getFullYear()),
        ]),
      ].sort((a, b) => Number(b) - Number(a)),
    [vendas]
  );

  const vendasFiltradasDaTabela = useMemo(() => {
    return vendas
      .filter((v) => {
        if (!v.data || !String(v.data).includes('/')) return false;
        const [, vMes, vAno] = String(v.data).split('/');
        return vMes === filtroMes && vAno === filtroAno;
      })
      .sort((a, b) => {
        const diffData = converterDataBRParaTimestamp(b.data) - converterDataBRParaTimestamp(a.data);
        return diffData !== 0 ? diffData : String(b.id).localeCompare(String(a.id));
      });
  }, [vendas, filtroMes, filtroAno]);

  const { totalArrecadadoMes, totalHoje, qtdVendasHoje } = useMemo(() => {
    const hojeBR = obterDataHojeBR();
    let totalMes = 0;
    let valorHoje = 0;
    let qtdHoje = 0;

    vendas.forEach((v) => {
      if (v.data === hojeBR) {
        qtdHoje += 1;
        valorHoje += limparNumero(v.total);
      }
      getFluxosDeCaixa(v).forEach((fluxo) => {
        if (!fluxo.data || !String(fluxo.data).includes('/')) return;
        const [, fMes, fAno] = String(fluxo.data).split('/');
        if (fMes === filtroMes && fAno === filtroAno) {
          totalMes += fluxo.valor;
        }
      });
    });
    return { totalArrecadadoMes: totalMes, totalHoje: valorHoje, qtdVendasHoje: qtdHoje };
  }, [vendas, filtroMes, filtroAno]);

  const entradaAtual = converterMoedaParaNumero(valorEntrada);
  const parcelasCrediarioAtual = Number(parcelasCrediario) || 1;
  const valorParcelaAtual =
    totalVendaAtual > entradaAtual
      ? Math.round(((totalVendaAtual - entradaAtual) / parcelasCrediarioAtual) * 100) / 100
      : 0;

  const mostrarSkeleton = carregandoDados && vendas.length === 0;

  return (
    <div className="font-sans relative max-w-7xl mx-auto space-y-6 sm:space-y-8 p-4 sm:p-6 lg:p-8 w-full">
      {alerta.visivel && (
        <AlertaFlutuante mensagem={alerta.mensagem} tipo={alerta.tipo} onClose={fecharAlerta} />
      )}

      <ModalConfirmacao
        aberto={Boolean(modalConfirmacao)}
        titulo={modalConfirmacao?.titulo}
        mensagem={modalConfirmacao?.mensagem}
        textoConfirmar={modalConfirmacao?.textoConfirmar}
        textoCancelar={modalConfirmacao?.textoCancelar || 'Cancelar'}
        variante={modalConfirmacao?.variante}
        carregando={processandoAcao}
        onConfirmar={executarConfirmacaoModal}
        onCancelar={() => {
          if (modalConfirmacao?.tipo === 'devolver-estoque') {
            mostrarAlerta('Venda removida definitivamente.');
          }
          setModalConfirmacao(null);
        }}
      />

      {/* HEADER PAGE */}
      <div className="bg-white p-5 sm:p-8 rounded-2xl shadow-sm border border-gray-100 flex flex-col md:flex-row justify-between md:items-center gap-4 w-full">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">PDV / Lançamentos</h2>
          <p className="text-sm sm:text-base text-gray-500 mt-1">Registre as saídas da {nomeLoja}</p>
        </div>

        <div className="bg-emerald-50 px-5 py-3 rounded-xl border border-emerald-200 shadow-sm flex items-center gap-3.5 w-full md:w-auto">
          <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center flex-shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] sm:text-xs text-emerald-800 font-bold uppercase tracking-widest">
              Vendas Hoje ({qtdVendasHoje})
            </p>
            <p className="text-xl sm:text-2xl font-black text-emerald-700 tabular-nums">
              {formatarMoeda(totalHoje)}
            </p>
          </div>
        </div>
      </div>

      {/* FORMULÁRIO DE CHECKOUT (overflow-visible para não cortar os dropdowns!) */}
      <form
        onSubmit={handleSubmit}
        className={`bg-white p-5 sm:p-8 rounded-2xl border shadow-lg transition-all duration-300 w-full overflow-visible ${
          editandoId ? 'border-amber-300 ring-4 ring-amber-50' : 'border-blue-100 shadow-blue-50/20'
        }`}
      >
        <div className="flex justify-between items-center mb-6 border-b border-gray-100 pb-3">
          <h3 className="text-lg sm:text-xl font-bold text-gray-800 flex items-center gap-2.5">
            {editandoId ? (
              <>
                <Pencil className="w-5 h-5 text-amber-500" /> Modo de Edição de Venda
              </>
            ) : (
              <>
                <ShoppingCart className="w-5 h-5 text-blue-600" /> Novo Checkout
              </>
            )}
          </h3>
          {editandoId && (
            <button
              type="button"
              onClick={cancelarEdicao}
              className="text-sm text-red-500 hover:text-red-700 hover:underline font-bold transition-colors cursor-pointer"
            >
              Cancelar Edição
            </button>
          )}
        </div>

        {/* SEÇÃO 1: CLIENTE */}
        <h4 className="text-sm sm:text-base font-bold text-gray-800 mb-3 bg-gray-50 p-2 rounded-lg inline-block px-4">
          1. Identificação do Cliente
        </h4>
        <div className="mb-8 w-full">
          {clienteSelecionado ? (
            <div className="flex justify-between items-center bg-blue-50/50 p-4 rounded-xl border border-blue-100 w-full sm:w-1/2">
              <div>
                <p className="font-extrabold text-blue-900">{clienteSelecionado.nome}</p>
                <p className="text-xs font-medium text-blue-700 mt-1">
                  CPF: {formatarCPFExibicao(clienteSelecionado.cpf) || 'Não informado'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => selecionarCliente(null)}
                className="text-xs font-bold px-3 py-1.5 bg-white border border-blue-200 text-red-500 rounded-lg shadow-sm hover:bg-red-50 transition-colors cursor-pointer"
              >
                Remover
              </button>
            </div>
          ) : (
            <div className="relative w-full sm:w-1/2">
              <input
                type="text"
                placeholder="Buscar cliente por Nome ou CPF (Opcional)..."
                value={termoBuscaCliente}
                onChange={(e) => {
                  setTermoBuscaCliente(e.target.value);
                  setMostrarDropdownCliente(true);
                }}
                onFocus={() => setMostrarDropdownCliente(true)}
                className="w-full px-4 py-3 bg-gray-50/50 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all text-sm font-medium placeholder-gray-400"
              />
              {mostrarDropdownCliente && (
                <div className="fixed inset-0 z-10" onClick={() => setMostrarDropdownCliente(false)}></div>
              )}
              {mostrarDropdownCliente && (
                <ul className="absolute z-30 w-full bg-white border border-gray-200 shadow-xl max-h-60 overflow-y-auto rounded-xl mt-1 divide-y divide-gray-50">
                  <li
                    className="px-5 py-3 hover:bg-gray-50 cursor-pointer text-gray-500 italic text-sm"
                    onClick={() => selecionarCliente(null)}
                  >
                    -- Venda Avulsa (Sem Cadastro) --
                  </li>
                  {clientesFiltrados.map((c) => (
                    <li
                      key={c.id}
                      className="px-5 py-3 hover:bg-blue-50 cursor-pointer transition-colors"
                      onClick={() => selecionarCliente(c)}
                    >
                      <div className="font-bold text-gray-800 text-sm truncate">{c.nome}</div>
                      <div className="text-[11px] text-gray-500 mt-0.5">
                        CPF: {formatarCPFExibicao(c.cpf) || 'N/A'}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* SEÇÃO 2: CARRINHO */}
        <h4 className="text-sm sm:text-base font-bold text-gray-800 mb-3 bg-gray-50 p-2 rounded-lg inline-block px-4">
          2. Produtos do Carrinho
        </h4>

        {!editandoId && (
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 mb-4 w-full bg-blue-50/30 p-4 rounded-xl border border-blue-50">
            <div className="sm:col-span-6 relative w-full">
              <label className="mb-1 text-xs font-semibold text-gray-600 block">Produto</label>
              <input
                type="text"
                placeholder="Buscar produto..."
                value={termoBuscaProduto}
                onChange={(e) => {
                  setTermoBuscaProduto(e.target.value);
                  setProdAtual(e.target.value);
                  setMostrarDropdownProduto(true);
                }}
                onFocus={() => setMostrarDropdownProduto(true)}
                className="w-full px-4 py-2.5 bg-white rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all text-sm font-medium placeholder-gray-400"
              />
              {mostrarDropdownProduto && (
                <div className="fixed inset-0 z-10" onClick={() => setMostrarDropdownProduto(false)}></div>
              )}
              {mostrarDropdownProduto && (
                <ul className="absolute z-30 w-full bg-white border border-gray-200 shadow-xl max-h-60 overflow-y-auto rounded-xl mt-1 divide-y divide-gray-50">
                  <li
                    className="px-4 py-2.5 hover:bg-gray-50 cursor-pointer text-gray-500 italic text-xs"
                    onClick={() => selecionarProduto(null)}
                  >
                    -- Digitar Manualmente --
                  </li>
                  {produtosFiltrados.map((p) => (
                    <li
                      key={p.id}
                      className="px-4 py-2.5 hover:bg-blue-50 cursor-pointer flex justify-between items-center gap-2"
                      onClick={() => selecionarProduto(p)}
                    >
                      <span className="font-bold text-gray-800 text-xs sm:text-sm truncate">{p.nome}</span>
                      <span className="text-[10px] font-bold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-md whitespace-nowrap tabular-nums">
                        Qtd: {p.quantidade} | {formatarMoeda(p.preco)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="sm:col-span-2 w-full">
              <label className="mb-1 text-xs font-semibold text-gray-600 block">Qtd.</label>
              <input
                type="number"
                min="1"
                value={qtdAtual}
                onChange={(e) => setQtdAtual(e.target.value)}
                className="w-full px-4 py-2.5 bg-white rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 text-sm font-medium"
              />
            </div>

            <div className="sm:col-span-2 w-full">
              <label className="mb-1 text-xs font-semibold text-gray-600 block">Unit. (R$)</label>
              <input
                type="text"
                inputMode="numeric"
                value={precoAtual}
                onChange={(e) => setPrecoAtual(aplicarMascaraMoeda(e.target.value))}
                placeholder="0,00"
                className="w-full px-4 py-2.5 bg-white rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 text-sm font-medium"
              />
            </div>

            <div className="sm:col-span-2 flex items-end w-full">
              <button
                type="button"
                onClick={adicionarAoCarrinho}
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm rounded-xl shadow-sm transition-all hover:-translate-y-0.5 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Add
              </button>
            </div>
          </div>
        )}

        <div className="mb-8 w-full">
          {carrinho.length === 0 ? (
            <div className="p-8 text-center bg-gray-50 border border-dashed border-gray-200 rounded-xl">
              <ShoppingCart className="w-8 h-8 text-gray-300 mx-auto mb-2" />
              <p className="text-gray-400 font-medium text-sm">O carrinho está vazio.</p>
            </div>
          ) : (
            <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
              <ul className="divide-y divide-gray-100">
                {carrinho.map((item) => (
                  <li
                    key={item.idTemp}
                    className="p-3 sm:p-4 flex justify-between items-center bg-white hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-center gap-3 w-[60%]">
                      <span className="bg-blue-100 text-blue-700 font-black text-[10px] sm:text-xs px-2 sm:px-2.5 py-1 rounded-lg tabular-nums">
                        {item.quantidade}x
                      </span>
                      <div className="truncate">
                        <p className="font-extrabold text-gray-900 text-sm sm:text-base truncate">{item.produto}</p>
                        <p className="text-[10px] sm:text-xs text-gray-500 font-medium tabular-nums">
                          {formatarMoeda(item.valorUnitario)} un.
                          {editandoId && produtoAgrupadoOriginal ? ' (Itens preservados na edição)' : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-end gap-3 sm:gap-4 w-[40%]">
                      <span className="font-black text-gray-900 text-sm sm:text-lg truncate tabular-nums">
                        {formatarMoeda(item.total)}
                      </span>
                      {!editandoId && (
                        <button
                          type="button"
                          onClick={() => removerDoCarrinho(item.idTemp)}
                          aria-label="Remover item"
                          className="text-red-400 hover:text-red-600 bg-red-50 hover:bg-red-100 p-1.5 sm:p-2 rounded-lg transition-colors flex-shrink-0 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
              <div className="bg-gray-50 p-3 sm:p-4 flex justify-between items-center border-t border-gray-200">
                <span className="font-bold text-gray-500 uppercase tracking-widest text-[10px] sm:text-xs">
                  Subtotal do Carrinho
                </span>
                <span className="font-black text-blue-700 text-xl sm:text-2xl tabular-nums">
                  {formatarMoeda(totalVendaAtual)}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* SEÇÃO 3: PAGAMENTO */}
        <h4 className="text-sm sm:text-base font-bold text-gray-800 mb-3 bg-gray-50 p-2 rounded-lg inline-block px-4">
          3. Condições de Pagamento
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 w-full">
          <div className="flex flex-col w-full">
            <label className="mb-2 text-xs sm:text-sm font-semibold text-gray-700">
              Data da Venda <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              name="dataVenda"
              value={dataVenda}
              onChange={(e) => setDataVenda(e.target.value)}
              className="w-full px-4 py-3 bg-gray-50/50 rounded-xl border border-gray-200 focus:ring-2 focus:ring-green-500 text-sm font-medium"
              required
            />
          </div>

          <div className="flex flex-col w-full">
            <label className="mb-2 text-xs sm:text-sm font-semibold text-gray-700">Modalidade</label>
            <select
              value={formaPagamento}
              onChange={(e) => setFormaPagamento(e.target.value)}
              className="w-full px-4 py-3 bg-gray-50/50 rounded-xl border border-gray-200 focus:ring-2 focus:ring-green-500 text-sm font-extrabold text-green-700"
            >
              <option value="Dinheiro">Dinheiro</option>
              <option value="Pix">Pix</option>
              <option value="Cartão">Cartão</option>
              <option value="Crediário">Crediário (Fiado)</option>
            </select>
          </div>

          {formaPagamento === 'Cartão' && (
            <div className="flex flex-col w-full">
              <label className="mb-2 text-xs sm:text-sm font-semibold text-gray-700">Parcelas</label>
              <select
                value={parcelasCartao}
                onChange={(e) => setParcelasCartao(e.target.value)}
                className="w-full px-4 py-3 bg-gray-50/50 rounded-xl border border-gray-200 text-sm font-medium"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((num) => (
                  <option key={num} value={num}>
                    {num}x {num === 1 ? '(À vista)' : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          {formaPagamento === 'Crediário' && (
            <>
              <div className="flex flex-col w-full">
                <label className="mb-2 text-xs sm:text-sm font-semibold text-gray-700">Parcelas</label>
                <select
                  value={parcelasCrediario}
                  onChange={(e) => setParcelasCrediario(e.target.value)}
                  className="w-full px-4 py-3 bg-amber-50/50 rounded-xl border border-amber-200 focus:ring-2 focus:ring-amber-500 text-sm font-medium"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((num) => (
                    <option key={num} value={num}>
                      {num}x
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col w-full">
                <label className="mb-2 text-xs sm:text-sm font-semibold text-gray-700">Entrada (R$)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={valorEntrada}
                  onChange={(e) => setValorEntrada(aplicarMascaraMoeda(e.target.value))}
                  placeholder="0,00"
                  className="w-full px-4 py-3 bg-amber-50/50 rounded-xl border border-amber-200 text-sm font-medium"
                />
              </div>
              <div className="flex flex-col sm:col-span-2 lg:col-span-1 w-full">
                <label className="mb-2 text-xs sm:text-sm font-semibold text-gray-700">
                  Venc. 1ª Parcela <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  value={dataPrimeiraParcela}
                  onChange={(e) => setDataPrimeiraParcela(e.target.value)}
                  className="w-full px-4 py-3 bg-amber-50/50 rounded-xl border border-amber-200 text-sm font-medium"
                />
              </div>
            </>
          )}
        </div>

        {/* RODAPÉ DO FORMULÁRIO */}
        <div className="mt-8 flex flex-col md:flex-row items-center justify-between border-t border-gray-100 pt-6 sm:pt-8 gap-4 sm:gap-6 w-full">
          <div className="text-base text-gray-500 text-center md:text-left font-semibold w-full md:w-auto">
            {formaPagamento === 'Crediário' && totalVendaAtual > 0 && (
              <div className="mb-4 md:mb-0 p-4 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-900 shadow-sm text-left w-full">
                <p className="font-extrabold mb-2 uppercase tracking-widest text-[11px] text-amber-700 flex items-center gap-1.5">
                  <Receipt className="w-3.5 h-3.5" /> Resumo do Fiado
                </p>
                <div className="flex justify-between items-center mb-1 gap-4">
                  <span className="font-medium">Entrada recebida:</span>
                  <span className="font-black tabular-nums">{formatarMoeda(entradaAtual)}</span>
                </div>
                <div className="flex justify-between items-center gap-4">
                  <span className="font-medium">Restante parcelado:</span>
                  <span className="font-black text-red-600 truncate tabular-nums">
                    {parcelasCrediarioAtual}x de {formatarMoeda(valorParcelaAtual > 0 ? valorParcelaAtual : 0)}
                  </span>
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={salvando || carrinho.length === 0}
            className={`w-full md:w-auto px-8 sm:px-12 py-4 text-white text-base sm:text-lg font-bold rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 ${
              salvando
                ? 'bg-gray-400 cursor-wait'
                : carrinho.length === 0
                  ? 'bg-gray-300 cursor-not-allowed shadow-none'
                  : editandoId
                    ? 'bg-amber-500 hover:bg-amber-600 sm:hover:-translate-y-0.5 cursor-pointer'
                    : 'bg-emerald-600 hover:bg-emerald-700 sm:hover:-translate-y-0.5 cursor-pointer'
            }`}
          >
            {salvando ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" /> Processando...
              </>
            ) : editandoId ? (
              'Atualizar Venda'
            ) : (
              'Concluir Venda'
            )}
          </button>
        </div>
      </form>

      {/* HISTÓRICO DE VENDAS */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-4 mt-10 sm:mt-12 gap-4 w-full">
        <h3 className="text-xl sm:text-2xl font-extrabold text-gray-900">Histórico de Saídas</h3>

        <div className="flex flex-col sm:flex-row space-y-3 sm:space-y-0 sm:space-x-3 w-full md:w-auto">
          <div className="flex items-center justify-between sm:justify-start space-x-3 bg-emerald-50 px-4 sm:px-5 py-2.5 rounded-xl border border-emerald-200 shadow-sm w-full sm:w-auto">
            <span className="text-emerald-800 font-bold text-xs sm:text-sm">Caixa Mensal:</span>
            <span className="text-emerald-700 font-black text-base sm:text-lg tabular-nums">
              {formatarMoeda(totalArrecadadoMes)}
            </span>
          </div>
          <div className="flex gap-2 w-full sm:w-auto">
            <select
              value={filtroMes}
              onChange={(e) => setFiltroMes(e.target.value)}
              className="w-full sm:w-auto flex-1 bg-white border border-gray-200 text-gray-700 text-sm rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 px-3 sm:px-4 py-2.5 font-bold shadow-sm cursor-pointer"
            >
              <option value="01">Jan</option>
              <option value="02">Fev</option>
              <option value="03">Mar</option>
              <option value="04">Abr</option>
              <option value="05">Mai</option>
              <option value="06">Jun</option>
              <option value="07">Jul</option>
              <option value="08">Ago</option>
              <option value="09">Set</option>
              <option value="10">Out</option>
              <option value="11">Nov</option>
              <option value="12">Dez</option>
            </select>
            <select
              value={filtroAno}
              onChange={(e) => setFiltroAno(e.target.value)}
              className="w-full sm:w-auto flex-1 bg-white border border-gray-200 text-gray-700 text-sm rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 px-3 sm:px-4 py-2.5 font-bold shadow-sm cursor-pointer"
            >
              {anosDisponiveis.map((ano) => (
                <option key={ano} value={ano}>
                  {ano}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {mostrarSkeleton ? (
        <SkeletonLista linhas={5} />
      ) : vendasFiltradasDaTabela.length === 0 ? (
        <div className="bg-white rounded-2xl shadow-sm border border-dashed border-gray-200 p-10 text-center text-gray-400 font-medium text-sm sm:text-base">
          Nenhuma venda encontrada no filtro selecionado.
        </div>
      ) : (
        <>
          {/* CARDS NO MOBILE */}
          <div className="md:hidden space-y-3">
            {vendasFiltradasDaTabela.map((venda) => {
              const pendente = venda.formaPagamento === 'Crediário' && !vendaEstaQuitada(venda);
              return (
                <div
                  key={venda.id}
                  className="bg-white rounded-2xl p-4 border border-gray-200 shadow-sm space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                        <span className="text-xs font-bold text-gray-400">{venda.data}</span>
                        <span
                          className={`px-2 py-0.5 text-[10px] font-bold rounded-md ${
                            venda.formaPagamento === 'Crediário'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {venda.formaPagamento}
                          {venda.formaPagamento === 'Cartão' || venda.formaPagamento === 'Crediário'
                            ? ` (${venda.parcelasCartao || 1}x)`
                            : ''}
                        </span>
                        {pendente && (
                          <span className="text-[9px] font-bold text-red-600 bg-red-50 border border-red-100 px-1.5 py-0.5 rounded uppercase">
                            A Receber
                          </span>
                        )}
                      </div>
                      <ProdutoVendaResumo
                        produto={venda.produto}
                        quantidade={venda.quantidade}
                        valorUnitario={venda.valorUnitario}
                      />
                      <p className="text-xs text-gray-500 font-medium mt-1">
                        Cliente: <strong className="text-gray-700">{getNomeCliente(venda.clienteId)}</strong>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                    <span className="font-black text-gray-900 text-lg tabular-nums">
                      {formatarMoeda(venda.total)}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleEditar(venda)}
                        disabled={processandoAcao}
                        className="px-3 py-2 bg-amber-100 text-amber-800 rounded-xl text-xs font-bold flex items-center gap-1 disabled:opacity-50"
                      >
                        <Pencil className="w-3.5 h-3.5" /> Editar
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setModalConfirmacao({
                            tipo: 'excluir-venda',
                            titulo: 'Excluir venda',
                            mensagem: 'Excluir esta venda apagará seu registro financeiro permanentemente. Deseja continuar?',
                            textoConfirmar: 'Excluir venda',
                            variante: 'perigo',
                            payload: venda,
                          })
                        }
                        disabled={processandoAcao}
                        aria-label="Excluir venda"
                        className="p-2 text-red-500 bg-red-50 rounded-xl disabled:opacity-50"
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
                    <th className="p-5 w-28">Data</th>
                    <th className="p-5">Detalhes do Pedido</th>
                    <th className="p-5">Cliente</th>
                    <th className="p-5 text-center">Forma de Pag.</th>
                    <th className="p-5 text-right w-36">Total</th>
                    <th className="p-5 text-center w-36">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {vendasFiltradasDaTabela.map((venda) => (
                    <tr key={venda.id} className="hover:bg-emerald-50/30 transition-colors group align-top">
                      <td className="p-5 text-gray-500 text-sm font-semibold">{venda.data}</td>

                      <td className="p-5">
                        <ProdutoVendaResumo
                          produto={venda.produto}
                          quantidade={venda.quantidade}
                          valorUnitario={venda.valorUnitario}
                        />
                      </td>

                      <td className="p-5 text-gray-700 font-medium text-sm truncate max-w-[160px]">
                        {getNomeCliente(venda.clienteId)}
                      </td>

                      <td className="p-5 text-center">
                        <span
                          className={`inline-block px-3 py-1 text-xs font-bold rounded-lg tracking-wide ${
                            venda.formaPagamento === 'Crediário'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {venda.formaPagamento}{' '}
                          {venda.formaPagamento === 'Cartão' || venda.formaPagamento === 'Crediário'
                            ? `(${venda.parcelasCartao || 1}x)`
                            : ''}
                        </span>

                        {venda.formaPagamento === 'Crediário' && (
                          <div className="mt-1.5 text-[11px] text-gray-500 font-medium tabular-nums">
                            Entrada: <strong className="text-gray-800">{formatarMoeda(venda.valorEntrada)}</strong>
                            <br />
                            Venc. 1ª: <strong className="text-gray-800">{venda.dataPrimeiraParcela}</strong>
                          </div>
                        )}
                        {venda.formaPagamento === 'Crediário' && !vendaEstaQuitada(venda) && (
                          <span className="inline-block mt-1.5 text-[10px] font-bold text-red-600 bg-red-50 border border-red-100 px-2 py-0.5 rounded uppercase tracking-widest">
                            A Receber
                          </span>
                        )}
                      </td>

                      <td className="p-5 font-black text-gray-900 text-right text-lg tabular-nums">
                        {formatarMoeda(venda.total)}
                      </td>

                      <td className="p-5 text-center">
                        <div className="flex justify-center items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleEditar(venda)}
                            disabled={processandoAcao}
                            className="px-3 py-2 bg-amber-100 text-amber-800 hover:bg-amber-200 rounded-lg text-xs font-bold transition-colors disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                            title="Editar Venda"
                          >
                            <Pencil className="w-3.5 h-3.5" /> Editar
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setModalConfirmacao({
                                tipo: 'excluir-venda',
                                titulo: 'Excluir venda',
                                mensagem: 'Excluir esta venda apagará seu registro financeiro permanentemente. Deseja continuar?',
                                textoConfirmar: 'Excluir venda',
                                variante: 'perigo',
                                payload: venda,
                              })
                            }
                            disabled={processandoAcao}
                            className="p-2 text-red-400 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                            title="Excluir Venda"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}