// src/config/legal.js
// Configurações centralizadas de identificação legal, canais oficiais e versão dos documentos.
// Preencha as variáveis VITE_* na Vercel / .env para exibir automaticamente no rodapé, Termos e Privacidade.

export const VERSAO_TERMOS = '2026-12-31';
export const DATA_ATUALIZACAO_LEGAL = '31/12/2026';

export const RESPONSAVEL_LEGAL = (import.meta.env.VITE_RESPONSAVEL_LEGAL || '').trim();
export const DOCUMENTO_LEGAL = (import.meta.env.VITE_DOCUMENTO_LEGAL || '').trim();
export const EMAIL_SUPORTE = (import.meta.env.VITE_EMAIL_SUPORTE || '').trim();
export const WHATSAPP_SUPORTE = (import.meta.env.VITE_WHATSAPP_SUPORTE || '').trim();
export const INSTAGRAM_URL = (import.meta.env.VITE_INSTAGRAM_URL || '').trim();
export const PRAZO_LIBERACAO_PAGAMENTO =
  (import.meta.env.VITE_PRAZO_LIBERACAO || 'até 2 horas úteis').trim();
