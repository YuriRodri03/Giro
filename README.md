# GIRO — Sistema de Gestão (ERP)

Aplicativo web (PWA) de gestão financeira, controle de estoque, PDV, clientes, despesas e crediário com carnê PIX, utilizando o **Google Sheets** do próprio lojista como base de dados descentralizada e um backend leve em **Express + Turso (libSQL)** para controle de assinaturas.

## Stack

- **Frontend:** React 19, Vite, Tailwind CSS v4, React Router, Recharts, `@react-oauth/google`, `qrcode`
- **Backend:** Node.js, Express 5, `@libsql/client` (Turso)
- **Armazenamento da loja:** Google Drive API v3 + Google Sheets API v4
- **Testes e Lint:** Vitest + Oxlint

## Configuração Local

1. Instale as dependências:
   ```bash
   npm install
   ```

2. Crie o arquivo `.env` com base no `.env.example`:
   ```bash
   cp .env.example .env
   ```

3. Schema da tabela `assinaturas` no Turso (SQLite/libSQL):
   ```sql
   CREATE TABLE IF NOT EXISTS assinaturas (
     email TEXT PRIMARY KEY,
     plano TEXT,
     status_pagamento TEXT NOT NULL DEFAULT 'ativo',
     data_vencimento TEXT,
     is_admin BOOLEAN NOT NULL DEFAULT 0
   );
   ```

4. Execute o frontend e o backend em terminais separados:
   ```bash
   npm run dev
   npm start
   ```

## Scripts Disponíveis

| Script | Descrição |
| --- | --- |
| `npm run dev` | Inicia o servidor de desenvolvimento Vite |
| `npm run build` | Gera o build de produção do frontend |
| `npm run preview` | Pré-visualiza o build de produção |
| `npm start` | Inicia a API Express (`server.js`) |
| `npm test` | Executa a suíte de testes unitários (Vitest) |
| `npm run lint` | Executa análise estática com Oxlint |

## Segurança em Produção

- Todas as rotas da API (`/api/auth/status` e `/api/admin/*`) validam o token OAuth do Google enviado em `Authorization: Bearer <token>`.
- Defina `ADMIN_EMAIL` e `ALLOWED_ORIGINS` nas variáveis de ambiente do servidor (ex.: Render) para restringir privilégios administrativos e CORS.
