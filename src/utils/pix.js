// src/utils/pix.js
import { limparNumero } from './formatters';

export const calcularCRC16 = (str) => {
  let crc = 0xffff;
  for (let c = 0; c < str.length; c++) {
    crc ^= str.charCodeAt(c) << 8;
    for (let i = 0; i < 8; i++) {
      if (crc & 0x8000) crc = (crc << 1) ^ 0x1021;
      else crc = crc << 1;
    }
  }
  return (crc & 0xffff).toString(16).toUpperCase().padStart(4, '0');
};

const sanitizarTextoEMV = (texto, limite, fallback) => {
  const limpo = String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase()
    .substring(0, limite);

  return limpo || fallback;
};

export const normalizarChavePix = (chave) => {
  const limpa = String(chave || '').trim();
  if (!limpa) return '';

  // Remove pontuação de CPF (000.000.000-00) ou CNPJ (00.000.000/0000-00)
  if (/^\d{3}\.\d{3}\.\d{3}-\d{2}$/.test(limpa) || /^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/.test(limpa)) {
    return limpa.replace(/\D/g, '');
  }

  return limpa;
};

export const gerarPayloadPix = (chave, valor, nomeLoja, cidadeLoja = 'BRASIL') => {
  const chaveNormalizada = normalizarChavePix(chave);
  if (!chaveNormalizada) return '';

  const valorNumerico = limparNumero(valor);
  const nomeLimpo = sanitizarTextoEMV(nomeLoja, 25, 'LOJA');
  const cidadeLimpa = sanitizarTextoEMV(cidadeLoja, 15, 'BRASIL');

  const format = (id, v) => {
    const str = String(v);
    const tamanho = new TextEncoder().encode(str).length;
    return id + String(tamanho).padStart(2, '0') + str;
  };

  const payloadIndicator = format('00', '01');
  const merchantAccountInfo = format('26', format('00', 'br.gov.bcb.pix') + format('01', chaveNormalizada));
  const merchantCategoryCode = format('52', '0000');
  const transactionCurrency = format('53', '986');
  const transactionAmount = valorNumerico > 0 ? format('54', valorNumerico.toFixed(2)) : '';
  const countryCode = format('58', 'BR');
  const merchantName = format('59', nomeLimpo);
  const merchantCity = format('60', cidadeLimpa);
  const additionalDataField = format('62', format('05', '***'));

  const payloadBase =
    payloadIndicator +
    merchantAccountInfo +
    merchantCategoryCode +
    transactionCurrency +
    transactionAmount +
    countryCode +
    merchantName +
    merchantCity +
    additionalDataField +
    '6304';

  return payloadBase + calcularCRC16(payloadBase);
};
