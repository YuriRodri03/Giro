import { useState, useContext, useEffect, useCallback, useMemo } from 'react';
import QRCode from 'qrcode';
import {
  Users,
  UserPlus,
  Plus,
  X,
  Search,
  BookOpen,
  Pencil,
  Trash2,
  Printer,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Wallet,
  Loader2,
  Scissors,
  Banknote,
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
import { useEscapeKey } from '../hooks/useEscapeKey';
import {
  gerarId,
  limparNumero,
  formatarMoeda,
  obterDataHojeISO,
  obterDataHojeBR,
  formataDataIso,
  converterDataBRParaTimestamp,
  aplicarMascaraCPF,
  aplicarMascaraTelefone,
  formatarCPFExibicao,
  formatarTelefoneExibicao,
} from '../utils/formatters';
import {
  parseStatusParcelas,
  calcularVencimentos,
  calcularSaldoDevedorVenda,
  vendaEstaQuitada,
} from '../utils/financeiro';
import { gerarPayloadPix } from '../utils/pix';

export default function Clientes() {
  const {
    clientes,
    setClientes,
    vendas,
    setVendas,
    produtos,
    setProdutos,
    tokenGoogle,
    idPlanilha,
    nomeLoja,
    carregandoDados,
  } = useContext(AppContext);

  const estadoInicial = {
    nome: '',
    cpf: '',
    dataNascimento: '',
    telefone: '',
    email: '',
    estado: '',
    cidade: '',
    endereco: '',
  };
  const [novoCliente, setNovoCliente] = useState(estadoInicial);
  const [editandoId, setEditandoId] = useState(null);
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [termoBusca, setTermoBusca] = useState('');

  const [listaEstados, setListaEstados] = useState([]);
  const [listaCidades, setListaCidades] = useState([]);
  const [carregandoIBGE, setCarregandoIBGE] = useState(false);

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

  const [clienteHistorico, setClienteHistorico] = useState(null);
  const [parcelaEmPagamento, setParcelaEmPagamento] = useState(null);
  const [dataPagamentoParcela, setDataPagamentoParcela] = useState(() => obterDataHojeISO());
  const [compraExpandida, setCompraExpandida] = useState(null);

  const [carneParaImprimir, setCarneParaImprimir] = useState(null);
  const [qrCodeCarneDataUrl, setQrCodeCarneDataUrl] = useState('');
  const [chavePix, setChavePix] = useState(() => localStorage.getItem('chavePix') || '');
  const [cidadePix, setCidadePix] = useState(() => localStorage.getItem('cidadePix') || '');

  // Fecha sub-modal primeiro, depois modal principal com ESC
  useEscapeKey(Boolean(parcelaEmPagamento) && !processandoAcao && !modalConfirmacao, () =>
    setParcelaEmPagamento(null)
  );
  useEscapeKey(
    Boolean(clienteHistorico) && !parcelaEmPagamento && !modalConfirmacao && !processandoAcao,
    () => setClienteHistorico(null)
  );

  useEffect(() => {
    fetch('https://servicodados.ibge.gov.br/api/v1/localidades/estados?orderBy=nome')
      .then((res) => res.json())
      .then((data) => setListaEstados(Array.isArray(data) ? data : []))
      .catch((err) => console.error('Erro IBGE estados:', err));
  }, []);

  useEffect(() => {
    if (novoCliente.estado) {
      setCarregandoIBGE(true);
      fetch(`https://servicodados.ibge.gov.br/api/v1/localidades/estados/${novoCliente.estado}/municipios`)
        .then((res) => res.json())
        .then((data) => {
          setListaCidades(Array.isArray(data) ? data : []);
          setCarregandoIBGE(false);
        })
        .catch((err) => {
          console.error('Erro IBGE municípios:', err);
          setListaCidades([]);
          setCarregandoIBGE(false);
        });
    } else {
      setListaCidades([]);
    }
  }, [novoCliente.estado]);

  const handleChange = (e) => {
    let { name, value } = e.target;
    if (name === 'cpf') value = aplicarMascaraCPF(value);
    if (name === 'telefone') value = aplicarMascaraTelefone(value);
    setNovoCliente((prev) => ({
      ...prev,
      [name]: value,
      ...(name === 'estado' ? { cidade: '' } : {}),
    }));
  };

  const handleSalvarChavePix = (valor) => {
    setChavePix(valor);
    localStorage.setItem('chavePix', valor);
  };

  const handleSalvarCidadePix = (valor) => {
    setCidadePix(valor);
    localStorage.setItem('cidadePix', valor);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    fecharAlerta();

    if (!novoCliente.nome.trim() || !novoCliente.telefone.trim() || !novoCliente.estado || !novoCliente.cidade) {
      mostrarAlerta('Preencha os campos obrigatórios (*).', 'erro');
      return;
    }
    if (!tokenGoogle || !idPlanilha) {
      mostrarAlerta('Acesso negado: Faça login com o Google.', 'erro');
      return;
    }

    setSalvando(true);
    const dataAtual = obterDataHojeBR();
    const idFinal = editandoId ? String(editandoId) : gerarId();
    const dataCadastroFinal = editandoId ? novoCliente.dataCadastro || dataAtual : dataAtual;

    const arrayDadosSheet = [
      idFinal,
      dataCadastroFinal,
      novoCliente.nome.trim(),
      novoCliente.cpf || '-',
      novoCliente.dataNascimento || '-',
      novoCliente.telefone,
      novoCliente.email || '-',
      novoCliente.estado,
      novoCliente.cidade,
      novoCliente.endereco || '-',
    ];

    if (editandoId) {
      const salvo = await editarLinha(tokenGoogle, idPlanilha, 'Clientes', editandoId, arrayDadosSheet);
      if (salvo && !salvo.error) {
        setClientes((prev) =>
          prev.map((c) =>
            String(c.id) === String(editandoId)
              ? { ...novoCliente, nome: novoCliente.nome.trim(), id: idFinal, dataCadastro: dataCadastroFinal }
              : c
          )
        );
        mostrarAlerta('Cliente atualizado com sucesso!');
        setEditandoId(null);
        setMostrarFormulario(false);
        setNovoCliente(estadoInicial);
      } else {
        mostrarAlerta('Erro ao editar no Google Drive.', 'erro');
      }
    } else {
      const salvo = await adicionarLinha(tokenGoogle, idPlanilha, 'Clientes', arrayDadosSheet);
      if (salvo && !salvo.error) {
        setClientes((prev) => [
          ...prev,
          { ...novoCliente, nome: novoCliente.nome.trim(), id: idFinal, dataCadastro: dataAtual },
        ]);
        mostrarAlerta('Cliente cadastrado com sucesso!');
        setMostrarFormulario(false);
        setNovoCliente(estadoInicial);
      } else {
        mostrarAlerta('Erro ao salvar no Google Drive.', 'erro');
      }
    }

    setSalvando(false);
  };

  const handleEditar = (cliente) => {
    setNovoCliente({
      ...estadoInicial,
      ...cliente,
      dataNascimento: formataDataIso(cliente.dataNascimento),
      cpf: formatarCPFExibicao(cliente.cpf),
      telefone: formatarTelefoneExibicao(cliente.telefone),
    });
    setEditandoId(cliente.id);
    setMostrarFormulario(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const solicitarExclusaoCliente = (cliente) => {
    const saldoAberto = vendas
      .filter((v) => String(v.clienteId) === String(cliente.id))
      .reduce((acc, v) => acc + calcularSaldoDevedorVenda(v), 0);

    setModalConfirmacao({
      tipo: 'excluir-cliente',
      titulo: saldoAberto > 0 ? 'Cliente possui saldo devedor!' : 'Excluir cliente',
      mensagem:
        saldoAberto > 0
          ? `"${cliente.nome}" ainda possui ${formatarMoeda(saldoAberto)} em aberto no crediário. Excluir o cadastro manterá o débito em Cobranças como "Cliente Removido". Deseja continuar?`
          : `Tem certeza que deseja excluir "${cliente.nome}" definitivamente?`,
      textoConfirmar: 'Excluir cliente',
      variante: 'perigo',
      payload: cliente,
    });
  };

  const atualizarEstoque = async (nomeProduto, diferencaQtd) => {
    if (diferencaQtd === 0) return;
    const prod = produtos.find((p) => p.nome === nomeProduto);
    if (prod) {
      const novaQtd = limparNumero(prod.quantidade) + diferencaQtd;
      const arrayEstoque = [prod.id, prod.dataCadastro, prod.nome, novaQtd, prod.preco];
      const sucesso = await editarLinha(tokenGoogle, idPlanilha, 'Estoque', prod.id, arrayEstoque);
      if (sucesso && !sucesso.error) {
        setProdutos((prev) =>
          prev.map((p) => (String(p.id) === String(prod.id) ? { ...p, quantidade: novaQtd } : p))
        );
      }
    }
  };

  const clientesFiltrados = useMemo(() => {
    const termo = termoBusca.trim().toLowerCase();
    const digitos = termoBusca.replace(/\D/g, '');
    if (!termo) return clientes;
    return clientes.filter((c) => {
      const nome = String(c.nome || '').toLowerCase();
      const cpf = String(c.cpf || '').replace(/\D/g, '');
      const tel = String(c.telefone || '').replace(/\D/g, '');
      const cidade = String(c.cidade || '').toLowerCase();
      return (
        nome.includes(termo) ||
        cidade.includes(termo) ||
        (digitos && (cpf.includes(digitos) || tel.includes(digitos)))
      );
    });
  }, [clientes, termoBusca]);

  const historicoCompras = useMemo(
    () =>
      clienteHistorico
        ? vendas
            .filter((v) => String(v.clienteId) === String(clienteHistorico.id))
            .sort((a, b) => {
              const diffData = converterDataBRParaTimestamp(b.data) - converterDataBRParaTimestamp(a.data);
              return diffData !== 0 ? diffData : String(b.id).localeCompare(String(a.id));
            })
        : [],
    [clienteHistorico, vendas]
  );

  const saldoDevedor = useMemo(
    () => historicoCompras.reduce((acc, v) => acc + calcularSaldoDevedorVenda(v), 0),
    [historicoCompras]
  );

  const processarAcaoParcela = async (compra, indice, novaData) => {
    setProcessandoAcao(true);
    const numParcelas = Number(compra.parcelasCartao) || 1;
    const arrayStatus = parseStatusParcelas(compra.statusPago, numParcelas);

    arrayStatus[indice] = novaData ? novaData : 'NÃO';
    const novoStatusString = arrayStatus.every((s) => s === 'NÃO')
      ? 'NÃO'
      : arrayStatus.join('|');

    const valoresAtualizados = [
      compra.id,
      compra.data,
      compra.produto,
      compra.quantidade,
      compra.valorUnitario,
      compra.total,
      compra.clienteId,
      compra.formaPagamento,
      compra.parcelasCartao,
      compra.valorEntrada,
      compra.dataPrimeiraParcela,
      novoStatusString,
    ];

    const salvo = await editarLinha(tokenGoogle, idPlanilha, 'Vendas', compra.id, valoresAtualizados);

    if (salvo && !salvo.error) {
      setVendas((prev) =>
        prev.map((v) => (String(v.id) === String(compra.id) ? { ...v, statusPago: novoStatusString } : v))
      );
      setParcelaEmPagamento(null);
      mostrarAlerta(novaData ? 'Recebimento registrado com sucesso!' : 'Parcela estornada.');
    } else {
      mostrarAlerta('Erro ao atualizar a parcela no banco de dados.', 'erro');
    }
    setProcessandoAcao(false);
  };

  const handleAbrirModalPagamento = (compra, indice, valor) => {
    setParcelaEmPagamento({ compra, indice, valor });
    setDataPagamentoParcela(obterDataHojeISO());
  };

  const handleConfirmarPagamento = (e) => {
    e.preventDefault();
    if (!dataPagamentoParcela || !parcelaEmPagamento) return;
    const [ano, mes, dia] = dataPagamentoParcela.split('-');
    const dataFormatada = `${dia}/${mes}/${ano}`;
    processarAcaoParcela(parcelaEmPagamento.compra, parcelaEmPagamento.indice, dataFormatada);
  };

  const executarConfirmacaoModal = async () => {
    if (!modalConfirmacao) return;

    if (modalConfirmacao.tipo === 'excluir-cliente') {
      const cliente = modalConfirmacao.payload;
      setProcessandoAcao(true);
      const sucesso = await deletarLinha(tokenGoogle, idPlanilha, 'Clientes', cliente.id);
      if (sucesso && !sucesso.error) {
        setClientes((prev) => prev.filter((c) => String(c.id) !== String(cliente.id)));
        mostrarAlerta('Cliente removido com sucesso!');
      } else {
        mostrarAlerta('Erro ao remover cliente no Google Drive.', 'erro');
      }
      setProcessandoAcao(false);
      setModalConfirmacao(null);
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
          mostrarAlerta('Venda removida definitivamente do histórico.');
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
      await atualizarEstoque(nomeLimpo, limparNumero(vendaExcluida.quantidade));
      setProcessandoAcao(false);
      setModalConfirmacao(null);
      mostrarAlerta('Itens devolvidos ao estoque!');
      return;
    }

    if (modalConfirmacao.tipo === 'estornar-parcela') {
      const { compra, indice } = modalConfirmacao.payload;
      setModalConfirmacao(null);
      await processarAcaoParcela(compra, indice, null);
      return;
    }

    if (modalConfirmacao.tipo === 'quitar-tudo') {
      setProcessandoAcao(true);
      const dataHoje = obterDataHojeBR();
      const comprasPendentes = historicoCompras.filter(
        (v) => v.formaPagamento === 'Crediário' && !vendaEstaQuitada(v)
      );

      const novoStatusPorId = new Map();
      const atualizacoes = comprasPendentes.map((compra) => {
        const numParcelas = Number(compra.parcelasCartao) || 1;
        const arrayStatus = parseStatusParcelas(compra.statusPago, numParcelas).map((s) =>
          s === 'NÃO' ? dataHoje : s
        );
        const novoStatus = arrayStatus.join('|');
        novoStatusPorId.set(String(compra.id), novoStatus);

        return {
          id: compra.id,
          valores: [
            compra.id,
            compra.data,
            compra.produto,
            compra.quantidade,
            compra.valorUnitario,
            compra.total,
            compra.clienteId,
            compra.formaPagamento,
            compra.parcelasCartao,
            compra.valorEntrada,
            compra.dataPrimeiraParcela,
            novoStatus,
          ],
        };
      });

      const salvo = await editarMultiplasLinhas(tokenGoogle, idPlanilha, 'Vendas', atualizacoes);

      if (salvo && !salvo.error) {
        setVendas((prev) =>
          prev.map((v) =>
            novoStatusPorId.has(String(v.id))
              ? { ...v, statusPago: novoStatusPorId.get(String(v.id)) }
              : v
          )
        );
        mostrarAlerta('Quitação realizada com sucesso!');
      } else {
        mostrarAlerta('Erro ao atualizar o banco de dados.', 'erro');
      }
      setProcessandoAcao(false);
      setModalConfirmacao(null);
    }
  };

  const toggleParcelas = (compraId) => setCompraExpandida(compraExpandida === compraId ? null : compraId);

  const handleImprimirCarne = async (compra) => {
    const numParcelas = Number(compra.parcelasCartao) || 1;
    const valorParcela = (limparNumero(compra.total) - limparNumero(compra.valorEntrada)) / numParcelas;

    let dataUrl = '';
    if (chavePix.trim()) {
      const cidadeUsada = cidadePix.trim() || clienteHistorico?.cidade || 'BRASIL';
      const payload = gerarPayloadPix(chavePix, valorParcela, nomeLoja, cidadeUsada);
      if (payload) {
        try {
          dataUrl = await QRCode.toDataURL(payload, { width: 160, margin: 1, errorCorrectionLevel: 'M' });
        } catch (err) {
          console.error('Erro ao gerar QR Code do carnê:', err);
        }
      }
    }

    setQrCodeCarneDataUrl(dataUrl);
    setCarneParaImprimir(compra);

    requestAnimationFrame(() => {
      setTimeout(() => {
        window.print();
      }, 100);
    });
  };

  const mostrarSkeleton = carregandoDados && clientes.length === 0;

  return (
    <>
      <style>{`
        @media print {
          @page { margin: 0; size: A4 portrait; }
          body {
            margin: 0 !important;
            padding: 0 !important;
            background: white !important;
            -webkit-print-color-adjust: exact;
          }
          nav, header, .h-20, .h-16 {
            display: none !important;
          }
          .print-area {
            width: 210mm;
            padding: 10mm;
            margin: 0 auto;
            box-sizing: border-box;
          }
        }
      `}</style>

      {/* TELA PRINCIPAL */}
      <div className="font-sans relative max-w-7xl mx-auto space-y-6 sm:space-y-8 p-4 sm:p-6 lg:p-8 w-full print:hidden">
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
              mostrarAlerta('Venda removida definitivamente do histórico.');
            }
            setModalConfirmacao(null);
          }}
        />

        {/* HEADER PAGE */}
        <div className="bg-white p-5 sm:p-8 rounded-2xl shadow-sm border border-gray-100 flex flex-col md:flex-row justify-between md:items-center gap-4 w-full">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">Gestão de Clientes</h2>
            <p className="text-sm sm:text-base text-gray-500 mt-1">
              Gerencie a carteira e os recebimentos da {nomeLoja}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditandoId(null);
              setNovoCliente(estadoInicial);
              setMostrarFormulario(!mostrarFormulario);
            }}
            className={`w-full md:w-auto px-6 sm:px-7 py-3.5 sm:py-4 rounded-xl font-bold shadow-sm transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer ${
              mostrarFormulario
                ? 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                : 'bg-blue-600 hover:bg-blue-700 text-white'
            }`}
          >
            {mostrarFormulario ? (
              <>
                <X className="w-4 h-4" /> Fechar Formulário
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" /> Novo Cliente
              </>
            )}
          </button>
        </div>

        {/* FORMULÁRIO DE CLIENTE */}
        {mostrarFormulario && (
          <form
            onSubmit={handleSubmit}
            className="bg-white p-5 sm:p-8 rounded-2xl border border-blue-100 shadow-lg shadow-blue-50 animate-fade-in-down w-full"
          >
            <h3 className="text-lg sm:text-xl font-bold text-gray-800 mb-5 sm:mb-6 pb-3 border-b border-gray-100 flex items-center gap-2.5">
              {editandoId ? (
                <>
                  <Pencil className="w-5 h-5 text-blue-600" /> Atualizar Dados do Cliente
                </>
              ) : (
                <>
                  <UserPlus className="w-5 h-5 text-blue-600" /> Cadastro de Novo Cliente
                </>
              )}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 w-full">
              <div className="flex flex-col lg:col-span-2 w-full">
                <label className="mb-1 sm:mb-2 text-xs sm:text-sm font-semibold text-gray-700">
                  Nome Completo <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="nome"
                  value={novoCliente.nome}
                  onChange={handleChange}
                  placeholder="Ex: João da Silva"
                  className="w-full px-4 py-2.5 sm:py-3 bg-gray-50/50 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all text-sm font-medium text-gray-800 placeholder-gray-400"
                  required
                />
              </div>

              <div className="flex flex-col w-full">
                <label className="mb-1 sm:mb-2 text-xs sm:text-sm font-semibold text-gray-700">CPF</label>
                <input
                  type="text"
                  name="cpf"
                  value={novoCliente.cpf}
                  onChange={handleChange}
                  placeholder="000.000.000-00"
                  maxLength="14"
                  className="w-full px-4 py-2.5 sm:py-3 bg-gray-50/50 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all text-sm font-medium text-gray-800 placeholder-gray-400"
                />
              </div>

              <div className="flex flex-col w-full">
                <label className="mb-1 sm:mb-2 text-xs sm:text-sm font-semibold text-gray-700">
                  Data de Nascimento
                </label>
                <input
                  type="date"
                  name="dataNascimento"
                  value={novoCliente.dataNascimento}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 sm:py-3 bg-gray-50/50 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all text-sm font-medium text-gray-800"
                />
              </div>

              <div className="flex flex-col w-full">
                <label className="mb-1 sm:mb-2 text-xs sm:text-sm font-semibold text-gray-700">
                  Telefone <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  name="telefone"
                  value={novoCliente.telefone}
                  onChange={handleChange}
                  placeholder="(00) 00000-0000"
                  maxLength="15"
                  className="w-full px-4 py-2.5 sm:py-3 bg-gray-50/50 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all text-sm font-medium text-gray-800 placeholder-gray-400"
                  required
                />
              </div>

              <div className="flex flex-col w-full">
                <label className="mb-1 sm:mb-2 text-xs sm:text-sm font-semibold text-gray-700">E-mail</label>
                <input
                  type="email"
                  name="email"
                  value={novoCliente.email}
                  onChange={handleChange}
                  placeholder="email@exemplo.com"
                  className="w-full px-4 py-2.5 sm:py-3 bg-gray-50/50 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all text-sm font-medium text-gray-800 placeholder-gray-400"
                />
              </div>

              <div className="flex flex-col w-full">
                <label className="mb-1 sm:mb-2 text-xs sm:text-sm font-semibold text-gray-700">
                  Estado (UF) <span className="text-red-500">*</span>
                </label>
                <select
                  name="estado"
                  value={novoCliente.estado}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 sm:py-3 bg-gray-50/50 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all text-sm font-medium text-gray-800"
                  required
                >
                  <option value="">Selecione...</option>
                  {listaEstados.map((uf) => (
                    <option key={uf.id} value={uf.sigla}>
                      {uf.nome}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col w-full">
                <label className="mb-1 sm:mb-2 text-xs sm:text-sm font-semibold text-gray-700">
                  Cidade <span className="text-red-500">*</span>
                </label>
                <select
                  name="cidade"
                  value={novoCliente.cidade}
                  onChange={handleChange}
                  disabled={!novoCliente.estado || carregandoIBGE}
                  className="w-full px-4 py-2.5 sm:py-3 bg-gray-50/50 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white disabled:opacity-50 transition-all text-sm font-medium text-gray-800"
                  required
                >
                  <option value="">{carregandoIBGE ? 'Carregando...' : 'Selecione...'}</option>
                  {listaCidades.map((cid) => (
                    <option key={cid.id} value={cid.nome}>
                      {cid.nome}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col lg:col-span-4 w-full">
                <label className="mb-1 sm:mb-2 text-xs sm:text-sm font-semibold text-gray-700">
                  Endereço Completo
                </label>
                <input
                  type="text"
                  name="endereco"
                  value={novoCliente.endereco}
                  onChange={handleChange}
                  placeholder="Rua, Número, Bairro, Complemento"
                  className="w-full px-4 py-2.5 sm:py-3 bg-gray-50/50 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all text-sm font-medium text-gray-800 placeholder-gray-400"
                />
              </div>
            </div>

            <div className="mt-6 sm:mt-8 flex flex-col sm:flex-row justify-end gap-3 pt-5 sm:pt-6 border-t border-gray-100 w-full">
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
                    <Loader2 className="w-4 h-4 animate-spin" /> Salvando...
                  </>
                ) : editandoId ? (
                  'Atualizar Cliente'
                ) : (
                  'Salvar Cadastro'
                )}
              </button>
            </div>
          </form>
        )}

        {/* BARRA DE BUSCA */}
        <div className="bg-white px-4 py-3 rounded-xl border border-gray-200 shadow-sm flex items-center gap-3">
          <Search className="w-4 h-4 text-gray-400 flex-shrink-0" />
          <input
            type="text"
            placeholder="Buscar cliente por nome, CPF, telefone ou cidade..."
            value={termoBusca}
            onChange={(e) => setTermoBusca(e.target.value)}
            className="w-full bg-transparent border-none focus:outline-none text-gray-800 font-medium placeholder-gray-400 text-sm"
          />
        </div>

        {/* LISTA / TABELA DE CLIENTES */}
        {mostrarSkeleton ? (
          <SkeletonLista linhas={5} />
        ) : clientesFiltrados.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-sm border border-dashed border-gray-200 p-10 sm:p-14 text-center">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
              <Users className="w-7 h-7" />
            </div>
            <p className="text-gray-800 text-base sm:text-lg font-extrabold">
              {clientes.length === 0 ? 'Nenhum cliente cadastrado' : 'Nenhum cliente encontrado'}
            </p>
            <p className="text-gray-400 text-sm mt-1">
              {clientes.length === 0
                ? 'Clique em "Novo Cliente" para cadastrar sua carteira e emitir carnês.'
                : 'Tente outro termo de busca.'}
            </p>
          </div>
        ) : (
          <>
            {/* CARDS NO MOBILE */}
            <div className="md:hidden space-y-3">
              {clientesFiltrados.map((cliente) => (
                <div
                  key={cliente.id}
                  className="bg-white rounded-2xl p-4 border border-gray-200 shadow-sm space-y-3"
                >
                  <div>
                    <p className="font-extrabold text-gray-900 text-base truncate">{cliente.nome}</p>
                    <div className="flex flex-wrap items-center gap-2 mt-1">
                      <span className="text-xs font-medium text-gray-600">
                        {formatarTelefoneExibicao(cliente.telefone)}
                      </span>
                      {formatarCPFExibicao(cliente.cpf) && (
                        <span className="text-[10px] font-medium bg-gray-100 text-gray-500 px-2 py-0.5 rounded">
                          CPF: {formatarCPFExibicao(cliente.cpf)}
                        </span>
                      )}
                    </div>
                    {(cliente.cidade || cliente.estado) && (
                      <p className="text-xs text-gray-400 mt-1">
                        {cliente.cidade}
                        {cliente.estado ? ` - ${cliente.estado}` : ''}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-gray-100 gap-2">
                    <button
                      type="button"
                      onClick={() => setClienteHistorico(cliente)}
                      disabled={processandoAcao}
                      className="flex-1 py-2 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <BookOpen className="w-3.5 h-3.5" /> Extrato / Carnê
                    </button>
                    <button
                      type="button"
                      onClick={() => handleEditar(cliente)}
                      disabled={processandoAcao}
                      aria-label="Editar cliente"
                      className="p-2 bg-gray-100 text-gray-700 rounded-xl"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => solicitarExclusaoCliente(cliente)}
                      disabled={processandoAcao}
                      aria-label="Excluir cliente"
                      className="p-2 bg-red-50 text-red-500 rounded-xl"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* TABELA NO DESKTOP */}
            <div className="hidden md:block bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden w-full">
              <div className="overflow-x-auto w-full">
                <table className="min-w-full text-left border-collapse whitespace-nowrap">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-100 text-xs uppercase tracking-widest text-gray-500 font-bold">
                      <th className="px-6 py-4">Cliente</th>
                      <th className="px-6 py-4">Contato</th>
                      <th className="px-6 py-4 hidden lg:table-cell">Localidade</th>
                      <th className="px-6 py-4 text-center">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {clientesFiltrados.map((cliente) => (
                      <tr key={cliente.id} className="hover:bg-blue-50/30 transition-colors group">
                        <td className="px-6 py-4">
                          <p className="font-extrabold text-gray-900 text-base truncate max-w-[260px] group-hover:text-blue-700 transition-colors">
                            {cliente.nome}
                          </p>
                          {formatarCPFExibicao(cliente.cpf) && (
                            <p className="text-xs text-gray-500 mt-1 font-medium bg-gray-100 px-2 py-0.5 rounded inline-block tabular-nums">
                              CPF: {formatarCPFExibicao(cliente.cpf)}
                            </p>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <p className="text-sm font-medium text-gray-700 truncate">
                            {formatarTelefoneExibicao(cliente.telefone)}
                          </p>
                          {cliente.email && (
                            <p className="text-xs text-gray-500 mt-0.5 truncate max-w-[220px]">{cliente.email}</p>
                          )}
                        </td>
                        <td className="px-6 py-4 hidden lg:table-cell">
                          <p className="text-sm font-medium text-gray-700 truncate max-w-[160px]">{cliente.cidade}</p>
                          <p className="text-xs text-gray-500 mt-0.5 truncate">{cliente.estado}</p>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <div className="flex justify-center items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setClienteHistorico(cliente)}
                              disabled={processandoAcao}
                              className="px-3.5 py-2 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded-lg text-xs font-bold transition-colors disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                            >
                              <BookOpen className="w-3.5 h-3.5" /> Extrato
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEditar(cliente)}
                              disabled={processandoAcao}
                              className="px-3.5 py-2 bg-gray-50 text-gray-700 hover:bg-gray-200 rounded-lg text-xs font-bold transition-colors disabled:opacity-50 border border-gray-200 flex items-center gap-1.5 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" /> Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => solicitarExclusaoCliente(cliente)}
                              disabled={processandoAcao}
                              className="p-2 text-red-400 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                              title="Excluir"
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

        {/* MODAL PRINCIPAL: HISTÓRICO E CARNÊ */}
        {clienteHistorico && (
          <div
            className="fixed inset-0 bg-gray-900/80 backdrop-blur-sm flex items-center justify-center z-[60] p-3 sm:p-6 pt-safe pb-safe"
            onClick={() => {
              if (!processandoAcao) setClienteHistorico(null);
            }}
          >
            <div
              className="bg-white w-full max-w-5xl rounded-2xl shadow-2xl flex flex-col max-h-[88dvh] overflow-hidden animate-fade-in-down border border-gray-100"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-4 sm:p-6 lg:p-7 border-b border-gray-100 flex justify-between items-center bg-white z-10 shadow-sm w-full">
                <div className="w-full truncate pr-4">
                  <h2 className="text-xl sm:text-2xl lg:text-3xl font-black text-gray-900 tracking-tight truncate">
                    {clienteHistorico.nome}
                  </h2>
                  <p className="text-gray-500 text-xs sm:text-sm font-medium mt-0.5 truncate">
                    Extrato de Movimentações
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setClienteHistorico(null)}
                  aria-label="Fechar extrato"
                  className="text-gray-400 hover:text-red-600 bg-gray-50 hover:bg-red-50 p-2 rounded-xl transition-all flex-shrink-0 cursor-pointer"
                >
                  <X className="w-5 h-5 sm:w-6 sm:h-6" />
                </button>
              </div>

              <div className="p-4 sm:p-6 lg:p-8 overflow-y-auto flex-1 bg-gray-50/50 w-full">
                <div className="bg-white border border-gray-200 p-5 sm:p-6 lg:p-8 rounded-2xl mb-6 sm:mb-8 flex flex-col md:flex-row justify-between items-center shadow-sm w-full overflow-hidden">
                  <div className="mb-4 md:mb-0 text-center md:text-left w-full truncate">
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-1.5 truncate">
                      Saldo Devedor Ativo
                    </p>
                    <p
                      className={`text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight truncate tabular-nums ${
                        saldoDevedor > 0 ? 'text-red-600' : 'text-emerald-600'
                      }`}
                    >
                      {formatarMoeda(saldoDevedor)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (saldoDevedor <= 0) {
                        mostrarAlerta('Este cliente não tem saldo devedor.', 'aviso');
                        return;
                      }
                      setModalConfirmacao({
                        tipo: 'quitar-tudo',
                        titulo: 'Quitar toda a dívida',
                        mensagem: `Confirma a quitação total de ${formatarMoeda(saldoDevedor)} para ${clienteHistorico.nome}? Todas as parcelas em aberto serão marcadas como pagas hoje.`,
                        textoConfirmar: 'Quitar tudo',
                        variante: 'sucesso',
                      });
                    }}
                    disabled={processandoAcao || saldoDevedor <= 0}
                    className={`w-full md:w-auto px-6 sm:px-8 py-3 sm:py-4 font-bold text-xs sm:text-sm rounded-xl shadow-sm transition-all flex items-center justify-center gap-2 flex-shrink-0 ${
                      processandoAcao
                        ? 'bg-emerald-400 text-white cursor-wait'
                        : saldoDevedor > 0
                          ? 'bg-emerald-600 hover:bg-emerald-700 hover:-translate-y-0.5 text-white cursor-pointer'
                          : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                    }`}
                  >
                    {processandoAcao ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" /> Processando...
                      </>
                    ) : saldoDevedor > 0 ? (
                      <>
                        <Wallet className="w-4 h-4" /> Quitar Toda a Dívida
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" /> Sem Pendências
                      </>
                    )}
                  </button>
                </div>

                <div className="flex items-center gap-3 mb-4 sm:mb-6 px-1 w-full">
                  <h4 className="font-extrabold text-base sm:text-lg text-gray-800 whitespace-nowrap">
                    Extrato de Movimentações
                  </h4>
                  <div className="h-px bg-gray-200 flex-1"></div>
                </div>

                {historicoCompras.length === 0 ? (
                  <div className="text-center py-10 sm:py-12 bg-white rounded-2xl border border-dashed border-gray-200 w-full">
                    <p className="text-gray-400 font-medium text-sm sm:text-base">
                      Nenhum registro encontrado para este cliente.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3 sm:space-y-4 w-full">
                    {historicoCompras.map((compra) => {
                      const isCrediario = compra.formaPagamento === 'Crediário';
                      const numParcelas = Number(compra.parcelasCartao) || 1;
                      const arrayStatus = parseStatusParcelas(compra.statusPago, numParcelas);
                      const parcelasPagas = arrayStatus.filter((s) => s !== 'NÃO').length;
                      const valorParcela =
                        (limparNumero(compra.total) - limparNumero(compra.valorEntrada)) / numParcelas;
                      const vencimentos = isCrediario
                        ? calcularVencimentos(compra.dataPrimeiraParcela, numParcelas)
                        : [];
                      const isExpanded = compraExpandida === compra.id;
                      const quitada = vendaEstaQuitada(compra);

                      return (
                        <div
                          key={compra.id}
                          className={`bg-white rounded-2xl border transition-all duration-200 overflow-hidden w-full ${
                            isCrediario && !quitada
                              ? 'border-orange-200 shadow-md ring-1 ring-orange-50'
                              : 'border-gray-200 shadow-sm'
                          }`}
                        >
                          <div className="p-4 sm:p-5 lg:p-6 flex flex-col md:flex-row justify-between md:items-center gap-4 sm:gap-5 w-full">
                            <div className="flex-1 w-full overflow-hidden">
                              <div className="flex flex-wrap items-center gap-2 mb-1.5 sm:mb-2">
                                <span className="bg-gray-100 text-gray-600 px-2.5 py-1 rounded-md text-xs font-bold tracking-wide">
                                  {compra.data}
                                </span>
                                <span
                                  className={`px-2.5 py-1 rounded-md text-xs font-bold tracking-wide ${
                                    isCrediario ? 'bg-orange-50 text-orange-700' : 'bg-blue-50 text-blue-700'
                                  }`}
                                >
                                  {compra.formaPagamento}
                                </span>
                              </div>

                              <ProdutoVendaResumo
                                produto={compra.produto}
                                quantidade={compra.quantidade}
                                valorUnitario={compra.valorUnitario}
                              />
                            </div>

                            <div className="flex flex-row md:flex-col items-center md:items-end justify-between md:justify-center border-t md:border-0 border-gray-100 pt-3 md:pt-0 w-full md:w-auto flex-shrink-0">
                              <p className="font-black text-gray-900 text-xl sm:text-2xl mb-0 md:mb-1 truncate tabular-nums">
                                {formatarMoeda(compra.total)}
                              </p>

                              <div className="flex flex-col md:items-end gap-1.5 sm:gap-2">
                                {!isCrediario ? (
                                  <span className="text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md text-[10px] sm:text-xs font-bold uppercase tracking-wider">
                                    Totalmente Pago
                                  </span>
                                ) : quitada ? (
                                  <span className="text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md text-[10px] sm:text-xs font-bold uppercase tracking-wider">
                                    Dívida Quitada
                                  </span>
                                ) : (
                                  <span className="text-red-700 bg-red-50 border border-red-200 px-2.5 py-1 rounded-md text-[10px] sm:text-xs font-bold uppercase tracking-wider">
                                    Faltam {numParcelas - parcelasPagas} Parc.
                                  </span>
                                )}

                                <div className="flex items-center gap-3 mt-0.5 sm:mt-1">
                                  {isCrediario && (
                                    <button
                                      type="button"
                                      onClick={() => toggleParcelas(compra.id)}
                                      className="text-xs font-bold text-blue-600 hover:text-blue-800 transition-colors flex items-center gap-1 cursor-pointer"
                                    >
                                      {isExpanded ? (
                                        <>
                                          Ocultar <ChevronUp className="w-3.5 h-3.5" />
                                        </>
                                      ) : (
                                        <>
                                          Ver Carnê <ChevronDown className="w-3.5 h-3.5" />
                                        </>
                                      )}
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setModalConfirmacao({
                                        tipo: 'excluir-venda',
                                        titulo: 'Excluir venda do extrato',
                                        mensagem:
                                          'Excluir esta venda apagará o registro financeiro deste extrato permanentemente. Deseja continuar?',
                                        textoConfirmar: 'Excluir venda',
                                        variante: 'perigo',
                                        payload: compra,
                                      })
                                    }
                                    disabled={processandoAcao}
                                    className="text-xs font-bold text-gray-400 hover:text-red-600 transition-colors flex items-center gap-1 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" /> Excluir
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>

                          {isCrediario && isExpanded && (
                            <div className="p-4 sm:p-5 lg:p-6 bg-gray-50 border-t border-gray-100 animate-fade-in-down w-full">
                              <div className="mb-4 sm:mb-6 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 w-full bg-white p-3.5 rounded-xl border border-gray-200 shadow-sm">
                                <div className="flex flex-col sm:flex-row flex-wrap gap-3 w-full lg:w-auto items-start sm:items-center">
                                  {limparNumero(compra.valorEntrada) > 0 && (
                                    <div className="flex items-center gap-1.5">
                                      <Banknote className="w-4 h-4 text-emerald-600" />
                                      <span className="text-gray-600 text-xs font-medium">Entrada:</span>
                                      <span className="font-black text-gray-900 text-xs tabular-nums">
                                        {formatarMoeda(compra.valorEntrada)}
                                      </span>
                                    </div>
                                  )}

                                  <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                                    <input
                                      type="text"
                                      placeholder="Sua Chave PIX (Opcional)"
                                      value={chavePix}
                                      onChange={(e) => handleSalvarChavePix(e.target.value)}
                                      className="w-full sm:w-56 px-3 py-1.5 bg-gray-50 border border-gray-300 rounded-lg text-xs font-medium focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                                      title="Insira sua chave para gerar o QR Code no carnê"
                                    />
                                    <input
                                      type="text"
                                      placeholder="Cidade da Loja (PIX)"
                                      value={cidadePix}
                                      onChange={(e) => handleSalvarCidadePix(e.target.value)}
                                      className="w-full sm:w-44 px-3 py-1.5 bg-gray-50 border border-gray-300 rounded-lg text-xs font-medium focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                                      title="Cidade exibida no QR Code PIX"
                                    />
                                  </div>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => handleImprimirCarne(compra)}
                                  className="w-full lg:w-auto px-4 py-2 bg-gray-800 hover:bg-black text-white text-xs sm:text-sm font-bold rounded-lg flex items-center justify-center gap-2 shadow-sm transition-colors flex-shrink-0 cursor-pointer"
                                >
                                  <Printer className="w-4 h-4" /> Imprimir Carnê
                                </button>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 w-full">
                                {vencimentos.map((dataVenc, index) => {
                                  const statusDestaParcela = arrayStatus[index];
                                  const isPaga = statusDestaParcela !== 'NÃO';
                                  const isProxima = !isPaga && (index === 0 || arrayStatus[index - 1] !== 'NÃO');

                                  return (
                                    <div
                                      key={index}
                                      className={`bg-white p-4 sm:p-5 rounded-xl border shadow-sm transition-all duration-200 relative overflow-hidden w-full ${
                                        isPaga
                                          ? 'border-emerald-200 bg-emerald-50/40'
                                          : isProxima
                                            ? 'border-blue-300 ring-2 ring-blue-50 transform hover:-translate-y-0.5'
                                            : 'border-gray-200 opacity-60'
                                      }`}
                                    >
                                      <div
                                        className={`absolute top-0 left-0 w-full h-1 ${
                                          isPaga ? 'bg-emerald-400' : isProxima ? 'bg-blue-500' : 'bg-gray-200'
                                        }`}
                                      ></div>

                                      <div className="flex justify-between items-center mb-3 sm:mb-4 mt-1 w-full">
                                        <span className="text-xs sm:text-sm font-extrabold text-gray-800 truncate">
                                          Parcela {index + 1}
                                        </span>
                                        <span className="text-[10px] sm:text-xs font-bold text-gray-500 bg-gray-100 px-2 py-0.5 sm:py-1 rounded whitespace-nowrap">
                                          Venc: {dataVenc}
                                        </span>
                                      </div>

                                      <div className="flex justify-between items-end w-full gap-2">
                                        <span className="font-black text-gray-900 text-lg sm:text-xl truncate tabular-nums">
                                          {formatarMoeda(valorParcela)}
                                        </span>

                                        {isPaga ? (
                                          <div className="flex flex-col items-end flex-shrink-0">
                                            <span className="text-[10px] sm:text-xs font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 sm:py-1 rounded-md mb-1 flex items-center gap-1">
                                              <CheckCircle2 className="w-3 h-3" />
                                              {statusDestaParcela === 'SIM' ? 'Paga' : statusDestaParcela}
                                            </span>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setModalConfirmacao({
                                                  tipo: 'estornar-parcela',
                                                  titulo: 'Estornar parcela',
                                                  mensagem: `Confirma o estorno da Parcela ${index + 1}? O saldo devedor do cliente voltará a aumentar.`,
                                                  textoConfirmar: 'Estornar',
                                                  variante: 'aviso',
                                                  payload: { compra, indice: index },
                                                })
                                              }
                                              disabled={processandoAcao}
                                              className="text-[10px] sm:text-[11px] text-gray-400 hover:text-red-600 font-bold transition-colors cursor-pointer"
                                            >
                                              Desfazer
                                            </button>
                                          </div>
                                        ) : isProxima ? (
                                          <button
                                            type="button"
                                            onClick={() => handleAbrirModalPagamento(compra, index, valorParcela)}
                                            disabled={processandoAcao}
                                            className="text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 px-3.5 py-2 rounded-lg shadow-sm transition-colors flex-shrink-0 cursor-pointer"
                                          >
                                            Pagar Agora
                                          </button>
                                        ) : (
                                          <span className="text-xs font-bold text-gray-400 flex-shrink-0">
                                            Aguardando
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
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* SUB-MODAL: DATA DE RECEBIMENTO */}
        {parcelaEmPagamento && (
          <div
            className="fixed inset-0 bg-gray-900/80 backdrop-blur-sm flex items-center justify-center z-[65] p-4 pt-safe pb-safe"
            onClick={() => {
              if (!processandoAcao) setParcelaEmPagamento(null);
            }}
          >
            <div
              className="bg-white rounded-2xl shadow-2xl p-6 sm:p-8 w-full max-w-sm max-h-[88dvh] overflow-y-auto animate-fade-in-down border border-gray-100 relative"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="absolute top-0 left-0 w-full h-1.5 bg-blue-500"></div>

              <h3 className="text-lg sm:text-xl font-extrabold text-gray-900 mb-1">Registrar Recebimento</h3>
              <p className="text-gray-500 text-xs sm:text-sm font-medium mb-5 sm:mb-6">
                Parcela {parcelaEmPagamento.indice + 1}
              </p>

              <div className="bg-gray-50 p-3 sm:p-4 rounded-xl border border-gray-100 mb-5 sm:mb-6 flex justify-between items-center w-full">
                <span className="text-xs sm:text-sm font-bold text-gray-600">Valor Cobrado:</span>
                <span className="font-black text-emerald-600 text-xl sm:text-2xl truncate tabular-nums">
                  {formatarMoeda(parcelaEmPagamento.valor)}
                </span>
              </div>

              <form onSubmit={handleConfirmarPagamento} className="w-full">
                <div className="mb-6 sm:mb-8 w-full">
                  <label className="block text-xs sm:text-sm font-bold text-gray-700 mb-2">
                    Data exata do pagamento:
                  </label>
                  <input
                    type="date"
                    required
                    value={dataPagamentoParcela}
                    onChange={(e) => setDataPagamentoParcela(e.target.value)}
                    className="w-full px-3 sm:px-4 py-2.5 sm:py-3 bg-white border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 font-bold text-gray-800 transition-shadow shadow-inner"
                  />
                </div>

                <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 sm:gap-2 w-full">
                  <button
                    type="button"
                    onClick={() => setParcelaEmPagamento(null)}
                    disabled={processandoAcao}
                    className="w-full sm:w-auto px-5 py-2.5 text-gray-500 font-bold text-sm hover:bg-gray-100 rounded-xl transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={processandoAcao}
                    className="w-full sm:w-auto px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm rounded-xl shadow-md transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {processandoAcao ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" /> Salvando...
                      </>
                    ) : (
                      'Confirmar'
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>

      {/* MÓDULO EXCLUSIVO PARA IMPRESSÃO */}
      <div className="hidden print:block print-area">
        {carneParaImprimir &&
          clienteHistorico &&
          (() => {
            const numParcelas = Number(carneParaImprimir.parcelasCartao) || 1;
            const valorParcela =
              (limparNumero(carneParaImprimir.total) - limparNumero(carneParaImprimir.valorEntrada)) / numParcelas;
            const vencimentos = calcularVencimentos(carneParaImprimir.dataPrimeiraParcela, numParcelas);
            const cpfImpressao = formatarCPFExibicao(clienteHistorico.cpf) || 'Não informado';

            return (
              <div className="space-y-[4mm] pt-2">
                <h2 className="text-center font-bold text-lg uppercase mb-4 border-b border-black pb-1">
                  Carnê de Pagamento - {nomeLoja}
                </h2>

                {vencimentos.map((vencimento, idx) => (
                  <div
                    key={idx}
                    className="flex w-full border border-black rounded-lg break-inside-avoid relative"
                    style={{ height: '70mm' }}
                  >
                    <div className="absolute -top-2.5 left-1/3 bg-white px-1 text-gray-600">
                      <Scissors className="w-3.5 h-3.5" />
                    </div>

                    {/* CANHOTO DA LOJA */}
                    <div className="w-[33%] border-r border-dashed border-gray-400 p-3 flex flex-col justify-between">
                      <div>
                        <h3 className="font-black text-[10px] uppercase mb-2 truncate">{nomeLoja}</h3>
                        <div className="text-[9px] leading-relaxed">
                          <p className="truncate">
                            <strong>Cliente:</strong> {clienteHistorico.nome}
                          </p>
                          <p className="truncate">
                            <strong>Nº Doc:</strong> {String(carneParaImprimir.id).slice(0, 14)}
                          </p>
                          <p>
                            <strong>Vencimento:</strong> <span className="font-bold text-[10px]">{vencimento}</span>
                          </p>
                          <p>
                            <strong>Valor:</strong> {formatarMoeda(valorParcela)}
                          </p>
                          <p>
                            <strong>Parcela:</strong> {idx + 1}/{numParcelas}
                          </p>
                        </div>
                      </div>
                      <div className="mt-2 border-t border-black pt-1 text-[7px] text-center text-gray-600 uppercase">
                        Visto Recebedor
                      </div>
                    </div>

                    {/* VIA DO CLIENTE */}
                    <div className="w-[67%] p-3 flex flex-col justify-between">
                      <div className="flex justify-between items-start border-b border-gray-300 pb-2 mb-2">
                        <div>
                          <h3 className="font-black text-sm uppercase tracking-wider">{nomeLoja}</h3>
                          <p className="text-[8px] text-gray-500 uppercase mt-0.5">Via do Cliente</p>
                        </div>
                        <div className="text-right">
                          <div className="font-black text-lg leading-none tabular-nums">
                            {formatarMoeda(valorParcela)}
                          </div>
                          <div className="text-[10px] mt-1">
                            Vencimento: <span className="font-bold">{vencimento}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex justify-between items-center gap-2">
                        <div className="grid grid-cols-1 gap-y-1 text-[9px] flex-1">
                          <p className="truncate">
                            <strong>Sacado:</strong> {clienteHistorico.nome}
                          </p>
                          <p>
                            <strong>CPF:</strong> {cpfImpressao}
                          </p>
                          <p>
                            <strong>Data de Emissão:</strong> {carneParaImprimir.data}
                          </p>
                          <p>
                            <strong>Parcela:</strong> {idx + 1} de {numParcelas}
                          </p>
                          <p className="mt-1 bg-gray-100 p-1 rounded text-[8px] leading-tight">
                            <strong>Referente a:</strong>{' '}
                            {String(carneParaImprimir.produto || '').replace(/ \| /g, ', ')}
                          </p>
                        </div>

                        {qrCodeCarneDataUrl && (
                          <div className="flex flex-col items-center justify-center p-1 border border-gray-200 rounded">
                            <img
                              src={qrCodeCarneDataUrl}
                              alt="QR Code Pix"
                              className="w-[18mm] h-[18mm] object-contain"
                            />
                            <span className="text-[6px] font-bold mt-0.5">PAGUE COM PIX</span>
                          </div>
                        )}
                      </div>

                      <div className="mt-2 text-[7px] text-gray-500 text-center uppercase tracking-widest border-t border-dashed border-gray-200 pt-1">
                        Pagamento sujeito a juros e multa após o vencimento
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            );
          })()}
      </div>
    </>
  );
}