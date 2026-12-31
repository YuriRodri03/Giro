// src/utils/AppProvider.jsx
import { useState, useEffect, useCallback } from 'react';
import { googleLogout } from '@react-oauth/google';
import {
  lerAba,
  buscarPlanilhaExistente,
  ehLinhaCabecalho,
  EVENTO_SESSAO_EXPIRADA,
} from '../services/googleSheets';
import { limparNumero } from './formatters';
import { API_URL } from '../config/api';
import { AppContext } from './AppContext';

export function AppProvider({ children }) {
  const [tokenGoogle, setTokenGoogle] = useState(() => localStorage.getItem('tokenGoogle') || null);
  const [idPlanilha, setIdPlanilha] = useState(() => localStorage.getItem('idPlanilha') || null);
  const [nomeLoja, setNomeLoja] = useState(() => localStorage.getItem('nomeLoja') || 'Minha Loja');
  const [isAdmin, setIsAdmin] = useState(() => localStorage.getItem('isAdmin') === 'true');
  const [planoAtual, setPlanoAtual] = useState(() => localStorage.getItem('planoAtual') || '');

  const [carregandoDados, setCarregandoDados] = useState(false);
  const [erroSincronizacao, setErroSincronizacao] = useState(null);
  const [sessaoExpirada, setSessaoExpirada] = useState(false);
  const [planilhaVerificada, setPlanilhaVerificada] = useState(() => Boolean(localStorage.getItem('idPlanilha')));

  const [produtos, setProdutos] = useState([]);
  const [vendas, setVendas] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [despesas, setDespesas] = useState([]);

  const limparSessao = useCallback((foiExpiracao = false) => {
    try {
      googleLogout();
    } catch {
      // Ignora erro caso SDK ainda não tenha inicializado
    }
    localStorage.removeItem('tokenGoogle');
    localStorage.removeItem('idPlanilha');
    localStorage.removeItem('nomeLoja');
    localStorage.removeItem('isAdmin');
    localStorage.removeItem('planoAtual');

    setTokenGoogle(null);
    setIdPlanilha(null);
    setNomeLoja('Minha Loja');
    setIsAdmin(false);
    setPlanoAtual('');
    setProdutos([]);
    setVendas([]);
    setClientes([]);
    setDespesas([]);
    setErroSincronizacao(null);
    setPlanilhaVerificada(false);
    setSessaoExpirada(foiExpiracao);
  }, []);

  // Escuta expiração do token Google (HTTP 401) vinda de qualquer operação no Drive/Sheets
  useEffect(() => {
    const handleSessaoExpirada = () => {
      limparSessao(true);
    };
    window.addEventListener(EVENTO_SESSAO_EXPIRADA, handleSessaoExpirada);
    return () => window.removeEventListener(EVENTO_SESSAO_EXPIRADA, handleSessaoExpirada);
  }, [limparSessao]);

  // Revalida status da assinatura e permissão admin com o backend ao carregar sessão salva
  useEffect(() => {
    if (!tokenGoogle) return;

    let cancelado = false;
    const validarAssinaturaBackend = async () => {
      try {
        const res = await fetch(`${API_URL}/api/auth/status`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tokenGoogle}`,
          },
        });

        if (cancelado) return;

        if (res.status === 401) {
          limparSessao(true);
          return;
        }

        if (!res.ok) return;

        const dados = await res.json();
        const adminConfirmado = Boolean(dados.is_admin);
        localStorage.setItem('isAdmin', adminConfirmado ? 'true' : 'false');
        setIsAdmin(adminConfirmado);

        if (dados.plano) {
          localStorage.setItem('planoAtual', dados.plano);
          setPlanoAtual(dados.plano);
        }

        if (!adminConfirmado && dados.status_pagamento !== 'ativo') {
          limparSessao(false);
        }
      } catch (erro) {
        console.warn('Não foi possível revalidar assinatura agora:', erro);
      }
    };

    validarAssinaturaBackend();
    return () => {
      cancelado = true;
    };
  }, [tokenGoogle, limparSessao]);

  const sincronizarAmbiente = useCallback(async () => {
    if (!tokenGoogle) {
      setProdutos([]);
      setVendas([]);
      setClientes([]);
      setDespesas([]);
      setPlanilhaVerificada(false);
      return;
    }

    if (isAdmin) {
      setPlanilhaVerificada(true);
      return;
    }

    setCarregandoDados(true);
    setErroSincronizacao(null);

    try {
      let planilhaAtualId = idPlanilha || localStorage.getItem('idPlanilha');

      if (!planilhaAtualId) {
        const planilhaEncontrada = await buscarPlanilhaExistente(tokenGoogle, { propagarErro: true });

        if (planilhaEncontrada && planilhaEncontrada.id) {
          planilhaAtualId = planilhaEncontrada.id;
          const nomeExtraido = planilhaEncontrada.name.replace('Base de Dados - ', '').trim();

          localStorage.setItem('idPlanilha', planilhaAtualId);
          localStorage.setItem('nomeLoja', nomeExtraido);

          setIdPlanilha(planilhaAtualId);
          setNomeLoja(nomeExtraido);
          setPlanilhaVerificada(true);
        } else {
          // Busca funcionou e confirmou que não há planilha criada ainda
          setPlanilhaVerificada(true);
          setCarregandoDados(false);
          return;
        }
      } else {
        setPlanilhaVerificada(true);
      }

      const [linhasEstoque, linhasVendas, linhasClientes, linhasDespesas] = await Promise.all([
        lerAba(tokenGoogle, planilhaAtualId, 'Estoque', { propagarErro: true }),
        lerAba(tokenGoogle, planilhaAtualId, 'Vendas', { propagarErro: true }),
        lerAba(tokenGoogle, planilhaAtualId, 'Clientes', { propagarErro: true }),
        lerAba(tokenGoogle, planilhaAtualId, 'Despesas', { propagarErro: true }),
      ]);

      const estoqueFormatado = (linhasEstoque || [])
        .filter((linha) => !ehLinhaCabecalho(linha))
        .map((linha) => ({
          id: String(linha[0]),
          dataCadastro: linha[1] || '',
          nome: String(linha[2] ?? ''),
          quantidade: limparNumero(linha[3]),
          preco: limparNumero(linha[4]),
        }));
      setProdutos(estoqueFormatado);

      const vendasFormatadas = (linhasVendas || [])
        .filter((linha) => !ehLinhaCabecalho(linha))
        .map((linha) => ({
          id: String(linha[0]),
          data: linha[1] || '',
          produto: String(linha[2] ?? ''),
          quantidade: limparNumero(linha[3]),
          valorUnitario: limparNumero(linha[4]),
          total: limparNumero(linha[5]),
          clienteId: linha[6] ? String(linha[6]) : 'AVULSO',
          formaPagamento: linha[7] || 'Dinheiro',
          parcelasCartao: linha[8] ?? '-',
          valorEntrada: limparNumero(linha[9]),
          dataPrimeiraParcela: linha[10] || '-',
          statusPago: linha[11] !== undefined && linha[11] !== null ? String(linha[11]) : 'SIM',
        }));
      setVendas(vendasFormatadas);

      const clientesFormatados = (linhasClientes || [])
        .filter((linha) => !ehLinhaCabecalho(linha))
        .map((linha) => ({
          id: String(linha[0]),
          dataCadastro: linha[1] || '',
          nome: String(linha[2] ?? ''),
          cpf: linha[3] && linha[3] !== '-' ? String(linha[3]) : '',
          dataNascimento: linha[4] && linha[4] !== '-' ? String(linha[4]) : '',
          telefone: linha[5] ? String(linha[5]) : '',
          email: linha[6] && linha[6] !== '-' ? String(linha[6]) : '',
          estado: linha[7] ? String(linha[7]) : '',
          cidade: linha[8] ? String(linha[8]) : '',
          endereco: linha[9] && linha[9] !== '-' ? String(linha[9]) : '',
        }));
      setClientes(clientesFormatados);

      const despesasFormatadas = (linhasDespesas || [])
        .filter((linha) => !ehLinhaCabecalho(linha))
        .map((linha) => ({
          id: String(linha[0]),
          data: linha[1] || '',
          descricao: String(linha[2] ?? ''),
          categoria: linha[3] || 'Outros',
          valor: limparNumero(linha[4]),
          status: linha[5] || 'PAGO',
        }));
      setDespesas(despesasFormatadas);
    } catch (error) {
      console.error('Falha ao sincronizar dados:', error);
      if (error?.isAuthError) {
        limparSessao(true);
      } else {
        setErroSincronizacao('Não foi possível sincronizar com o Google Drive. Tente atualizar.');
      }
    } finally {
      setCarregandoDados(false);
    }
  }, [tokenGoogle, idPlanilha, isAdmin, limparSessao]);

  useEffect(() => {
    sincronizarAmbiente();
  }, [sincronizarAmbiente]);

  return (
    <AppContext.Provider
      value={{
        tokenGoogle,
        setTokenGoogle,
        idPlanilha,
        setIdPlanilha,
        nomeLoja,
        setNomeLoja,
        isAdmin,
        setIsAdmin,
        planoAtual,
        setPlanoAtual,
        carregandoDados,
        erroSincronizacao,
        sessaoExpirada,
        setSessaoExpirada,
        planilhaVerificada,
        recarregarDados: sincronizarAmbiente,
        limparSessao,
        produtos,
        setProdutos,
        vendas,
        setVendas,
        clientes,
        setClientes,
        despesas,
        setDespesas,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}