import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { createClient } from '@libsql/client';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

dotenv.config();

const app = express();

// ============================================================================
// CONFIGURAÇÃO DE CORS
// ============================================================================
const origensPermitidas = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

if (origensPermitidas.length === 0) {
  console.warn(
    '⚠️ ALLOWED_ORIGINS não definido. Configure ALLOWED_ORIGINS no ambiente de produção para restringir o CORS.'
  );
}

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || origensPermitidas.length === 0) {
        return callback(null, true);
      }
      if (origensPermitidas.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Origem não permitida pelo CORS.'));
    },
  })
);
app.use(express.json({ limit: '100kb' }));

// ============================================================================
// CONEXÃO COM O BANCO DE DADOS (TURSO)
// ============================================================================
let dbInstance = null;
const getDb = () => {
  if (!dbInstance) {
    if (!process.env.TURSO_URL) {
      throw new Error('Variável de ambiente TURSO_URL não configurada.');
    }
    dbInstance = createClient({
      url: process.env.TURSO_URL,
      authToken: process.env.TURSO_AUTH_TOKEN,
    });
  }
  return dbInstance;
};

// ============================================================================
// UTILITÁRIOS DE DATA (FUSO DE BRASÍLIA) E ADMIN
// ============================================================================
const TIMEZONE_BR = 'America/Sao_Paulo';

export const formatarDataISOBr = (data = new Date()) => {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE_BR,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(data);
};

const obterEmailsAdminEnv = () => {
  if (!process.env.ADMIN_EMAIL) return [];
  return process.env.ADMIN_EMAIL.replace(/['"]/g, '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
};

const ehAdminPorEnv = (email) => obterEmailsAdminEnv().includes(email);

const STATUS_VALIDOS = new Set(['ativo', 'inativo', 'vencido']);
const PLANOS_VALIDOS = new Set(['Dono', 'Teste 30 Dias', 'Teste', 'Mensal', 'Trimestral', 'Anual', 'Nenhum']);
const REGEX_DATA_ISO = /^\d{4}-\d{2}-\d{2}$/;
const REGEX_VERSAO_TERMOS = /^[a-zA-Z0-9._-]{1,32}$/;

export const sanitizarVersaoTermos = (valor) => {
  if (typeof valor !== 'string') return null;
  const limpo = valor.trim();
  return REGEX_VERSAO_TERMOS.test(limpo) ? limpo : null;
};

let colunasTermosVerificadas = false;
const garantirColunasTermos = async (db) => {
  if (colunasTermosVerificadas) return;
  const alteracoes = [
    'ALTER TABLE assinaturas ADD COLUMN termos_aceitos_em TEXT',
    'ALTER TABLE assinaturas ADD COLUMN versao_termos TEXT',
  ];
  for (const sql of alteracoes) {
    try {
      await db.execute(sql);
    } catch (erro) {
      const msg = String(erro?.message || '').toLowerCase();
      if (!msg.includes('duplicate column')) {
        console.warn('Aviso ao verificar colunas de termos:', erro?.message || erro);
      }
    }
  }
  colunasTermosVerificadas = true;
};

// ============================================================================
// AUTENTICAÇÃO GOOGLE (VALIDAÇÃO REAL DO ACCESS TOKEN)
// ============================================================================
const cacheTokens = new Map();
const CACHE_TTL_MS = 2 * 60 * 1000; // 2 minutos

const verificarTokenGoogle = async (token) => {
  const agora = Date.now();
  const emCache = cacheTokens.get(token);
  if (emCache && emCache.expiraEm > agora) {
    return emCache.email;
  }

  const resposta = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!resposta.ok) {
    return null;
  }

  const dados = await resposta.json();
  if (!dados?.email || dados.verified_email === false) {
    return null;
  }

  const email = dados.email.trim().toLowerCase();

  // Limite simples para evitar crescimento ilimitado em memória
  if (cacheTokens.size > 500) {
    cacheTokens.clear();
  }
  cacheTokens.set(token, { email, expiraEm: agora + CACHE_TTL_MS });
  return email;
};

const autenticarGoogle = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || '';
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match) {
      return res.status(401).json({ erro: 'Token de autenticação ausente.' });
    }

    const email = await verificarTokenGoogle(match[1].trim());
    if (!email) {
      return res.status(401).json({ erro: 'Token Google inválido ou expirado.' });
    }

    req.usuarioEmail = email;
    return next();
  } catch (erro) {
    console.error('Erro ao validar token Google:', erro);
    return res.status(500).json({ erro: 'Falha ao validar autenticação.' });
  }
};

const exigirAdmin = async (req, res, next) => {
  try {
    const email = req.usuarioEmail;
    if (ehAdminPorEnv(email)) {
      return next();
    }

    const db = getDb();
    const resultado = await db.execute({
      sql: 'SELECT is_admin FROM assinaturas WHERE email = ?',
      args: [email],
    });
    const usuario = resultado.rows[0];
    if (usuario && (usuario.is_admin === 1 || usuario.is_admin === true)) {
      return next();
    }

    return res.status(403).json({ erro: 'Acesso restrito a administradores.' });
  } catch (erro) {
    console.error('Erro ao verificar permissão de administrador:', erro);
    return res.status(500).json({ erro: 'Erro interno ao validar permissão.' });
  }
};

// ============================================================================
// ROTA DE SAÚDE
// ============================================================================
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', data: formatarDataISOBr() });
});

// ============================================================================
// ROTA 1: VERIFICAR STATUS DA ASSINATURA (AUTENTICADA VIA TOKEN GOOGLE)
// ============================================================================
app.post('/api/auth/status', autenticarGoogle, async (req, res) => {
  const emailAtual = req.usuarioEmail;
  const ehAdmin = ehAdminPorEnv(emailAtual);
  const versaoTermos = sanitizarVersaoTermos(req.body?.versaoTermos);
  const agoraISO = new Date().toISOString();

  const hoje = new Date();
  const hojeFormatado = formatarDataISOBr(hoje);

  const dataVencimentoTeste = new Date(hoje.getTime() + 30 * 24 * 60 * 60 * 1000);
  const vencimentoTesteFormatado = formatarDataISOBr(dataVencimentoTeste);

  try {
    const db = getDb();
    await garantirColunasTermos(db);

    if (ehAdmin) {
      await db.execute({
        sql: "UPDATE assinaturas SET is_admin = true, status_pagamento = 'ativo', plano = 'Dono', data_vencimento = '2099-12-31' WHERE email = ?",
        args: [emailAtual],
      });
    }

    const resultado = await db.execute({
      sql: 'SELECT * FROM assinaturas WHERE email = ?',
      args: [emailAtual],
    });

    const usuario = resultado.rows[0];

    // 1. CLIENTE NOVO: GANHA O TESTE DE 30 DIAS AUTOMÁTICO
    if (!usuario) {
      await db.execute({
        sql: 'INSERT INTO assinaturas (email, plano, status_pagamento, data_vencimento, is_admin, termos_aceitos_em, versao_termos) VALUES (?, ?, ?, ?, ?, ?, ?)',
        args: [
          emailAtual,
          ehAdmin ? 'Dono' : 'Teste 30 Dias',
          'ativo',
          ehAdmin ? '2099-12-31' : vencimentoTesteFormatado,
          ehAdmin,
          versaoTermos ? agoraISO : null,
          versaoTermos,
        ],
      });

      return res.json({
        email: emailAtual,
        status_pagamento: 'ativo',
        data_vencimento: ehAdmin ? '2099-12-31' : vencimentoTesteFormatado,
        plano: ehAdmin ? 'Dono' : 'Teste 30 Dias',
        is_admin: ehAdmin,
        mensagem: 'Teste de 30 dias iniciado!',
      });
    }

    // Registra/atualiza aceite de termos se enviado explicitamente e ainda não gravado nessa versão
    if (versaoTermos && usuario.versao_termos !== versaoTermos) {
      await db.execute({
        sql: 'UPDATE assinaturas SET termos_aceitos_em = ?, versao_termos = ? WHERE email = ?',
        args: [agoraISO, versaoTermos, emailAtual],
      });
    }

    // 2. CLIENTE EXISTENTE: VERIFICA SE O TEMPO ACABOU
    let statusAtual = usuario.status_pagamento;
    const isAdminUsuario = ehAdmin || usuario.is_admin === 1 || usuario.is_admin === true;

    if (!isAdminUsuario && usuario.data_vencimento && usuario.data_vencimento < hojeFormatado) {
      statusAtual = 'inativo';
      await db.execute({
        sql: "UPDATE assinaturas SET status_pagamento = 'inativo' WHERE email = ?",
        args: [emailAtual],
      });
    }

    return res.json({
      email: emailAtual,
      status_pagamento: statusAtual,
      data_vencimento: usuario.data_vencimento,
      plano: usuario.plano,
      is_admin: isAdminUsuario,
    });
  } catch (erro) {
    console.error('Erro ao verificar status:', erro);
    return res.status(500).json({ erro: 'Erro interno do servidor.' });
  }
});

// ============================================================================
// ROTA 2: PAINEL ADMIN - LISTAR TODOS OS USUÁRIOS
// ============================================================================
app.get('/api/admin/usuarios', autenticarGoogle, exigirAdmin, async (_req, res) => {
  try {
    const db = getDb();
    const resultado = await db.execute('SELECT * FROM assinaturas ORDER BY data_vencimento DESC');
    return res.json(resultado.rows);
  } catch (erro) {
    console.error('Erro ao buscar usuários:', erro);
    return res.status(500).json({ erro: 'Erro ao acessar o banco de dados.' });
  }
});

// ============================================================================
// ROTA 3: PAINEL ADMIN - ATUALIZAR STATUS DE UM CLIENTE
// ============================================================================
app.post('/api/admin/atualizar-cliente', autenticarGoogle, exigirAdmin, async (req, res) => {
  const { email, novoStatus, novaData, novoPlano } = req.body || {};
  if (!email || typeof email !== 'string') {
    return res.status(400).json({ erro: 'E-mail é obrigatório.' });
  }
  if (!STATUS_VALIDOS.has(novoStatus)) {
    return res.status(400).json({ erro: 'Status de pagamento inválido.' });
  }
  if (novoPlano && !PLANOS_VALIDOS.has(novoPlano)) {
    return res.status(400).json({ erro: 'Plano inválido.' });
  }
  if (novaData !== null && novaData !== undefined && novaData !== '' && !REGEX_DATA_ISO.test(novaData)) {
    return res.status(400).json({ erro: 'Data de vencimento deve estar no formato AAAA-MM-DD.' });
  }

  const emailLimpo = email.trim().toLowerCase();

  try {
    const db = getDb();
    await db.execute({
      sql: 'UPDATE assinaturas SET status_pagamento = ?, data_vencimento = ?, plano = ? WHERE email = ?',
      args: [novoStatus, novaData || null, novoPlano || 'Nenhum', emailLimpo],
    });
    return res.json({ sucesso: true, mensagem: 'Cliente atualizado com sucesso!' });
  } catch (erro) {
    console.error('Erro ao atualizar cliente:', erro);
    return res.status(500).json({ erro: 'Erro ao atualizar.' });
  }
});

// ============================================================================
// ROTA 4: PAINEL ADMIN - EXCLUIR CLIENTE DEFINITIVAMENTE
// ============================================================================
app.delete('/api/admin/excluir-cliente', autenticarGoogle, exigirAdmin, async (req, res) => {
  const { email } = req.body || {};
  if (!email || typeof email !== 'string') {
    return res.status(400).json({ erro: 'E-mail é obrigatório.' });
  }

  const emailLimpo = email.trim().toLowerCase();
  if (emailLimpo === req.usuarioEmail || ehAdminPorEnv(emailLimpo)) {
    return res.status(400).json({ erro: 'Não é permitido excluir uma conta de administrador.' });
  }

  try {
    const db = getDb();
    const alvo = await db.execute({
      sql: 'SELECT is_admin FROM assinaturas WHERE email = ?',
      args: [emailLimpo],
    });
    if (alvo.rows[0] && (alvo.rows[0].is_admin === 1 || alvo.rows[0].is_admin === true)) {
      return res.status(400).json({ erro: 'Não é permitido excluir uma conta de administrador.' });
    }

    await db.execute({
      sql: 'DELETE FROM assinaturas WHERE email = ?',
      args: [emailLimpo],
    });
    return res.json({ sucesso: true, mensagem: 'Cliente excluído com sucesso!' });
  } catch (erro) {
    console.error('Erro ao excluir cliente:', erro);
    return res.status(500).json({ erro: 'Erro ao excluir do banco de dados.' });
  }
});

export { app };

const isMainModule =
  Boolean(process.argv[1]) && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMainModule) {
  const PORT = process.env.PORT || 3001;
  app.listen(PORT, () => {
    console.log(`🚀 Servidor rodando na porta ${PORT}`);
  });
}