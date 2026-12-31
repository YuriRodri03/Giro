// src/utils/formatters.js

export const gerarId = () => {
  const sufixo =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${Date.now()}-${sufixo}`;
};

/**
 * Converte qualquer valor numérico ou string monetária (ex: "R$ 1.250,50", "15,50", 15.5)
 * em um número finito válido.
 */
export const limparNumero = (val) => {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (val === null || val === undefined || val === '') return 0;

  let str = String(val).replace(/[R$\s]/g, '').trim();
  if (str.includes(',') && str.includes('.')) {
    str = str.replace(/\./g, '').replace(',', '.');
  } else if (str.includes(',')) {
    str = str.replace(',', '.');
  }

  const num = Number(str);
  return Number.isFinite(num) ? num : 0;
};

export const formatarMoeda = (valor) => {
  const num = limparNumero(valor);
  return `R$ ${num.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

export const formatarDecimalBR = (valor) => {
  const num = limparNumero(valor);
  return num.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

export const aplicarMascaraMoeda = (valor) => {
  const v = String(valor ?? '').replace(/\D/g, '');
  if (!v) return '';
  return (Number(v) / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

export const converterMoedaParaNumero = (valorString) => {
  if (!valorString) return 0;
  const limpo = String(valorString).replace(/\./g, '').replace(',', '.');
  const numero = Number(limpo);
  return Number.isFinite(numero) ? numero : 0;
};

/**
 * Retorna a data local no formato AAAA-MM-DD (evita deslocamento UTC após 21h no Brasil).
 */
export const obterDataHojeISO = (data = new Date()) => {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
};

/**
 * Retorna a data local no formato DD/MM/AAAA.
 */
export const obterDataHojeBR = (data = new Date()) => {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${dia}/${mes}/${ano}`;
};

export const formataDataBrasil = (dataIso) => {
  if (!dataIso || dataIso === '-') return '';
  const texto = String(dataIso).trim();
  if (texto.includes('/')) return texto;
  const partes = texto.split('-');
  if (partes.length !== 3) return texto;
  const [ano, mes, dia] = partes;
  return `${dia.padStart(2, '0')}/${mes.padStart(2, '0')}/${ano}`;
};

export const formataDataIso = (dataBrasil) => {
  if (!dataBrasil || dataBrasil === '-') return '';
  const texto = String(dataBrasil).trim();
  if (texto.includes('-')) return texto;
  const partes = texto.split('/');
  if (partes.length !== 3) return '';
  const [dia, mes, ano] = partes;
  return `${ano}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}`;
};

export const converterDataBRParaTimestamp = (dataBR) => {
  if (!dataBR || typeof dataBR !== 'string' || !dataBR.includes('/')) return 0;
  const [dia, mes, ano] = dataBR.split('/').map(Number);
  if (!dia || !mes || !ano) return 0;
  return new Date(ano, mes - 1, dia).setHours(0, 0, 0, 0);
};

export const aplicarMascaraCPF = (valor) => {
  let v = String(valor ?? '').replace(/\D/g, '');
  if (v.length > 11) v = v.slice(0, 11);
  v = v.replace(/(\d{3})(\d)/, '$1.$2');
  v = v.replace(/(\d{3})(\d)/, '$1.$2');
  v = v.replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  return v;
};

export const aplicarMascaraTelefone = (valor) => {
  let v = String(valor ?? '').replace(/\D/g, '');
  if (v.length > 11) v = v.slice(0, 11);
  v = v.replace(/^(\d{2})(\d)/g, '($1) $2');
  v = v.replace(/(\d)(\d{4})$/, '$1-$2');
  return v;
};

export const formatarCPFExibicao = (cpf) => {
  if (!cpf || cpf === '-') return '';
  const str = String(cpf);
  if (str.includes('.')) return str;
  return aplicarMascaraCPF(str);
};

export const formatarTelefoneExibicao = (tel) => {
  if (!tel || tel === '-') return '';
  const str = String(tel);
  if (str.includes('(')) return str;
  return aplicarMascaraTelefone(str);
};
