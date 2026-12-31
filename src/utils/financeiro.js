// src/utils/financeiro.js
import { limparNumero } from './formatters';

/**
 * Converte o campo statusPago (ex: 'SIM', 'NÃO', '2', '10/03/2026|NÃO|NÃO')
 * em um array com o status de cada parcela.
 */
export const parseStatusParcelas = (statusString, numParcelas) => {
  const total = Math.max(1, Number(numParcelas) || 1);
  const str = statusString === null || statusString === undefined ? 'NÃO' : String(statusString).trim();

  if (str === 'SIM') return Array(total).fill('SIM');
  if (str === 'NÃO' || str === '') return Array(total).fill('NÃO');

  if (!Number.isNaN(Number(str)) && !str.includes('|') && !str.includes('/')) {
    const pagas = parseInt(str, 10);
    return Array.from({ length: total }, (_, i) => (i < pagas ? 'SIM' : 'NÃO'));
  }

  if (str.includes('|')) {
    const partes = str.split('|');
    return Array.from({ length: total }, (_, i) => partes[i] || 'NÃO');
  }

  return Array(total).fill('NÃO');
};

/**
 * Calcula as datas de vencimento mensais a partir de uma data DD/MM/AAAA,
 * preservando o dia original e ajustando corretamente para meses curtos
 * (ex: 31/01 -> 28/02 -> 31/03).
 */
export const calcularVencimentos = (dataInicial, numParcelas) => {
  const total = Math.max(1, Number(numParcelas) || 1);
  if (!dataInicial || dataInicial === '-') return Array(total).fill('Indefinida');

  const partes = String(dataInicial).split('/');
  if (partes.length !== 3) return Array(total).fill('Erro na Data');

  const [diaOriginal, mesOriginal, anoOriginal] = partes.map(Number);
  if (!diaOriginal || !mesOriginal || !anoOriginal) return Array(total).fill('Erro na Data');

  const vencimentos = [];
  for (let i = 0; i < total; i++) {
    const mesZeroBased = mesOriginal - 1 + i;
    const anoDestino = anoOriginal + Math.floor(mesZeroBased / 12);
    const mesDestino = ((mesZeroBased % 12) + 12) % 12;
    const ultimoDiaMes = new Date(anoDestino, mesDestino + 1, 0).getDate();
    const diaAjustado = Math.min(diaOriginal, ultimoDiaMes);

    const dd = String(diaAjustado).padStart(2, '0');
    const mm = String(mesDestino + 1).padStart(2, '0');
    vencimentos.push(`${dd}/${mm}/${anoDestino}`);
  }

  return vencimentos;
};

/**
 * Extrai os fluxos reais de entrada no caixa para uma venda (incluindo entrada e parcelas pagas).
 */
export const getFluxosDeCaixa = (venda) => {
  if (!venda) return [];
  const fluxos = [];
  const totalInformado = limparNumero(venda.total);
  const totalCalculado = limparNumero(venda.quantidade) * limparNumero(venda.valorUnitario);
  const totalVenda = totalInformado > 0 ? totalInformado : totalCalculado;

  if (venda.formaPagamento !== 'Crediário') {
    fluxos.push({ data: venda.data, valor: totalVenda });
    return fluxos;
  }

  const entrada = limparNumero(venda.valorEntrada);
  const parcelasTotais = Math.max(1, limparNumero(venda.parcelasCartao) || 1);
  const valorFinanciado = Math.max(0, totalVenda - entrada);
  const valorDaParcela = valorFinanciado / parcelasTotais;

  if (entrada > 0) {
    fluxos.push({ data: venda.data, valor: entrada });
  }

  const statusStr = venda.statusPago === null || venda.statusPago === undefined ? '' : String(venda.statusPago).trim();

  if (statusStr === 'SIM') {
    if (valorFinanciado > 0) {
      fluxos.push({ data: venda.data, valor: valorFinanciado });
    }
  } else if (statusStr.includes('|')) {
    const pagamentos = statusStr.split('|');
    pagamentos.forEach((status) => {
      if (status && status !== 'NÃO') {
        fluxos.push({
          data: status.includes('/') ? status : venda.data,
          valor: valorDaParcela,
        });
      }
    });
  } else if (statusStr && !Number.isNaN(Number(statusStr))) {
    const pagas = Math.min(parcelasTotais, Math.max(0, Number(statusStr)));
    if (pagas > 0) {
      fluxos.push({ data: venda.data, valor: pagas * valorDaParcela });
    }
  }

  return fluxos;
};

export const calcularValoresDaVenda = (venda) => {
  const totalInformado = limparNumero(venda?.total);
  const totalCalculado = limparNumero(venda?.quantidade) * limparNumero(venda?.valorUnitario);
  const totalVenda = totalInformado > 0 ? totalInformado : totalCalculado;

  const fluxos = getFluxosDeCaixa(venda);
  const valorCaixa = fluxos.reduce((acc, f) => acc + f.valor, 0);
  const pendenteBruto = totalVenda - valorCaixa;
  const valorPendente = pendenteBruto < 0.005 ? 0 : pendenteBruto;

  return { valorCaixa, valorPendente, totalVenda };
};

export const vendaEstaQuitada = (venda) => {
  if (!venda) return true;
  if (venda.formaPagamento !== 'Crediário') return true;
  const statusStr =
    venda.statusPago === null || venda.statusPago === undefined
      ? ''
      : String(venda.statusPago).trim();
  if (statusStr === 'SIM') return true;
  const numParcelas = Math.max(1, Number(venda.parcelasCartao) || 1);
  const statusArray = parseStatusParcelas(statusStr, numParcelas);
  return statusArray.every((s) => s !== 'NÃO');
};

export const calcularSaldoDevedorVenda = (venda) => {
  if (!venda || vendaEstaQuitada(venda)) {
    return 0;
  }
  const { valorPendente } = calcularValoresDaVenda(venda);
  return valorPendente;
};
