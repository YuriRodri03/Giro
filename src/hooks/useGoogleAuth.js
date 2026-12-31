// src/hooks/useGoogleAuth.js
import { useContext, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGoogleLogin } from '@react-oauth/google';
import { AppContext } from '../utils/AppContext';
import { buscarPlanilhaExistente } from '../services/googleSheets';
import { API_URL, GOOGLE_SCOPES } from '../config/api';

export function useGoogleAuth({
  onContaBloqueada,
  onAviso,
  onTesteIniciado,
  versaoTermos,
} = {}) {
  const {
    setTokenGoogle,
    setIdPlanilha,
    setNomeLoja,
    setIsAdmin,
    setPlanoAtual,
    setSessaoExpirada,
  } = useContext(AppContext);
  const navigate = useNavigate();
  const [autenticando, setAutenticando] = useState(false);

  const notificar = (mensagem, tipo = 'aviso') => {
    if (onAviso) {
      onAviso(mensagem, tipo);
    } else {
      alert(mensagem);
    }
  };

  const fazerLogin = useGoogleLogin({
    onSuccess: async (resposta) => {
      const escoposConcedidos = resposta.scope || '';
      const temPermissaoDrive = escoposConcedidos.includes('drive');
      const temPermissaoSheets = escoposConcedidos.includes('spreadsheets');

      if (!temPermissaoDrive || !temPermissaoSheets) {
        notificar(
          'Permissão incompleta! Marque as caixinhas de acesso ao Google Drive e Planilhas na tela do Google para continuar.',
          'aviso'
        );
        return;
      }

      setAutenticando(true);
      setSessaoExpirada(false);
      const token = resposta.access_token;

      try {
        const resBackend = await fetch(`${API_URL}/api/auth/status`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(versaoTermos ? { versaoTermos } : {}),
        });

        if (!resBackend.ok) {
          const erroDados = await resBackend.json().catch(() => ({}));
          notificar(erroDados.erro || 'Não foi possível validar sua conta no servidor.', 'erro');
          setAutenticando(false);
          return;
        }

        const dadosConta = await resBackend.json();

        if (dadosConta.mensagem === 'Teste de 30 dias iniciado!' && onTesteIniciado) {
          onTesteIniciado();
        }

        // Fluxo de Admin
        if (dadosConta.is_admin) {
          localStorage.setItem('tokenGoogle', token);
          localStorage.setItem('isAdmin', 'true');
          localStorage.setItem('planoAtual', dadosConta.plano || 'Dono');
          setIsAdmin(true);
          setPlanoAtual(dadosConta.plano || 'Dono');
          setTokenGoogle(token);
          setAutenticando(false);
          navigate('/operacoes', { replace: true });
          return;
        }

        // Bloqueia contas inativas ou vencidas ANTES de salvar qualquer token no localStorage
        if (dadosConta.status_pagamento !== 'ativo') {
          localStorage.removeItem('tokenGoogle');
          localStorage.removeItem('isAdmin');
          setIsAdmin(false);
          setTokenGoogle(null);
          setAutenticando(false);

          if (onContaBloqueada) {
            onContaBloqueada(dadosConta);
          } else {
            navigate('/?bloqueado=1', { replace: true });
          }
          return;
        }

        // Conta ativa: busca planilha existente no Drive
        const planilhaEncontrada = await buscarPlanilhaExistente(token, { propagarErro: true });

        if (planilhaEncontrada && planilhaEncontrada.id) {
          const nomeExtraido = planilhaEncontrada.name.replace('Base de Dados - ', '').trim();
          localStorage.setItem('idPlanilha', planilhaEncontrada.id);
          localStorage.setItem('nomeLoja', nomeExtraido);
          setIdPlanilha(planilhaEncontrada.id);
          setNomeLoja(nomeExtraido);
        } else {
          localStorage.removeItem('idPlanilha');
          localStorage.removeItem('nomeLoja');
          setIdPlanilha(null);
          setNomeLoja('');
        }

        localStorage.setItem('tokenGoogle', token);
        localStorage.setItem('isAdmin', 'false');
        localStorage.setItem('planoAtual', dadosConta.plano || '');
        setIsAdmin(false);
        setPlanoAtual(dadosConta.plano || '');
        setTokenGoogle(token);
        setAutenticando(false);
        navigate('/dashboard', { replace: true });
      } catch (erro) {
        console.error('Erro durante o login:', erro);
        notificar('Ocorreu um erro ao processar o login. Tente novamente.', 'erro');
        setAutenticando(false);
      }
    },
    onError: (erro) => {
      console.error('Erro no Login Google:', erro);
      setAutenticando(false);
    },
    scope: GOOGLE_SCOPES,
    prompt: 'consent',
  });

  return { fazerLogin, autenticando };
}
